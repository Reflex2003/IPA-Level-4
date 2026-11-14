'use strict';
const { randomUUID, randomBytes } = require('node:crypto');
const { readJson, replaceJson } = require('./json-store');

function generateCode(prefix = 'IPA') {
  const part = () => randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${part()}-${part()}`;
}

function createPairingService({ filePath, now = () => new Date() } = {}) {
  const records = new Map();
  let loadPromise = null;

  async function load() {
    if (!filePath) return;
    const data = await readJson(filePath, { records: [] });
    records.clear();
    for (const record of data.records || []) records.set(record.id, record);
  }
  if (filePath) {
    loadPromise = load().catch(() => {});
  }

  function persist() {
    if (!filePath) return;
    const snapshot = { records: [...records.values()] };
    replaceJson(filePath, snapshot).catch(() => {});
  }

  function create({ deviceName, deviceType, connectionType, endpoint, permissions = [] }) {
    const id = randomUUID();
    const prefix = deviceType === 'spark' ? 'SP' : deviceType === 'a03' ? 'A03' : 'DEV';
    const code = generateCode(prefix);
    const createdAt = now().toISOString();
    const record = {
      id,
      deviceName: String(deviceName || 'Unnamed device'),
      deviceType: String(deviceType || 'generic'),
      connectionType: String(connectionType || 'unknown'),
      endpoint: endpoint || null,
      permissions: Array.isArray(permissions) ? [...permissions] : [],
      code,
      token: randomBytes(24).toString('base64url'),
      status: 'active',
      createdAt,
      expiresAt: new Date(Date.parse(createdAt) + 10 * 60 * 1000).toISOString(),
      lastUsed: null,
      revokedAt: null,
    };
    records.set(id, record);
    persist();
    return record;
  }

  function get(id) { return records.get(id) || null; }
  function getByCode(code) { return [...records.values()].find((r) => r.code === code) || null; }
  function list() { return [...records.values()]; }
  function revoke(id) {
    const r = records.get(id);
    if (!r) return null;
    r.status = 'revoked';
    r.revokedAt = now().toISOString();
    persist();
    return r;
  }
  function remove(id) {
    const removed = records.delete(id);
    if (removed) persist();
    return removed;
  }
  function regenerate(id) {
    const r = records.get(id);
    if (!r) return null;
    const prefix = r.deviceType === 'spark' ? 'SP' : r.deviceType === 'a03' ? 'A03' : 'DEV';
    r.code = generateCode(prefix);
    r.token = randomBytes(24).toString('base64url');
    r.status = 'active';
    r.revokedAt = null;
    const ts = now().toISOString();
    r.expiresAt = new Date(Date.parse(ts) + 10 * 60 * 1000).toISOString();
    r.lastUsed = null;
    persist();
    return r;
  }
  function markUsed(id) {
    const r = records.get(id);
    if (r) { r.lastUsed = now().toISOString(); persist(); }
    return r;
  }
  function isExpired(record) {
    return !record || record.status !== 'active' || Date.parse(record.expiresAt) < Date.now();
  }

  return { create, get, getByCode, list, revoke, remove, regenerate, markUsed, isExpired, ready: () => loadPromise || Promise.resolve() };
}

module.exports = { createPairingService, generateCode };
