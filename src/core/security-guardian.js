'use strict';

function createSecurityGuardian() {
  const events = [];
  const blockedDevices = new Set();

  function record(event) {
    const entry = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...event, at: new Date().toISOString() };
    events.push(entry);
    if (events.length > 200) events.shift();
    return entry;
  }

  function authFailure(detail) { return record({ type: 'auth.failure', severity: 'warning', detail }); }
  function unknownDevice(deviceId, detail) { return record({ type: 'device.unknown', severity: 'warning', deviceId, detail }); }
  function revokedAccess(deviceId, detail) { return record({ type: 'access.revoked', severity: 'critical', deviceId, detail }); }
  function suspiciousConnection(detail) { return record({ type: 'connection.suspicious', severity: 'warning', detail }); }

  function blockDevice(deviceId) { blockedDevices.add(deviceId); return record({ type: 'device.blocked', severity: 'critical', deviceId }); }
  function unblockDevice(deviceId) { blockedDevices.delete(deviceId); return record({ type: 'device.unblocked', severity: 'info', deviceId }); }
  function isBlocked(deviceId) { return blockedDevices.has(deviceId); }

  function list({ severity, limit } = {}) {
    let result = [...events].reverse();
    if (severity) result = result.filter((e) => e.severity === severity);
    if (limit) result = result.slice(0, Number(limit));
    return result;
  }

  function summary() {
    const counts = { info: 0, warning: 0, critical: 0 };
    events.forEach((e) => { if (counts[e.severity] !== undefined) counts[e.severity] += 1; });
    return { total: events.length, counts, blockedDevices: [...blockedDevices] };
  }

  return { record, authFailure, unknownDevice, revokedAccess, suspiciousConnection, blockDevice, unblockDevice, isBlocked, list, summary };
}

module.exports = { createSecurityGuardian };
