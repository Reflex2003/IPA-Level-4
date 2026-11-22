'use strict';
const fs = require('node:fs');

function createDeviceMesh({ filePath, now = () => new Date() } = {}) {
  const devices = new Map();
  let loadPromise = null;

  function load() {
    if (!filePath) return Promise.resolve();
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(raw);
      devices.clear();
      for (const device of (data && data.devices) || []) devices.set(device.id, device);
    } catch { /* no file or invalid */ }
    return Promise.resolve();
  }
  if (filePath) loadPromise = load();

  function persist() {
    if (!filePath) return;
    try {
      const dir = require('node:path').dirname(filePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify({ devices: [...devices.values()] }, null, 2));
    } catch { /* best effort */ }
  }

  function register({ id, name, type, platform, connectionType, connectionMethods, currentTransport, endpoint, capabilities, resources = {}, trust, status, permissions, linked, mediaAccess, osVersion, battery, health, runtimeStatus, tools, role, currentTasks, latencyMs, ipaVersion, availabilityState } = {}) {
    if (!id) return null;
    const existing = devices.get(id);
    const device = {
      id,
      name: String(name || existing?.name || id),
      type: String(type || existing?.type || 'generic'),
      platform: String(platform || existing?.platform || 'unknown'),
      connectionType: String(connectionType || existing?.connectionType || 'unknown'),
      connectionMethods: Array.isArray(connectionMethods) ? [...new Set(connectionMethods)] : (existing?.connectionMethods || [String(connectionType || existing?.connectionType || 'unknown')]),
      currentTransport: String(currentTransport || connectionType || existing?.currentTransport || existing?.connectionType || 'unknown'),
      endpoint: endpoint === undefined ? (existing?.endpoint ?? null) : endpoint,
      capabilities: Array.isArray(capabilities) ? [...capabilities] : (existing?.capabilities || []),
      resources: resources && typeof resources === 'object' ? { ...(existing?.resources || {}), ...resources } : (existing?.resources || {}),
      trust: trust || existing?.trust || 'unverified',
      status: status || existing?.status || 'offline',
      mediaAccess: typeof mediaAccess === 'boolean' ? mediaAccess : (existing?.mediaAccess ?? false),
      osVersion: String(osVersion || existing?.osVersion || 'unknown'),
      battery: battery && typeof battery === 'object' ? battery : (existing?.battery || null),
      health: String(health || existing?.health || (status === 'connected' || status === 'active' ? 'available' : 'unknown')),
      runtimeStatus: String(runtimeStatus || existing?.runtimeStatus || 'unknown'),
      tools: Array.isArray(tools) ? [...new Set(tools.filter((item) => typeof item === 'string'))] : (existing?.tools || []),
      role: String(role || existing?.role || 'node'),
      currentTasks: Array.isArray(currentTasks) ? [...currentTasks] : (existing?.currentTasks || []),
      latencyMs: Number.isFinite(latencyMs) ? latencyMs : (existing?.latencyMs ?? null),
      ipaVersion: String(ipaVersion || existing?.ipaVersion || 'unknown'),
      availabilityState: String(availabilityState || status || existing?.availabilityState || 'unknown'),
      lastSeen: existing?.lastSeen || null,
      permissions: Array.isArray(permissions) ? [...permissions] : (existing?.permissions || []),
      linked: typeof linked === 'boolean' ? linked : Boolean(existing?.linked),
    };
    devices.set(id, device);
    persist();
    return device;
  }

  function update(id, patch = {}) {
    const d = devices.get(id);
    if (!d) return null;
    Object.assign(d, patch, { id });
    d.lastSeen = now().toISOString();
    persist();
    return d;
  }

  function remove(id) { const ok = devices.delete(id); if (ok) persist(); return ok; }
  function get(id) { return devices.get(id) || null; }
  function list() { return [...devices.values()]; }
  function byType(type) { return list().filter((d) => d.type === type); }
  function trusted() { return list().filter((d) => d.trust === 'trusted' || d.trust === 'trusted-local'); }
  function connected() { return list().filter((d) => ['connected', 'active', 'online'].includes(d.status)); }

  function link(id) { const d = devices.get(id); if (d) { d.linked = true; persist(); } return d; }
  function unlink(id) { const d = devices.get(id); if (d) { d.linked = false; persist(); } return d; }

  function topology() {
    return list().map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      status: d.status,
      trust: d.trust,
      connectionType: d.connectionType,
      linked: d.linked,
      capabilities: d.capabilities,
    }));
  }

  return { register, update, remove, get, list, byType, trusted, connected, link, unlink, topology, ready: () => loadPromise || Promise.resolve() };
}

module.exports = { createDeviceMesh };
