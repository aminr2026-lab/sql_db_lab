const express = require('express');
const Docker = require('dockerode');
const cors = require('cors');
const path = require('path');

const app = express();
const docker = new Docker({ socketPath: '/var/run/docker.sock' });
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ─── Helper: get container status ─────────────────────────────────────────────
async function getContainerInfo(name) {
    try {
        const container = docker.getContainer(name);
        const info = await container.inspect();
        return {
            name,
            status: info.State.Status,
            running: info.State.Running,
            started: info.State.StartedAt,
            image: info.Config.Image,
        };
    } catch {
        return { name, status: 'not found', running: false };
    }
}

// ─── Helper: extract trycloudflare URL from container logs ────────────────────
async function getTunnelUrl(containerName) {
    try {
        const container = docker.getContainer(containerName);
        const logStream = await container.logs({ stdout: true, stderr: true, tail: 50 });
        const logText = logStream.toString('utf8');
        const match = logText.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
        return match ? match[0] : null;
    } catch {
        return null;
    }
}

// ─── API: all container statuses ──────────────────────────────────────────────
app.get('/api/status', async (req, res) => {
    const services = [
        'wg-easy', 'nginx', 'adminer', 'postgres',
        'autoexchange_app', 'tunnel-autoexchange', 'tunnel-dashboard', 'dashboard'
    ];
    const results = await Promise.all(services.map(getContainerInfo));
    res.json(results);
});

// ─── API: connection info ──────────────────────────────────────────────────────
app.get('/api/connections', (req, res) => {
    const host = process.env.WG_HOST || 'localhost';
    res.json({
        wireguard: {
            vpnSubnet: '10.8.0.0/24',
            serverIP: '10.8.0.1',
            udpPort: 51927,
            webUI: `http://${host}:51821`,
        },
        postgres: {
            host: host,
            port: 5432,
            user: process.env.POSTGRES_USER || 'vpnadmin',
            database: process.env.POSTGRES_DB || 'vpndb',
            connectionString: `postgresql://${process.env.POSTGRES_USER}:****@${host}:5432/${process.env.POSTGRES_DB}`,
        },
        tunnelName: process.env.TUNNEL_NAME || 'local-vpn',
    });
});

// ─── API: get nginx site configs ───────────────────────────────────────────────
app.get('/api/sites', (req, res) => {
    try {
        res.json({
            sites: [
                { name: 'Default (Dashboard)', url: `http://${process.env.WG_HOST || 'localhost'}`, status: 'active' },
            ],
            note: 'Add .conf files in nginx/sites/ to host more websites',
        });
    } catch {
        res.json({ sites: [], note: 'Could not read sites directory' });
    }
});

// ─── API: cloudflare tunnel status ────────────────────────────────────────────
// Checks the two Quick Tunnel containers (tunnel-autoexchange, tunnel-dashboard)
// and extracts their generated trycloudflare.com URLs from logs.
app.get('/api/tunnel', async (req, res) => {
    const [appTunnel, dashTunnel] = await Promise.all([
        getContainerInfo('tunnel-autoexchange'),
        getContainerInfo('tunnel-dashboard'),
    ]);

    // Also check if legacy named tunnel is running
    const namedTunnel = await getContainerInfo('cloudflared');

    const quickTunnelRunning = appTunnel.running || dashTunnel.running;
    const namedTunnelRunning = namedTunnel.running;
    const anyRunning = quickTunnelRunning || namedTunnelRunning;

    // Extract the live URLs from container logs
    let appUrl = null;
    let dashUrl = null;

    if (appTunnel.running) {
        appUrl = await getTunnelUrl('tunnel-autoexchange');
    }
    if (dashTunnel.running) {
        dashUrl = await getTunnelUrl('tunnel-dashboard');
    }

    res.json({
        running: anyRunning,
        quickTunnel: {
            running: quickTunnelRunning,
            appStatus: appTunnel.status,
            dashStatus: dashTunnel.status,
            appUrl,
            dashUrl,
        },
        namedTunnel: {
            running: namedTunnelRunning,
            status: namedTunnel.status,
        },
        status: anyRunning ? 'running' : 'not found',
        tunnelName: process.env.TUNNEL_NAME || 'local-vpn',
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Local VPN Dashboard running at http://localhost:${PORT}\n`);
});
