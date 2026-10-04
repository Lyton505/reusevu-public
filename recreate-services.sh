#!/bin/bash
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Discord webhook URL for deployment notifications to prodmap
WEBHOOK_URL="https://discord.com/api/webhooks/1465592934844989594/X86wiDQlRz3CKfEHPgGARzNxFHgng-YgAMz0LvNSJV03WhAPP6W6KBeiJ5Wvd5qLOFvN"


HOSTNAME=$(hostname)
START_TIMESTAMP=$(date +%s)
DEPLOY_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')

echo -e "${NC}=== Docker Compose Startup Script(auto rebuild) ===${NC}"
echo ""

# peform a git pull first
echo -e "${YELLOW}Performing git pull to update codebase...${NC}"

git pull origin main || {
    echo -e "${RED}✗ Git pull failed, continuing anyway.${NC}"
}

# The backend API and workers deploy with Kamal, not this script:
#   kamal deploy -c config/deploy.backend.yml

# Prompt for DOPPLER_PLATFORM_TOKEN
echo -e "${GREEN}Enter (Reuse) DOPPLER_PLATFORM_TOKEN:${NC}"
read -r DOPPLER_PLATFORM_TOKEN

# Prompt for DOPPLER_LANDING_TOKEN
echo -e "${GREEN}Enter (Reuse) DOPPLER_LANDING_TOKEN:${NC}"
read -r DOPPLER_LANDING_TOKEN

# Validate Doppler tokens by making API calls
echo ""
echo -e "${YELLOW}Validating Doppler tokens...${NC}"

INVALID_TOKENS=""

# Test platform token
RESPONSE=$(curl -s -w "\n%{http_code}" -H "Authorization: Bearer $DOPPLER_PLATFORM_TOKEN" \
  https://api.doppler.com/v3/projects)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)
if [ "$HTTP_CODE" != "200" ] || echo "$BODY" | grep -q '"success":false'; then
    INVALID_TOKENS="$INVALID_TOKENS platform"
fi

# Test landing token
RESPONSE=$(curl -s -w "\n%{http_code}" -H "Authorization: Bearer $DOPPLER_LANDING_TOKEN" \
  https://api.doppler.com/v3/projects)
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)
if [ "$HTTP_CODE" != "200" ] || echo "$BODY" | grep -q '"success":false'; then
    INVALID_TOKENS="$INVALID_TOKENS landing"
fi

if [ -n "$INVALID_TOKENS" ]; then
    ERROR_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')
    echo -e "${RED}✗ Doppler token validation failed for:$INVALID_TOKENS${NC}"
    echo -e "${RED}These tokens do not work. Please check the tokens and try again.${NC}"
    
    # Send Discord notification
    curl -X POST \
      -H "Content-Type: application/json" \
      -d @- \
      "$WEBHOOK_URL" <<EOF
{
  "content": "❌ **Doppler token validation failed at $ERROR_TIME**\n**Host:** $HOSTNAME\n**Failed tokens:**$INVALID_TOKENS\n**Reason:** Tokens are invalid or expired"
}
EOF
    
    exit 1
fi

echo -e "${GREEN}✓ All Doppler tokens validated successfully${NC}"

# # Prompt for GRAFANA_LOKI_USER
# echo -e "${GREEN}Enter GRAFANA_LOKI_USER:${NC}"
# read -r GRAFANA_LOKI_USER

# # Prompt for GRAFANA_LOKI_API_KEY
# echo -e "${GREEN}Enter GRAFANA_LOKI_API_KEY:${NC}"
# read -r GRAFANA_LOKI_API_KEY

# Ask which services to rebuild/restart
echo ""
echo -e "${YELLOW}Which services do you want to rebuild and restart?${NC}"
echo "1. platform"
echo "2. landing"
echo "0. platform + landing (default)"
echo "(The backend and workers deploy with: kamal deploy -c config/deploy.backend.yml)"
echo ""
echo -e "${GREEN}Enter your choice (0-2) [default: 0]:${NC}"
read -r SERVICE_CHOICE

# Set default to all if empty
if [ -z "$SERVICE_CHOICE" ]; then
    SERVICE_CHOICE=0
fi

# Determine which services to process
case $SERVICE_CHOICE in
    1)
        SERVICES="platform"
        SERVICES_DISPLAY="• platform"
        ;;
    2)
        SERVICES="landing"
        SERVICES_DISPLAY="• landing"
        ;;
    0)
        SERVICES="platform landing"
        SERVICES_DISPLAY="• platform\n• landing"
        ;;
    *)
        echo -e "${RED}Invalid choice. Defaulting to platform + landing.${NC}"
        SERVICES="platform landing"
        SERVICES_DISPLAY="• platform\n• landing"
        ;;
esac

echo ""
echo -e "${BLUE}Selected services: $(echo $SERVICES | tr ' ' ', ')${NC}"

tag_if_exists() {
  local src="$1" dst="$2"
  if docker image inspect "$src" > /dev/null 2>&1; then
    docker tag "$src" "$dst" 2>/dev/null || true
    echo "Tagged $src -> $dst"
  else
    echo "Image $src not present locally; skipping tag $dst"
  fi
}

# Tag images for rollback based on selected services
echo -e "${YELLOW}Attempting to tag current images for rollback...${NC}"
if [[ "$SERVICES" == *"platform"* ]]; then
  tag_if_exists "lyton505/reusevu:platform-latest" "lyton505/reusevu:platform-prev"
fi
if [[ "$SERVICES" == *"landing"* ]]; then
  tag_if_exists "lyton505/reusevu:landing-latest" "lyton505/reusevu:landing-prev"
fi


# Validate tokens contain the required patterns
INVALID_TOKENS=""
ERROR_REASON=""

if [[ "$DOPPLER_PLATFORM_TOKEN" != *"dp.st.prd_platform"* ]]; then
    INVALID_TOKENS="$INVALID_TOKENS platform"
    ERROR_REASON="$ERROR_REASON invalid platform,"
fi

if [[ "$DOPPLER_LANDING_TOKEN" != *"dp.st.prd_landing"* ]]; then
    INVALID_TOKENS="$INVALID_TOKENS landing"
    ERROR_REASON="$ERROR_REASON invalid landing,"
fi

if [ -n "$INVALID_TOKENS" ]; then
    # Remove trailing comma from reason
    ERROR_REASON=$(echo "$ERROR_REASON" | sed 's/,$//')
    INVALID_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')
    
    echo -e "${RED}Error: Invalid credentials entered for:$INVALID_TOKENS${NC}"
    echo -e "${RED}Reason: $ERROR_REASON${NC}"
    
    # Send Discord notification
    curl -X POST \
      -H "Content-Type: application/json" \
      -d @- \
      "$WEBHOOK_URL" <<EOF
{
  "content": "❌ **Invalid credentials entered at $INVALID_TIME**\n**Host:** $HOSTNAME\n**Reason:** $ERROR_REASON"
}
EOF
    
    exit 1
fi

echo ""
echo -e "${BLUE}Starting Docker Compose services...${NC}"
echo -e "${YELLOW}Building and starting services with BuildKit...${NC}"
echo ""

# Enable BuildKit for faster builds
export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1

DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
docker compose -f docker-compose-prod.yml up -d --force-recreate $SERVICES
UP_EXIT=$?

# Prune build cache to reclaim space
# echo -e "${YELLOW}Pruning Docker BuildKit cache...${NC}"
# docker builder prune -f --all || true

if [ "$UP_EXIT" -ne 0 ]; then
  echo -e "${YELLOW}⚠ Deployment failed, attempting rollback to previous images...${NC}"
  # Retag prev as latest only if prev exists and service is selected
  if [[ "$SERVICES" == *"platform"* ]]; then
    tag_if_exists "lyton505/reusevu:platform-prev" "lyton505/reusevu:platform-latest"
  fi
  if [[ "$SERVICES" == *"landing"* ]]; then
    tag_if_exists "lyton505/reusevu:landing-prev" "lyton505/reusevu:landing-latest"
  fi

  echo -e "${BLUE}Restarting services with previous images...${NC}"
  DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
  DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
  docker compose -f docker-compose-prod.yml up -d --force-recreate $SERVICES || {
      echo -e "${RED}✗ Rollback failed - manual intervention required${NC}"


      END_TIMESTAMP=$(date +%s)
        END_DEPLOY_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')
        BUILD_DURATION=$((END_TIMESTAMP - START_TIMESTAMP))
        
        # ---- complete failure notification ----
        curl -X POST \
          -H "Content-Type: application/json" \
          -d @- \
          "$WEBHOOK_URL" <<EOF
{
  "content": "🚨🚨 **CRITICAL: Deployment and rollback failed**\n**Host:** $HOSTNAME\n**Started:** $DEPLOY_TIME\n**Failed at:** $END_DEPLOY_TIME\n**Build duration:** $((BUILD_DURATION / 60)) minutes\n**Status:** Both new deployment and rollback failed - manual intervention required\n**Services:**\n$SERVICES_DISPLAY"
}
EOF

      exit 1
  }
  echo -e "${GREEN}✓ Rollback successful${NC}"

  echo ""
        echo -e "${BLUE}Platform accessible at: http://localhost:3091${NC}"

  END_TIMESTAMP=$(date +%s)
        END_DEPLOY_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')
        BUILD_DURATION=$((END_TIMESTAMP - START_TIMESTAMP))
        
        # ---- rollback success notification ----
        curl -X POST \
          -H "Content-Type: application/json" \
          -d @- \
          "$WEBHOOK_URL" <<EOF
{
  "content": "⚠️ **Deployment rolled back**\n**Host:** $HOSTNAME\n**Started:** $DEPLOY_TIME\n**Rolled back at:** $END_DEPLOY_TIME\n**Build duration:** $((BUILD_DURATION / 60)) minutes\n**Status:** New deployment failed, reverted to previous images\n**Services:**\n$SERVICES_DISPLAY"
}
EOF
else
  echo -e "${GREEN}✓ Services started successfully${NC}"
  echo -e "${BLUE}Platform accessible at: http://localhost:4091${NC}"

  END_TIMESTAMP=$(date +%s)
    END_DEPLOY_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')
    BUILD_DURATION=$((END_TIMESTAMP - START_TIMESTAMP))

    # ---- deploy notification ----
    curl -X POST \
      -H "Content-Type: application/json" \
      -d @- \
      "$WEBHOOK_URL" <<EOF
{
  "content": "🚀 **Deployment successful**\n**Host:** $HOSTNAME\n**Started:** $DEPLOY_TIME\n**Completed:** $END_DEPLOY_TIME\n**Build duration:** $((BUILD_DURATION / 60)) minutes\n**Services:**\n$SERVICES_DISPLAY"
}
EOF
fi