# ─────────────────────────────────────────────────────────────────────────────
#  LOCAL VPN — Cloudflare Tunnel Activation Script
#  Run: .\activate_tunnel.ps1
# ─────────────────────────────────────────────────────────────────────────────

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "`n☁️  CLOUDFLARE TUNNEL ACTIVATION" -ForegroundColor Cyan
Write-Host "═══════════════════════════════════`n" -ForegroundColor DarkGray

# ── 1. Check for cloudflared CLI ─────────────────────────────────────────────
Write-Host "1/4  Checking for cloudflared CLI..." -ForegroundColor Yellow
$cloudflaredPath = try { Get-Command cloudflared -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source } catch { $null }

if (-not $cloudflaredPath) {
    Write-Host "     ❌ cloudflared CLI not found in PATH." -ForegroundColor Red
    Write-Host "     Downloading cloudflared-windows-amd64.exe..." -ForegroundColor DarkGray
    $url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
    $dest = "$root\cloudflared.exe"
    Invoke-WebRequest -Uri $url -OutFile $dest
    Write-Host "     ✅ Downloaded to $dest" -ForegroundColor Green
    Write-Host "     Please add this directory to your PATH or move it to C:\Windows\System32\" -ForegroundColor Yellow
    $cloudflaredCmd = "$root\cloudflared.exe"
}
else {
    Write-Host "     ✅ cloudflared is installed at $cloudflaredPath" -ForegroundColor Green
    $cloudflaredCmd = "cloudflared"
}

# ── 2. Login to Cloudflare ──────────────────────────────────────────────────
Write-Host "`n2/4  Logging into Cloudflare..." -ForegroundColor Yellow
Write-Host "     This will open a browser window for authentication." -ForegroundColor DarkGray
Write-Host "     Please complete the login and select the domain you want to use." -ForegroundColor Yellow
Start-Process $cloudflaredCmd -ArgumentList "tunnel login" -Wait

# ── 3. Create Tunnel ────────────────────────────────────────────────────────
Write-Host "`n3/4  Creating 'local-vpn' tunnel..." -ForegroundColor Yellow
$tunnelName = "local-vpn"
$createOutput = & $cloudflaredCmd tunnel create $tunnelName 2>&1
$tunnelId = $null

if ($createOutput -match "Created tunnel local-vpn with id ([\w-]+)") {
    $tunnelId = $matches[1]
    Write-Host "     ✅ Tunnel created with ID: $tunnelId" -ForegroundColor Green
}
else {
    Write-Host "     ⚠️ Tunnel creation output: $createOutput" -ForegroundColor Yellow
    # Try to list existing tunnels if creation failed (e.g., already exists)
    $listOutput = & $cloudflaredCmd tunnel list 2>&1
    if ($listOutput -match "$tunnelName\s+([\w-]+)") {
        $tunnelId = $matches[1]
        Write-Host "     ✅ Found existing tunnel ID: $tunnelId" -ForegroundColor Green
    }
    else {
        Write-Host "     ❌ Could not find or create tunnel ID. Please check the output above." -ForegroundColor Red
        exit 1
    }
}

# ── 4. Configure local files ────────────────────────────────────────────────
Write-Host "`n4/4  Configuring local files..." -ForegroundColor Yellow

# Update .env
$envPath = "$root\.env"
if (Test-Path $envPath) {
    $envContent = Get-Content $envPath
    $newEnvContent = $envContent -replace "CLOUDFLARE_TUNNEL_TOKEN=.*", "CLOUDFLARE_TUNNEL_TOKEN=$tunnelId"
    $newEnvContent = $newEnvContent -replace "TUNNEL_NAME=.*", "TUNNEL_NAME=$tunnelName"
    Set-Content -Path $envPath -Value $newEnvContent -Encoding UTF8
    Write-Host "     ✅ Updated .env with tunnel ID" -ForegroundColor Green
}
else {
    Write-Host "     ⚠️ .env file not found. Skipping auto-update." -ForegroundColor Yellow
}

# Copy credentials file
# On Windows, cloudflared stores credentials in ~/.cloudflared/<tunnel-id>.json
$homeCredsPath = "$HOME\.cloudflared\$tunnelId.json"
$targetCredsPath = "$root\cloudflared\credentials.json"

if (Test-Path $homeCredsPath) {
    Copy-Item -Path $homeCredsPath -Destination $targetCredsPath -Force
    Write-Host "     ✅ Copied credentials to $targetCredsPath" -ForegroundColor Green
}
else {
    Write-Host "     ❌ Could not find credentials file at $homeCredsPath" -ForegroundColor Red
    Write-Host "     Please manually copy the JSON file from $homeCredsPath to $targetCredsPath" -ForegroundColor Yellow
}

# ── Done! ───────────────────────────────────────────────────────────────────
Write-Host "`n═══════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  🎉  CLOUDFLARE TUNNEL PREPARED!" -ForegroundColor Green
Write-Host "═══════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Next Steps:" -ForegroundColor White
Write-Host "  1. Update cloudflared/config.yml with your domain." -ForegroundColor Yellow
Write-Host "  2. Restart the tunnel container:" -ForegroundColor White
Write-Host "     docker compose restart cloudflared" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Tunnel ID: $tunnelId" -ForegroundColor Cyan
Write-Host "═══════════════════════════════════════════════════════`n" -ForegroundColor Cyan
