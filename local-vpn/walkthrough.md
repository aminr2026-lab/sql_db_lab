# Walkthrough — Multiple External Links

I have implemented a flexible way to expose both your **HMS App** and the **Admin Dashboard** via separate external links.

## Changes Made

### 1. Dual Quick Tunnels
I added two new services to [docker-compose.yml](file:///c:/Users/AM/Desktop/LOCAL_VPN/docker-compose.yml):
- `tunnel-hms`: Pointing to `https://nuclear-stored-phone-extraction.trycloudflare.com`
- `tunnel-dashboard`: Pointing to `https://owen-costs-tokyo-vocabulary.trycloudflare.com`

### 2. Sidebar Fix
I updated [DashboardLayout.tsx](file:///c:/Users/AM/Documents/hms-nextjs/client/src/components/DashboardLayout.tsx) to fix the mobile menu icon.

### 2. Profile-Based Launch
These tunnels are placed under the `tunnels` profile, so they don't start automatically unless you want them to. This keeps your startup fast and clean.

### 3. Documentation
I updated the [README.md](file:///c:/Users/AM/Desktop/LOCAL_VPN/README.md) with a new section: **"Quick External Links (No Domain Required)"**.

---

## How to Use

1.  **Start the tunnels:**
    ```powershell
    docker compose --profile tunnels up -d
    ```

2.  **Get your links:**
    Run these commands to see the generated `.trycloudflare.com` URLs:
    ```powershell
    docker compose logs tunnel-hms
    docker compose logs tunnel-dashboard
    ```

3.  **Access your apps:**
    Each log will contain a line like `https://xxx.trycloudflare.com`. Bookmark these for external access!

---

## Alternative: Professional Domain
If you prefer to use your own domain (e.g., `hms.yourdomain.com`), the existing `cloudflared` service is still available under the `named-tunnel` profile. You can configure it in [cloudflared/config.yml](file:///c:/Users/AM/Desktop/LOCAL_VPN/cloudflared/config.yml).
