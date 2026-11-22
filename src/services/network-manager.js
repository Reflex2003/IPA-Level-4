'use strict';

const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

function tailscalePath(env = process.env, platform = process.platform) {
  if (env.IPA_TAILSCALE_PATH) return env.IPA_TAILSCALE_PATH;
  if (platform === 'win32') return path.join(env.ProgramFiles || 'C:\\Program Files', 'Tailscale', 'tailscale.exe');
  return 'tailscale';
}

function localInterfaces(source = os.networkInterfaces()) {
  const result = [];
  for (const [name, addresses] of Object.entries(source || {})) {
    for (const address of addresses || []) {
      if (address.internal) continue;
      if (address.family !== 'IPv4' && address.family !== 4) continue;
      result.push({ name, family: 'IPv4', address: address.address, cidr: address.cidr || null, scope: 'local' });
    }
  }
  return result;
}

function mapTailscaleStatus(status) {
  if (!status || typeof status !== 'object') return { installed: true, backendState: 'unknown', authenticated: false, self: null, peers: [], exitNode: { supported: false, advertised: false, selected: false } };
  const self = status.Self && typeof status.Self === 'object' ? status.Self : null;
  const onlineIps = (status.TailscaleIPs || self?.TailscaleIPs || []).filter((ip) => typeof ip === 'string' && !ip.startsWith('fd7a:'));
  const backendState = String(status.BackendState || 'unknown');
  const authenticated = backendState === 'Running' && Boolean(self && (self.Online || self.Active) && onlineIps.length);
  const rawPeers = Object.values(status.Peer || {});
  const peers = rawPeers.map((peer) => ({
    name: String(peer.HostName || peer.DNSName || 'Trusted tailnet peer').replace(/\.$/, ''),
    os: String(peer.OS || 'unknown'),
    online: Boolean(peer.Online),
    active: Boolean(peer.Active),
    ips: (peer.TailscaleIPs || []).filter((ip) => typeof ip === 'string' && !ip.startsWith('fd7a:')),
    lastSeen: peer.LastSeen || null,
    exitNodeOption: Boolean(peer.ExitNodeOption),
  }));
  return {
    installed: true,
    backendState,
    authenticated,
    self: self ? { hostName: String(self.HostName || 'This device'), os: String(self.OS || 'unknown'), ips: onlineIps, online: Boolean(self.Online || self.Active) } : null,
    peers,
    exitNode: { supported: Boolean(self?.ExitNodeOption), advertised: Boolean((status.AdvertiseRoutes || []).includes('0.0.0.0/0') && authenticated), selected: Boolean(status.ExitNodeStatus || status.ExitNodeIP || status.ExitNodeID) },
  };
}

function createNetworkManager({ runTailscale, interfacesProvider = os.networkInterfaces, platform = process.platform, env = process.env, now = () => new Date() } = {}) {
  const executable = tailscalePath(env, platform);
  const run = runTailscale || (async (args) => {
    const { stdout } = await execFileAsync(executable, args, { timeout: 2500, maxBuffer: 1024 * 1024, windowsHide: true });
    return stdout;
  });

  async function snapshot() {
    const interfaces = localInterfaces(interfacesProvider());
    let tailscale;
    try { tailscale = mapTailscaleStatus(JSON.parse(await run(['status', '--json']))); }
    catch (error) { tailscale = { ...mapTailscaleStatus(null), installed: error.code !== 'ENOENT', backendState: error.code === 'ENOENT' ? 'not-installed' : 'unavailable', detail: error.code === 'ENOENT' ? 'Tailscale is not installed.' : 'Tailscale is installed but has no active authenticated network state.' }; }
    const tailscaleOnline = tailscale.authenticated && Boolean(tailscale.self?.online);
    const activeTransport = tailscaleOnline ? 'TAILSCALE' : interfaces.length ? 'LOCAL' : tailscale.backendState === 'Starting' ? 'CONNECTING' : 'OFFLINE';
    const state = tailscaleOnline ? 'available' : interfaces.length ? (tailscale.installed && ['Starting', 'NeedsLogin'].includes(tailscale.backendState) ? 'degraded' : 'available') : tailscale.installed ? 'degraded' : 'unavailable';
    const availableTransports = [];
    if (interfaces.length) availableTransports.push('LOCAL');
    if (tailscaleOnline) availableTransports.push('TAILSCALE');
    if (!availableTransports.length) availableTransports.push('OFFLINE');
    return {
      generatedAt: now().toISOString(),
      state,
      activeTransport,
      preferredTransport: tailscaleOnline ? 'TAILSCALE' : interfaces.length ? 'LOCAL' : 'OFFLINE',
      availableTransports,
      local: { state: interfaces.length ? 'available' : 'unavailable', interfaces },
      tailscale,
      routing: { internetExitNodeEnabled: Boolean(tailscale.exitNode?.selected), privateNetworkAccessIndependent: true },
      note: 'This reports laptop network readiness. IPA service access is a separate loopback-only listener until a protected device-node transport is configured.',
    };
  }

  return { snapshot };
}

module.exports = { createNetworkManager, mapTailscaleStatus, localInterfaces, tailscalePath };
