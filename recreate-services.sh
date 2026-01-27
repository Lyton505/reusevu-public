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


# Prompt for DOPPLER_BACKEND_TOKEN
echo -e "${GREEN}Enter (Reuse) DOPPLER_BACKEND_TOKEN:${NC}"
read -r DOPPLER_BACKEND_TOKEN

# Prompt for DOPPLER_PLATFORM_TOKEN
echo -e "${GREEN}Enter (Reuse) DOPPLER_PLATFORM_TOKEN:${NC}"
read -r DOPPLER_PLATFORM_TOKEN

# Prompt for DOPPLER_LANDING_TOKEN
echo -e "${GREEN}Enter (Reuse) DOPPLER_LANDING_TOKEN:${NC}"
read -r DOPPLER_LANDING_TOKEN

# # Prompt for GRAFANA_LOKI_USER
# echo -e "${GREEN}Enter GRAFANA_LOKI_USER:${NC}"
# read -r GRAFANA_LOKI_USER

# # Prompt for GRAFANA_LOKI_API_KEY
# echo -e "${GREEN}Enter GRAFANA_LOKI_API_KEY:${NC}"
# read -r GRAFANA_LOKI_API_KEY

# Ask which services to rebuild/restart
echo ""
echo -e "${YELLOW}Which services do you want to rebuild and restart?${NC}"
echo "1. backend"
echo "2. platform"
echo "3. landing"
echo "0. all + workers (default)"
echo ""
echo -e "${GREEN}Enter your choice (0-3) [default: 0]:${NC}"
read -r SERVICE_CHOICE

# Set default to all if empty
if [ -z "$SERVICE_CHOICE" ]; then
    SERVICE_CHOICE=0
fi

# Determine which services to process
case $SERVICE_CHOICE in
    1)
        SERVICES="backend"
        SERVICES_DISPLAY="• backend"
        ;;
    2)
        SERVICES="platform"
        SERVICES_DISPLAY="• platform"
        ;;
    3)
        SERVICES="landing"
        SERVICES_DISPLAY="• landing"
        ;;
    0)
        SERVICES="backend platform landing ingestion-worker polling-worker"
        SERVICES_DISPLAY="• backend\n• platform\n• landing\n• ingestion-worker\n• polling-worker"
        ;;
    *)
        echo -e "${RED}Invalid choice. Defaulting to all services.${NC}"
        SERVICES="backend platform landing ingestion-worker polling-worker"
        SERVICES_DISPLAY="• backend\n• platform\n• landing\n• ingestion-worker\n• polling-worker"
        ;;
esac

echo ""
echo -e "${BLUE}Selected services: $(echo $SERVICES | tr ' ' ', ')${NC}"

# Ask if user wants to rebuild
echo ""
echo -e "${YELLOW}Do you want to force rebuild images? (y/N):${NC}"
read -r REBUILD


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
if [[ "$SERVICES" == *"backend"* ]]; then
  tag_if_exists "lyton505/reusevu:backend-latest" "lyton505/reusevu:backend-prev"
fi
if [[ "$SERVICES" == *"platform"* ]]; then
  tag_if_exists "lyton505/reusevu:platform-latest" "lyton505/reusevu:platform-prev"
fi
if [[ "$SERVICES" == *"landing"* ]]; then
  tag_if_exists "lyton505/reusevu:landing-latest" "lyton505/reusevu:landing-prev"
fi
if [[ "$SERVICES" == *"ingestion-worker"* ]]; then
  tag_if_exists "lyton505/reusevu:ingestion-worker-latest" "lyton505/reusevu:ingestion-worker-prev"
fi
if [[ "$SERVICES" == *"polling-worker"* ]]; then
  tag_if_exists "lyton505/reusevu:polling-worker-latest" "lyton505/reusevu:polling-worker-prev"
fi


# Validate tokens
if [ -z "$DOPPLER_BACKEND_TOKEN" ]; then
    echo "Error: DOPPLER_BACKEND_TOKEN cannot be empty"
    exit 1
fi

if [ -z "$DOPPLER_PLATFORM_TOKEN" ]; then
    echo "Error: DOPPLER_PLATFORM_TOKEN cannot be empty"
    exit 1
fi

if [ -z "$DOPPLER_LANDING_TOKEN" ]; then
    echo "Error: DOPPLER_LANDING_TOKEN cannot be empty"
    exit 1
fi

echo ""
echo -e "${BLUE}Starting Docker Compose services...${NC}"
echo ""

# disable buildkit to keep logs simple
export DOCKER_BUILDKIT=0
export COMPOSE_DOCKER_CLI_BUILD=0

# Build command with optional --build flag
BUILD_FLAG="--no-build"
if [[ "$REBUILD" =~ ^[Yy]$ ]]; then
  echo -e "${YELLOW}Force rebuilding images with BuildKit enabled...${NC}"
  export DOCKER_BUILDKIT=1
  export COMPOSE_DOCKER_CLI_BUILD=1
  BUILD_CMD="docker compose -f docker-compose-prod.yml build --no-cache $SERVICES"
else
  echo -e "${YELLOW}Skipping rebuild; will start services using existing images${NC}"
  export DOCKER_BUILDKIT=0
  export COMPOSE_DOCKER_CLI_BUILD=0
  BUILD_CMD=""
fi

if [ -n "$BUILD_CMD" ]; then
  echo -e "${BLUE}Running build command:${NC} $BUILD_CMD"
  DOPPLER_BACKEND_TOKEN="$DOPPLER_BACKEND_TOKEN" \
  DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
  DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
  $BUILD_CMD
  BUILD_EXIT=$?
else
  BUILD_EXIT=0
fi

# Start services (up)
echo -e "${BLUE}Starting services (docker compose up -d --force-recreate)...${NC}"
DOPPLER_BACKEND_TOKEN="$DOPPLER_BACKEND_TOKEN" \
DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
docker compose -f docker-compose-prod.yml up -d --force-recreate $SERVICES
UP_EXIT=$?

# Immediately prune build cache after the build to reclaim space.
  # --all removes all builder cache (most aggressive). Replace with a filter if you want gentler behavior.
  echo -e "${YELLOW}Pruning Docker BuildKit cache (aggressive)...${NC}"
  docker builder prune -f --all || true


if [ "$BUILD_EXIT" -ne 0 ] || [ "$UP_EXIT" -ne 0 ]; then
  echo -e "${YELLOW}⚠ Deployment failed, attempting rollback to previous images...${NC}"
  # Retag prev as latest only if prev exists and service is selected
  if [[ "$SERVICES" == *"backend"* ]]; then
    tag_if_exists "lyton505/reusevu:backend-prev" "lyton505/reusevu:backend-latest"
  fi
  if [[ "$SERVICES" == *"platform"* ]]; then
    tag_if_exists "lyton505/reusevu:platform-prev" "lyton505/reusevu:platform-latest"
  fi
  if [[ "$SERVICES" == *"landing"* ]]; then
    tag_if_exists "lyton505/reusevu:landing-prev" "lyton505/reusevu:landing-latest"
  fi
  if [[ "$SERVICES" == *"ingestion-worker"* ]]; then
    tag_if_exists "lyton505/reusevu:ingestion-worker-prev" "lyton505/reusevu:ingestion-worker-latest"
  fi
  if [[ "$SERVICES" == *"polling-worker"* ]]; then
    tag_if_exists "lyton505/reusevu:polling-worker-prev" "lyton505/reusevu:polling-worker-latest"
  fi

  echo -e "${BLUE}Restarting services with previous images...${NC}"
  DOPPLER_BACKEND_TOKEN="$DOPPLER_BACKEND_TOKEN" \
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