'use strict';

const LEVELS = Object.freeze({
  BLOCKED: 0,
  ASK: 1,
  SESSION: 2,
  ALLOWED: 3,
  ELEVATED: 4,
});

function createPermissionEngine() {
  const capabilities = new Map(); // capabilityId -> { level, scope, deviceId?, grantedAt, expiresAt }
  const events = [];

  function set(capabilityId, level, { scope = 'session', deviceId = null, ttlMs = null } = {}) {
    if (!Object.values(LEVELS).includes(level)) return null;
    const record = { capabilityId, level, scope, deviceId, grantedAt: new Date().toISOString(), expiresAt: ttlMs ? new Date(Date.now() + ttlMs).toISOString() : null };
    capabilities.set(capabilityId + (deviceId ? `:${deviceId}` : ''), record);
    events.push({ type: 'permission.set', capabilityId, level, scope, deviceId, at: record.grantedAt });
    return record;
  }

  function get(capabilityId, deviceId = null) {
    const key = capabilityId + (deviceId ? `:${deviceId}` : '');
    const record = capabilities.get(key) || capabilities.get(capabilityId);
    if (!record) return { capabilityId, level: LEVELS.BLOCKED, scope: 'none', deviceId, grantedAt: null, expiresAt: null };
    if (record.expiresAt && Date.parse(record.expiresAt) < Date.now()) {
      capabilities.delete(key);
      return { capabilityId, level: LEVELS.BLOCKED, scope: 'expired', deviceId, grantedAt: null, expiresAt: null };
    }
    return record;
  }

  function allows(capabilityId, deviceId = null, requiredLevel = LEVELS.ALLOWED) {
    const record = get(capabilityId, deviceId);
    return record.level >= requiredLevel;
  }

  function revoke(capabilityId, deviceId = null) {
    const key = capabilityId + (deviceId ? `:${deviceId}` : '');
    capabilities.delete(key);
    events.push({ type: 'permission.revoked', capabilityId, deviceId, at: new Date().toISOString() });
    return true;
  }

  function revokeAll() {
    capabilities.clear();
    events.push({ type: 'permission.revoked.all', at: new Date().toISOString() });
  }

  function list() { return [...capabilities.values()]; }
  function audit() { return [...events]; }

  return { set, get, allows, revoke, revokeAll, list, audit, LEVELS };
}

module.exports = { createPermissionEngine, LEVELS };
