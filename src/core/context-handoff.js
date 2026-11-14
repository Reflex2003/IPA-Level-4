'use strict';
const { readJson, replaceJson } = require('./json-store');

function createContextHandoff({ filePath, now = () => new Date() } = {}) {
  const bundles = new Map();
  let loadPromise = null;

  async function load() {
    if (!filePath) return;
    const data = await readJson(filePath, { bundles: [] });
    bundles.clear();
    for (const bundle of data.bundles || []) bundles.set(bundle.id, bundle);
  }
  if (filePath) loadPromise = load().catch(() => {});

  function persist() {
    if (!filePath) return;
    replaceJson(filePath, { bundles: [...bundles.values()] }).catch(() => {});
  }

  function create({ fromDevice, toDevice, conversationId, taskId, missionId, mediaUrl, notes }) {
    const id = `${now().getTime()}-${Math.random().toString(36).slice(2, 8)}`;
    const bundle = { id, fromDevice: fromDevice || 'unknown', toDevice: toDevice || 'unknown', conversationId: conversationId || null, taskId: taskId || null, missionId: missionId || null, mediaUrl: mediaUrl || null, notes: notes || '', createdAt: now().toISOString(), consumed: false };
    bundles.set(id, bundle);
    persist();
    return bundle;
  }

  function get(id) { return bundles.get(id) || null; }
  function list({ toDevice } = {}) {
    const all = [...bundles.values()];
    return toDevice ? all.filter((b) => b.toDevice === toDevice) : all;
  }
  function consume(id) {
    const b = bundles.get(id);
    if (b) { b.consumed = true; persist(); }
    return b;
  }

  return { create, get, list, consume, ready: () => loadPromise || Promise.resolve() };
}

module.exports = { createContextHandoff };
