'use strict';
const crypto = require('node:crypto');

function createAuditLedger() {
  const entries = [];
  let previousHash = 'GENESIS';

  function hashEntry(entry) {
    const payload = JSON.stringify({ ...entry, previousHash });
    return crypto.createHash('sha256').update(payload).digest('hex');
  }

  function record({ user, action, device, target, authorization, result, metadata }) {
    const entry = {
      id: crypto.randomUUID(),
      user: user || 'unknown',
      action: action || 'unknown',
      device: device || 'unknown',
      target: target || null,
      authorization: authorization || 'none',
      result: result || 'pending',
      metadata: metadata || {},
      timestamp: new Date().toISOString(),
      previousHash,
    };
    const hash = hashEntry(entry);
    entry.hash = hash;
    previousHash = hash;
    entries.push(entry);
    if (entries.length > 1000) entries.shift();
    return entry;
  }

  function verify() {
    let prev = 'GENESIS';
    for (const entry of entries) {
      const { hash, ...rest } = entry;
      const recomputed = crypto.createHash('sha256').update(JSON.stringify({ ...rest, previousHash: prev })).digest('hex');
      if (recomputed !== hash) return { ok: false, brokenAt: entry.id };
      prev = hash;
    }
    return { ok: true, count: entries.length };
  }

  function list({ limit, action, device } = {}) {
    let result = [...entries].reverse();
    if (action) result = result.filter((e) => e.action === action);
    if (device) result = result.filter((e) => e.device === device);
    if (limit) result = result.slice(0, Number(limit));
    return result;
  }

  function exportChain() { return { entries: [...entries], head: previousHash }; }

  return { record, verify, list, exportChain };
}

module.exports = { createAuditLedger };
