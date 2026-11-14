'use strict';
const { readJson, replaceJson } = require('./json-store');

function createDeviceMesh({ filePath, now = () => new Date() } = {}) {
  const devices = new Map();
  let loadPromise = null;

  async function load() {
    if (!filePath) return;
    const data = await readJson(filePath, { devices: [] });
    devices.clear();
    for (const device of data.devices || []) devices.set(device.id, device);
  }
  if (filePath) loadPromise = load().catch(() => {});

  function persist() {
    if (!filePath) return;
    replaceJson(filePath, { devices: [...devices.values()] }).catch(() => {});
  }

  function register({ id, name, type, platform, connectionType, endpoint, capabilities = [], resources = {}, trust, status, permissions = [], linked } = {}) {
    if (!id) return null;
    const existing = devices.get(id);
    const device = {
      id,
      name: String(name || existing?.name || id),
      type: String(type || existing?.type || 'generic'),
      platform: String(platform || existing?.platform || 'unknown'),
      connectionType: String(connectionType || existing?.connectionType || 'unknown'),
      endpoint: endpoint === undefined ? (existing?.endpoint ?? null) : endpoint,
      capabilities: Array.isArray(capabilities) ? [...capabilities] : (existing?.capabilities || []),
      resources: resources && typeof resources === 'object' ? { ...(existing?.resources || {}), ...resources } : (existing?.resources || {}),
      trust: trust || existing?.trust || 'unverified',
      status: status || existing?.status || 'offline',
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
