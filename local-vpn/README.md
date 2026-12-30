# 🌐 Local VPN — Self-Hosted Website & Database Hosting

A complete self-hosted VPN stack for hosting websites and databases locally, with permanent external HTTPS access via Cloudflare Tunnel.

## What's Included

| Service | Description | Port |
|---------|-------------|------|
| 🛡️ **WireGuard** (`wg-easy`) | VPN server with web UI + QR codes | 51820/UDP, UI: 51821 |
| 🌐 **Nginx** | Reverse proxy for hosted websites | 8080 (host), 443 |
| 🗄️ **Adminer** | Web-based database manager | 8081 |
| 🐘 **PostgreSQL 16** | Relational database | 5432 |
| 🐬 **MySQL 8** | Relational database | 3306 |
| ☁️ **Cloudflare Tunnel** | External HTTPS links (no port forwarding) | — |
| 📊 **Dashboard** | Admin control panel | 3000 |

---

## 🚀 Quick Start

### Prerequisites
- [Docker Desktop for Windows](https://docs.docker.com/desktop/install/windows-install/) — must be running

### 1. Run the setup script
Open PowerShell in the `LOCAL_VPN` folder:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\setup.ps1
```

### 2. Activate External Access (Cloudflare Tunnel)
To get your permanent HTTPS links:

```powershell
.\activate_tunnel.ps1
```
Follow the prompts to login and create your tunnel. This will automatically configure your `.env` and `cloudflared/` files.

### 3. Connect a VPN Client

1. Open http://localhost:51821 (WireGuard web UI)
2. Use the password shown after `setup.ps1` completes (or check `.env`)
3. Click **"New client"**, give it a name
4. Scan the QR code on your phone (WireGuard app) or download the config for PC
5. Connect — you're now on the VPN!

### 3. Access Databases Over VPN

Once connected to VPN, use `10.8.0.1` as the host:

**PostgreSQL:**
```
Host: 10.8.0.1
Port: 5432
User: vpnadmin
Password: (see .env or setup output)
Database: vpndb
```

**MySQL:**
```
Host: 10.8.0.1
Port: 3306
User: vpnadmin
Password: (see .env or setup output)
Database: vpndb
```

---

## 🌍 Hosting a Website

### Static site
1. Put your HTML/CSS/JS files in `nginx/html/yoursite/`
2. Create `nginx/sites/yoursite.conf`:

```nginx
server {
    listen 80;
    server_name yoursite.local;    # or yoursite.yourdomain.com

    root /usr/share/nginx/html/yoursite;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

3. Restart Nginx:
```powershell
docker compose restart nginx
```

### Proxy to another app/container
```nginx
server {
    listen 80;
    server_name app.yourdomain.com;

    location / {
        proxy_pass http://172.20.0.X:PORT;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## ☁️ External Access (Cloudflare Tunnel)

Get permanent HTTPS URLs — **no port forwarding required**.

### Prerequisites
- Free [Cloudflare account](https://cloudflare.com)
- A domain managed by Cloudflare (or use Cloudflare Pages for a free subdomain)

### Steps

1. **Download cloudflared** for Windows:
   - https://github.com/cloudflare/cloudflared/releases/latest
   - Download `cloudflared-windows-amd64.exe`, rename to `cloudflared.exe`
   - Move to `C:\Windows\System32\` or any folder in your PATH

2. **Create a tunnel:**
   ```powershell
   cloudflared tunnel login
   cloudflared tunnel create local-vpn
   ```

3. **Copy credentials:**
   - Copy the JSON file from `~\.cloudflared\<tunnel-id>.json`
   - Paste it as `cloudflared\credentials.json` in this folder

4. **Edit `.env`:**
   ```
   CLOUDFLARE_TUNNEL_TOKEN=<your-tunnel-id>
   ```

5. **Edit `cloudflared/config.yml`:**  
   Replace `example.com` with your actual domain.

6. **In Cloudflare DNS dashboard:**
   - Add CNAME: `*` → `<tunnel-id>.cfargotunnel.com` (proxied ✅)
   - Add CNAME: `@` → `<tunnel-id>.cfargotunnel.com` (proxied ✅)

7. **Restart the tunnel:**
   ```powershell
   docker compose restart cloudflared
   ```

---

## ☁️ Quick External Links (No Domain Required)

If you don't have a domain, you can use **Quick Tunnels**. These generate random URLs (e.g., `xxx.trycloudflare.com`) every time they start.

### 1. Start the quick tunnels
```powershell
docker compose --profile tunnels up -d
```

### 2. Find your links
Check the logs of the tunnel containers:
```powershell
docker compose logs tunnel-hms
docker compose logs tunnel-dashboard
```
Look for lines like: `Your quick Tunnel has been created! Visit it at: https://...`

Your sites are now live at `https://yoursite.yourdomain.com` 🎉

---

## 🛑 Managing the Stack

```powershell
# Stop everything
docker compose down

# Start everything
docker compose up -d

# View logs
docker compose logs -f

# Restart a single service
docker compose restart nginx
docker compose restart wg-easy
```

---

## 📁 Folder Structure

```
LOCAL_VPN/
├── docker-compose.yml     # All services
├── .env                   # Credentials (DO NOT commit to git!)
├── setup.ps1              # One-click setup
├── nginx/
│   ├── nginx.conf         # Main Nginx config
│   ├── sites/             # Add .conf here for each website
│   └── html/              # Put static website files here
├── dashboard/
│   ├── index.html         # Admin UI
│   ├── server.js          # API server
│   └── package.json
├── cloudflared/
│   ├── config.yml         # Tunnel routing
│   └── credentials.json   # (you add this)
└── data/                  # Database volumes
```

---

## 🔒 Security Notes

- Databases are **not externally exposed** — only accessible inside the VPN
- All external traffic uses **Cloudflare's end-to-end encryption**
- Keep `.env` private — never commit it to version control
- Add peers individually in the WireGuard UI; revoke access by deleting the peer