#!/usr/bin/env bash

# Exit immediately if a command exits with a non-zero status
set -e

# ANSI Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color
DARKGRAY='\033[1;30m'
WHITE='\033[1;37m'

# Get directory where script resides
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo -e ""
echo -e "${CYAN}  LOCAL VPN SETUP (LINUX)${NC}"
echo -e "${DARKGRAY}  ===================================${NC}"
echo -e ""

# ── 1. Check Docker ─────────────────────────────────────────────────────────
echo -e "${YELLOW}1/5  Checking Docker...${NC}"
if ! docker info >/dev/null 2>&1; then
    echo -e "${RED}     ERROR: Docker is not running. Please start the Docker daemon first.${NC}"
    exit 1
fi
echo -e "${GREEN}     OK: Docker is running${NC}"

# ── 2. Generate secure passwords ────────────────────────────────────────────
echo -e ""
echo -e "${YELLOW}2/5  Generating secure credentials...${NC}"

new_random_password() {
    local length=$1
    # Use tr and /dev/urandom to generate an alphanumeric password
    tr -dc 'A-Za-z0-9' < /dev/urandom | head -c "$length"
}

pgPass=$(new_random_password 28)
mysqlRoot=$(new_random_password 28)
mysqlPass=$(new_random_password 28)
wgPass=$(new_random_password 20)

echo -e "${DARKGRAY}     Generating WireGuard password hash...${NC}"
wgHash=""
if wgRaw=$(docker run --rm ghcr.io/wg-easy/wg-easy wgpw "$wgPass" 2>&1); then
    # Extract the line containing PASSWORD_HASH
    matchLine=$(echo "$wgRaw" | grep "PASSWORD_HASH")
    if [ -not -z "$matchLine" ]; then
        # Extract the hash and clean single quotes and carriage returns
        wgHash=$(echo "$matchLine" | cut -d'=' -f2- | tr -d " '" | tr -d '\r')
    fi
fi

if [ -z "$wgHash" ]; then
    wgHash="PLAIN_PASSWORD_SEE_BELOW"
    echo -e "${YELLOW}     NOTE: Could not auto-hash WireGuard password. Enter plain password in wg-easy UI instead.${NC}"
else
    # Escape $ signs as $$ for Docker Compose environment file substitution
    wgHashEscaped=$(echo "$wgHash" | sed 's/\$/\$\$/g')
fi

# Get public IP
publicIp="localhost"
echo -e "${DARKGRAY}     Detecting public IP...${NC}"
if ipJson=$(curl -s --max-time 5 https://api.ipify.org?format=json 2>/dev/null); then
    publicIp=$(echo "$ipJson" | grep -o '"ip":"[^"]*' | grep -o '[^"]*$')
fi

if [ -z "$publicIp" ]; then
    publicIp="localhost"
    echo -e "${YELLOW}     NOTE: Could not detect public IP. Using 'localhost'.${NC}"
fi

# Write .env file
cat << EOF > .env
# WireGuard
WG_HOST=$publicIp
WG_PASSWORD_HASH=${wgHashEscaped:-$wgHash}

# PostgreSQL
POSTGRES_USER=vpnadmin
POSTGRES_PASSWORD=$pgPass
POSTGRES_DB=vpndb

# MySQL
MYSQL_ROOT_PASSWORD=$mysqlRoot
MYSQL_USER=vpnadmin
MYSQL_PASSWORD=$mysqlPass
MYSQL_DB=vpndb

# Cloudflare Tunnel
CLOUDFLARE_TUNNEL_TOKEN=YOUR_TUNNEL_TOKEN_HERE
TUNNEL_NAME=local-vpn
EOF

echo -e "${GREEN}     OK: Credentials generated and saved to .env${NC}"

# ── 3. Create required directories ──────────────────────────────────────────
echo -e ""
echo -e "${YELLOW}3/5  Creating directories...${NC}"
mkdir -p nginx/sites nginx/html cloudflared data/postgres data/mysql
echo -e "${GREEN}     OK: Directories ready${NC}"

# ── 4. Pull Docker images ────────────────────────────────────────────────────
echo -e ""
echo -e "${YELLOW}4/5  Pulling Docker images (first run may take a few minutes)...${NC}"
if ! docker compose pull; then
    echo -e "${YELLOW}     WARNING: Some images failed to pull. Proceeding anyway...${NC}"
else
    echo -e "${GREEN}     OK: Images ready${NC}"
fi

# ── 5. Start the stack ───────────────────────────────────────────────────────
echo -e ""
echo -e "${YELLOW}5/5  Starting services...${NC}"
if ! docker compose up -d; then
    echo -e "${RED}     ERROR: Failed to start containers. Check Docker output above.${NC}"
    exit 1
fi
echo -e "${GREEN}     OK: All services launched!${NC}"

# ── Summary ──────────────────────────────────────────────────────────────────
echo -e ""
echo -e "${CYAN}  ===================================${NC}"
echo -e "${GREEN}  LOCAL VPN IS RUNNING!${NC}"
echo -e "${CYAN}  ===================================${NC}"
echo -e ""
echo -e "  Dashboard:      http://localhost:3000"
echo -e "  WireGuard UI:   http://localhost:51821"
echo -e "  Web Server:     http://localhost:8080"
echo -e ""
echo -e "  WireGuard UI Password : ${CYAN}$wgPass${NC}"
echo -e "  PostgreSQL password   : ${CYAN}$pgPass${NC}"
echo -e "  MySQL password        : ${CYAN}$mysqlPass${NC}"
echo -e ""
echo -e "${DARKGRAY}  All credentials saved in .env${NC}"
echo -e "${YELLOW}  For external access, see README.md or Dashboard -> External Tunnel${NC}"
echo -e ""

# Open dashboard in browser
if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000" >/dev/null 2>&1 &
elif command -v sensible-browser >/dev/null 2>&1; then
    sensible-browser "http://localhost:3000" >/dev/null 2>&1 &
fi
