'use strict';

function createFastestBluetooth() {
  let enabled = false;
  const devices = new Map();

  function setEnabled(value) { enabled = Boolean(value); }
  function isEnabled() { return enabled; }

  function register({ id, name, paired = false, trusted = false, autoReconnect = false }) {
    devices.set(id, { id, name: name || id, paired, trusted, autoReconnect, priority: 0, lastSeen: null });
    recomputePriorities();
    return devices.get(id);
  }

  function recomputePriorities() {
    for (const d of devices.values()) {
      let p = 0;
      if (d.trusted) p += 40;
      if (d.paired) p += 30;
      if (d.autoReconnect) p += 20;
      d.priority = p;
    }
  }

  function prioritizedList() {
    return [...devices.values()].sort((a, b) => b.priority - a.priority);
  }

  function update(id, patch) {
    const d = devices.get(id);
    if (!d) return null;
    Object.assign(d, patch);
    recomputePriorities();
    return d;
  }

  function remove(id) { const r = devices.delete(id); recomputePriorities(); return r; }

  return { setEnabled, isEnabled, register, update, remove, prioritizedList };
}

module.exports = { createFastestBluetooth };
