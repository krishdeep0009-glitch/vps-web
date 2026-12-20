import express from 'express';
import cors from 'cors';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const LIVE_DOCKER = process.env.LIVE_DOCKER === 'true';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

const LOCAL_NODE = {
  name: 'localnode',
  fqdn: 'localnode.atlashost.local',
  ip: '10.240.12.1',
  status: 'online',
  kernel: 'AtlasHost Kernel v6.8-atlashost-x86_64',
  unameR: '6.8.0-AtlasHost',
  defaultProfile: {
    ramGb: 16,
    cpuCores: 4,
    diskGb: 20,
    features: ['systemd', 'dockerd', 'pterodactyl', 'wings']
  }
};

const users = [
  { username: 'admin', password: 'admin123', email: 'admin@atlashost.io', role: 'Admin' }
];

const containers = [
  {
    id: 'atl-94f2a8c1',
    name: 'ptero-node-eu01',
    node: 'localnode',
    status: 'running',
    ram: 16,
    cpu: 4,
    disk: 20,
    kernel: 'AtlasHost',
    features: { systemd: true, dockerd: true, pterodactyl: true, wings: true }
  }
];

function buildDockerRun({ name, ram = 16, cpu = 4, disk = 20, features = {} }) {
  const ports = [];
  if (features.pterodactyl !== false) ports.push('-p 80:80', '-p 443:443');
  if (features.wings !== false) ports.push('-p 8080:8080', '-p 2022:2022');

  return [
    'docker run -d',
    `  --name ${name}`,
    `  --hostname ${name}`,
    '  --privileged',
    '  --cgroupns=host',
    `  --memory="${ram}g"`,
    `  --cpus="${cpu}.0"`,
    `  --storage-opt size=${disk}G`,
    '  --restart=unless-stopped',
    '  --label io.atlashost.node="localnode"',
    '  -e ATLAS_NODE="localnode"',
    `  -e ATLAS_KERNEL="${LOCAL_NODE.unameR}"`,
    '  -v /sys/fs/cgroup:/sys/fs/cgroup:rw',
    ...ports.map((p) => `  ${p}`),
    '  ghcr.io/atlashost/vps-systemd-dockerd:6.8-atlas /sbin/init'
  ].join(' \\\n');
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    node: LOCAL_NODE.name,
    kernel: LOCAL_NODE.kernel,
    liveDocker: LIVE_DOCKER
  });
});

app.get('/api/node', (_req, res) => {
  res.json({ ...LOCAL_NODE, liveDocker: LIVE_DOCKER });
});
app.post('/api/containers', async (req, res) => {
  const rawName = String(req.body?.name || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  if (!rawName) {
    return res.status(400).json({ error: 'Valid container name is required' });
  }

  const record = {
    id: `atl-${Math.random().toString(16).slice(2, 10)}`,
    name: rawName,
    node: 'localnode',
    status: 'running',
    ram: Number(req.body?.ram || 16),
    cpu: Number(req.body?.cpu || 4),
    disk: Number(req.body?.disk || 20),
    kernel: 'AtlasHost',
    features: {
      systemd: req.body?.features?.systemd ?? true,
      dockerd: req.body?.features?.dockerd ?? true,
      pterodactyl: req.body?.features?.pterodactyl ?? true,
      wings: req.body?.features?.wings ?? true
    }
  };

  let dockerOutput = null;
  if (LIVE_DOCKER) {
    try {
      const args = [
        'run', '-d',
        '--name', record.name,
        '--hostname', record.name,
        '--privileged',
        '--cgroupns=host',
        `--memory=${record.ram}g`,
        `--cpus=${record.cpu}.0`,
        '--restart=unless-stopped',
        '--label', 'io.atlashost.node=localnode',
        '-e', 'ATLAS_NODE=localnode',
        '-e', `ATLAS_KERNEL=${LOCAL_NODE.unameR}`,
        '-v', '/sys/fs/cgroup:/sys/fs/cgroup:rw',
        'ghcr.io/atlashost/vps-systemd-dockerd:6.8-atlas',
        '/sbin/init'
      ];
      const { stdout } = await execFileAsync('docker', args);
      dockerOutput = stdout.trim();
    } catch (err) {
      return res.status(500).json({
        error: 'Failed to launch live Docker container on localnode',
        details: err?.stderr || err?.message || String(err)
      });
    }
  }

  containers.unshift(record);
  return res.status(201).json({
    container: record,
    dockerRun: buildDockerRun(record),
    dockerOutput
  });
});

app.get('/api/containers', (_req, res) => {
  res.json({ containers });
});

app.post('/api/containers', (req, res) => {
  const rawName = String(req.body?.name || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  if (!rawName) {
    return res.status(400).json({ error: 'Valid container name is required' });
  }

  const record = {
    id: `atl-${Math.random().toString(16).slice(2, 10)}`,
    name: rawName,
    node: 'localnode',
    status: 'running',
    ram: Number(req.body?.ram || 16),
    cpu: Number(req.body?.cpu || 4),
    disk: Number(req.body?.disk || 20),
    kernel: 'AtlasHost',
    features: {
      systemd: req.body?.features?.systemd ?? true,
      dockerd: req.body?.features?.dockerd ?? true,
      pterodactyl: req.body?.features?.pterodactyl ?? true,
      wings: req.body?.features?.wings ?? true
    }
  };

  containers.unshift(record);
  return res.status(201).json({
    container: record,
    dockerRun: buildDockerRun(record)
  });
});

app.post('/api/containers/:id/action', (req, res) => {
  const target = containers.find((c) => c.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'Container not found' });
  }
  const action = req.body?.action;
  if (action === 'start') target.status = 'running';
  else if (action === 'stop') target.status = 'stopped';
  else if (action === 'restart') target.status = 'running';
  else return res.status(400).json({ error: 'Unsupported action' });

  return res.json({ container: target });
});

app.delete('/api/containers/:id', (req, res) => {
  const idx = containers.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Container not found' });
  }
  const [removed] = containers.splice(idx, 1);
  return res.json({ deleted: removed });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AtlasHost API running on http://0.0.0.0:${PORT} (node: localnode)`);
});