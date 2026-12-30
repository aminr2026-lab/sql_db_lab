param()
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host ""
Write-Host "  LOCAL VPN SETUP" -ForegroundColor Cyan
Write-Host "  ===================================" -ForegroundColor DarkGray
Write-Host ""

# ── 1. Check Docker ─────────────────────────────────────────────────────────
Write-Host "1/5  Checking Docker..." -ForegroundColor Yellow
try {
    $null = docker info 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Docker daemon not running" }
    Write-Host "     OK: Docker is running" -ForegroundColor Green
}
catch {
    Write-Host "     ERROR: Docker is not running. Please start Docker Desktop first." -ForegroundColor Red
    exit 1
}

# ── 2. Generate secure passwords ────────────────────────────────────────────
Write-Host ""
Write-Host "2/5  Generating secure credentials..." -ForegroundColor Yellow

function New-RandomPassword {
    param([int]$Length = 24)
    $chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    return -join ((1..$Length) | ForEach-Object { $chars[(Get-Random -Maximum $chars.Length)] })
}

$pgPass = New-RandomPassword 28
$mysqlRoot = New-RandomPassword 28
$mysqlPass = New-RandomPassword 28
$wgPass = New-RandomPassword 20

# Try to generate bcrypt hash for WireGuard
Write-Host "     Generating WireGuard password hash..." -ForegroundColor DarkGray
$wgHash = $null
try {
    $rawOutput = docker run --rm ghcr.io/wg-easy/wg-easy wgpw "$wgPass" 2>&1
    $matchLine = $rawOutput | Where-Object { $_ -match "PASSWORD_HASH" } | Select-Object -First 1
    if ($matchLine) {
        $wgHash = ($matchLine -split "=", 2)[1].Trim().Trim("'")
    }
}
catch {
    $wgHash = $null
}
if (-not $wgHash) {
    $wgHash = "PLAIN_PASSWORD_SEE_BELOW"
    Write-Host "     NOTE: Could not auto-hash WireGuard password. Enter plain password in wg-easy UI instead." -ForegroundColor Yellow
}

# Get public IP
$publicIp = "localhost"
try {
    $publicIp = (Invoke-RestMethod "https://api.ipify.org?format=json" -TimeoutSec 5).ip
}
catch {
    Write-Host "     NOTE: Could not detect public IP. Using 'localhost'." -ForegroundColor Yellow
}

# Write .env
$envLines = @(
    "# WireGuard",
    "WG_HOST=$publicIp",
    "WG_PASSWORD_HASH=$wgHash",
    "",
    "# PostgreSQL",
    "POSTGRES_USER=vpnadmin",
    "POSTGRES_PASSWORD=$pgPass",
    "POSTGRES_DB=vpndb",
    "",
    "# MySQL",
    "MYSQL_ROOT_PASSWORD=$mysqlRoot",
    "MYSQL_USER=vpnadmin",
    "MYSQL_PASSWORD=$mysqlPass",
    "MYSQL_DB=vpndb",
    "",
    "# Cloudflare Tunnel",
    "CLOUDFLARE_TUNNEL_TOKEN=YOUR_TUNNEL_TOKEN_HERE",
    "TUNNEL_NAME=local-vpn"
)
Set-Content -Path "$root\.env" -Value $envLines -Encoding UTF8
Write-Host "     OK: Credentials generated and saved to .env" -ForegroundColor Green

# ── 3. Create required directories ──────────────────────────────────────────
Write-Host ""
Write-Host "3/5  Creating directories..." -ForegroundColor Yellow
@("$root\nginx\sites", "$root\nginx\html", "$root\cloudflared", "$root\data\postgres", "$root\data\mysql") | ForEach-Object {
    if (-not (Test-Path $_)) { New-Item -ItemType Directory -Path $_ -Force | Out-Null }
}
Write-Host "     OK: Directories ready" -ForegroundColor Green

# ── 4. Pull Docker images ────────────────────────────────────────────────────
Write-Host ""
Write-Host "4/5  Pulling Docker images (first run may take a few minutes)..." -ForegroundColor Yellow
docker compose -f "$root\docker-compose.yml" pull
if ($LASTEXITCODE -ne 0) {
    Write-Host "     WARNING: Some images failed to pull. Proceeding anyway..." -ForegroundColor Yellow
}
else {
    Write-Host "     OK: Images ready" -ForegroundColor Green
}

# ── 5. Start the stack ───────────────────────────────────────────────────────
Write-Host ""
Write-Host "5/5  Starting services..." -ForegroundColor Yellow
docker compose -f "$root\docker-compose.yml" up -d
if ($LASTEXITCODE -ne 0) {
    Write-Host "     ERROR: Failed to start containers. Check Docker output above." -ForegroundColor Red
    exit 1
}
Write-Host "     OK: All services launched!" -ForegroundColor Green

# ── Summary ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "  ===================================" -ForegroundColor Cyan
Write-Host "  LOCAL VPN IS RUNNING!" -ForegroundColor Green
Write-Host "  ===================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Dashboard:      http://localhost:3000" -ForegroundColor White
Write-Host "  WireGuard UI:   http://localhost:51821" -ForegroundColor White
Write-Host "  Web Server:     http://localhost:8080" -ForegroundColor White
Write-Host ""
Write-Host "  WireGuard UI Password : $wgPass" -ForegroundColor Cyan
Write-Host "  PostgreSQL password   : $pgPass" -ForegroundColor Cyan
Write-Host "  MySQL password        : $mysqlPass" -ForegroundColor Cyan
Write-Host ""
Write-Host "  All credentials saved in .env" -ForegroundColor DarkGray
Write-Host "  For external access, see README.md or Dashboard -> External Tunnel" -ForegroundColor Yellow
Write-Host ""

# Open dashboard
Start-Process "http://localhost:3000"
