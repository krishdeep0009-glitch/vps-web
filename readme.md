... existing code ...
## Quick Start

```bash
npm install
npm run dev -- --host 0.0.0.0 --port 3000
```

Open `http://localhost:3000` (or `http://YOUR_VPS_IP:3000`) and sign in with your admin credentials.

## Default Admin Credentials

- **Username:** `admin`
- **Password:** `admin123`

You can also create additional accounts from the **Register** tab on the login screen.

## Host Node & Kernel Specs

- **Node Name:** `localnode`
- **Kernel:** `AtlasHost Kernel v6.8-atlashost-x86_64` (`6.8.0-AtlasHost`)
- **Default Container Profile:** `16 GB RAM` • `4 vCore CPU` • `20 GB NVMe Disk`
- **Supported Stack:** `systemd` (PID 1 / cgroup v2), `dockerd` (Docker-in-Docker), Pterodactyl Panel, and Wings daemon

## Production Build & Systemd Service

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 3000
```

Example `/etc/systemd/system/atlashost-panel.service`:

```ini
[Unit]
Description=AtlasHost VPS Manager Panel
After=network.target docker.service

[Service]
Type=simple
WorkingDirectory=/opt/atlashost-vps-manager
ExecStart=/usr/bin/npm run dev -- --host 0.0.0.0 --port 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
