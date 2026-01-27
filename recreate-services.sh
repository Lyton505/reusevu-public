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

# Ask if user wants to rebuild
echo ""
echo -e "${YELLOW}Do you want to force rebuild images? (y/N):${NC}"
read -r REBUILD


echo -e "${YELLOW}Tagging current images for rollback...${NC}"

docker tag lyton505/reusevu:backend-latest \
           lyton505/reusevu:backend-prev 2>/dev/null || true

docker tag lyton505/reusevu:platform-latest \
           lyton505/reusevu:platform-prev 2>/dev/null || true

docker tag lyton505/reusevu:landing-latest \
           lyton505/reusevu:landing-prev 2>/dev/null || true

docker tag lyton505/reusevu:ingestion-worker-latest \
           lyton505/reusevu:ingestion-worker-prev 2>/dev/null || true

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

# # Build command with optional --build flag
BUILD_FLAG="--no-build"
if [[ "$REBUILD" =~ ^[Yy]$ ]]; then
    BUILD_FLAG="--build"
    echo -e "${YELLOW}Force rebuilding images...${NC}"
fi

DOPPLER_BACKEND_TOKEN="$DOPPLER_BACKEND_TOKEN" \
DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
docker compose -f docker-compose-prod.yml $BUILD_FLAG --no-cache \
  backend platform landing ingestion-worker

# Run docker compose command
DOPPLER_BACKEND_TOKEN="$DOPPLER_BACKEND_TOKEN" \
DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
docker compose -f docker-compose-prod.yml up -d --force-recreate \
  backend platform landing ingestion-worker

# Check exit status
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✓ Services started successfully${NC}"
    echo ""
    echo -e "${BLUE}Platform accessible at: http://localhost:4091${NC}"

    # Cleanup dangling images (safe)
    echo -e "${YELLOW}Cleaning up dangling Docker images...${NC}"
    # docker builder prune -af
    # docker system prune -af
    # docker image prune -f || echo "Prune skipped"

    END_TIMESTAMP=$(date +%s)
    END_DEPLOY_TIME=$(TZ='America/Chicago' date '+%Y-%m-%d %H:%M:%S %Z')
    BUILD_DURATION=$((END_TIMESTAMP - START_TIMESTAMP))

    # ---- deploy notification ----
    curl -X POST \
      -H "Content-Type: application/json" \
      -d @- \
      "$WEBHOOK_URL" <<EOF
{
  "content": "🚀 **Deployment successful**\n**Host:** $HOSTNAME\n**Started:** $DEPLOY_TIME\n**Completed:** $END_DEPLOY_TIME\n**Build duration:** $((BUILD_DURATION / 60)) minutes\n**Services:**\n• backend\n• worker-image\n• worker-sms\n• worker-email\n• worker-discord\n• platform"
}
EOF

else
    echo ""
    echo -e "${YELLOW}⚠ Deployment failed, attempting rollback to previous images...${NC}"
    
    # Rollback: retag previous images as latest
    docker tag lyton505/reusevu:backend-prev \
               lyton505/reusevu:backend-latest 2>/dev/null || true
    
    docker tag lyton505/reusevu:platform-prev \
               lyton505/reusevu:platform-latest 2>/dev/null || true

    docker tag lyton505/reusevu:landing-prev \
               lyton505/reusevu:landing-latest 2>/dev/null || true 

    docker tag lyton505/reusevu:ingestion-worker-prev \
               lyton505/reusevu:ingestion-worker-latest 2>/dev/null || true
    
    echo -e "${BLUE}Restarting services with previous images...${NC}"
    
    # Attempt to start with previous images
    DOPPLER_BACKEND_TOKEN="$DOPPLER_BACKEND_TOKEN" \
    DOPPLER_PLATFORM_TOKEN="$DOPPLER_PLATFORM_TOKEN" \
    DOPPLER_LANDING_TOKEN="$DOPPLER_LANDING_TOKEN" \
    docker compose -f docker-compose-prod.yml up -d --force-recreate \
      backend platform landing
    
    if [ $? -eq 0 ]; then
        echo ""
        echo -e "${GREEN}✓ Rollback successful - running previous version${NC}"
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
  "content": "⚠️ **Deployment rolled back**\n**Host:** $HOSTNAME\n**Started:** $DEPLOY_TIME\n**Rolled back at:** $END_DEPLOY_TIME\n**Build duration:** $((BUILD_DURATION / 60)) minutes\n**Status:** New deployment failed, reverted to previous images\n**Services:**\n• backend\n• worker-image\n• worker-sms\n• worker-email\n• worker-discord\n• platform"
}
EOF
    else
        echo ""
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
  "content": "🚨🚨 **CRITICAL: Deployment and rollback failed**\n**Host:** $HOSTNAME\n**Started:** $DEPLOY_TIME\n**Failed at:** $END_DEPLOY_TIME\n**Build duration:** $((BUILD_DURATION / 60)) minutes\n**Status:** Both new deployment and rollback failed - manual intervention required\n**Services:**\n• backend\n• worker-image\n• worker-sms\n• worker-email\n• worker-discord\n• platform"
}
EOF
        
        exit 1
    fi
fi
