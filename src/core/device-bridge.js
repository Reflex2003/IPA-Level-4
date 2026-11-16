'use strict';

function createDeviceBridge() {
  const devices = new Map();

  function register({ id, name, type, platform, connectionType, capabilities = [], resources = {} }) {
    const device = { id, name: name || id, type: type || 'generic', platform: platform || 'unknown', connectionType: connectionType || 'unknown', capabilities: [...capabilities], resources, identity: id, connectionState: 'offline', trust: 'unverified', lastSeen: null, permissions: {}, linked: false };
    devices.set(id, device);
    return device;
  }

  function update(id, patch) {
    const d = devices.get(id);
    if (!d) return null;
    Object.assign(d, patch);
    d.lastSeen = new Date().toISOString();
    return d;
  }

  function setConnectionState(id, state) {
    const d = devices.get(id);
    if (d) { d.connectionState = state; d.lastSeen = new Date().toISOString(); }
    return d;
  }

  function setTrust(id, trust) {
    const d = devices.get(id);
    if (d) d.trust = trust;
    return d;
  }

  function setPermissions(id, permissions) {
    const d = devices.get(id);
    if (d) d.permissions = { ...permissions };
    return d;
  }

  function remove(id) { return devices.delete(id); }
  function get(id) { return devices.get(id) || null; }
  function list() { return [...devices.values()]; }
  function connected() { return list().filter((d) => d.connectionState === 'connected' || d.connectionState === 'active'); }
  function trusted() { return list().filter((d) => d.trust === 'trusted' || d.trust === 'trusted-local'); }

  function topology() {
    return list().map((d) => ({ id: d.id, name: d.name, type: d.type, platform: d.platform, connectionType: d.connectionType, connectionState: d.connectionState, trust: d.trust, linked: d.linked, capabilities: d.capabilities }));
  }

  return { register, update, setConnectionState, setTrust, setPermissions, remove, get, list, connected, trusted, topology };
}

module.exports = { createDeviceBridge };
