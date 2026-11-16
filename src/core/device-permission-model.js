'use strict';

const LEVELS = Object.freeze({
  'view-only': { rank: 1, capabilities: ['status.read', 'device.info.read', 'device.capabilities.read'] },
  interactive: { rank: 2, capabilities: ['status.read', 'device.info.read', 'device.capabilities.read', 'vision.status.read'] },
  apps: { rank: 3, capabilities: ['status.read', 'device.info.read', 'device.capabilities.read', 'vision.status.read', 'game.status.read'] },
  files: { rank: 4, capabilities: ['status.read', 'device.info.read', 'device.capabilities.read', 'system.inspect', 'media.read'] },
  'device-management': { rank: 5, capabilities: ['status.read', 'device.info.read', 'device.capabilities.read', 'system.inspect', 'media.read', 'device.mesh.read', 'device.mesh.write'] },
  'maximum-authorized': { rank: 6, capabilities: ['status.read', 'device.info.read', 'device.capabilities.read', 'system.inspect', 'media.read', 'device.mesh.read', 'device.mesh.write', 'entertainment.read', 'news.read', 'knowledge.graph.read', 'knowledge.graph.write'] },
});

function createDevicePermissionModel() {
  const deviceLevels = new Map(); // deviceId -> { level, revoked, updatedAt }
  const events = [];

  function setLevel(deviceId, level) {
    if (!LEVELS[level]) return null;
    const record = { deviceId, level, revoked: false, updatedAt: new Date().toISOString() };
    deviceLevels.set(deviceId, record);
    events.push({ type: 'permission.level.set', deviceId, level, at: record.updatedAt });
    return record;
  }

  function getLevel(deviceId) {
    return deviceLevels.get(deviceId) || { deviceId, level: 'view-only', revoked: false, updatedAt: null };
  }

  function revoke(deviceId, reason = 'revoked by user') {
    const record = getLevel(deviceId);
    record.revoked = true;
    record.reason = reason;
    record.updatedAt = new Date().toISOString();
    deviceLevels.set(deviceId, record);
    events.push({ type: 'permission.revoked', deviceId, reason, at: record.updatedAt });
    return record;
  }

  function restore(deviceId) {
    const record = getLevel(deviceId);
    record.revoked = false;
    record.reason = null;
    record.updatedAt = new Date().toISOString();
    deviceLevels.set(deviceId, record);
    events.push({ type: 'permission.restored', deviceId, at: record.updatedAt });
    return record;
  }

  function allows(deviceId, capability) {
    const record = getLevel(deviceId);
    if (record.revoked) return false;
    const level = LEVELS[record.level];
    return Boolean(level && level.capabilities.includes(capability));
  }

  function list() { return [...deviceLevels.values()]; }
  function audit() { return [...events]; }

  return { setLevel, getLevel, revoke, restore, allows, list, audit, LEVELS };
}

module.exports = { createDevicePermissionModel, LEVELS };
