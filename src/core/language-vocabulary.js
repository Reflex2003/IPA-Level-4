'use strict';
const fs = require('node:fs');
const path = require('node:path');

function createLanguageVocabulary({ filePath, now = () => new Date() } = {}) {
  const entries = new Map();
  let loadPromise = null;

  function persist() {
    if (!filePath) return;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify({ entries: [...entries.values()] }, null, 2));
    } catch { /* best effort */ }
  }

  function load() {
    if (!filePath) return Promise.resolve();
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(raw);
      entries.clear();
      for (const entry of (data && data.entries) || []) entries.set(entry.id, entry);
    } catch { /* no file */ }
    return Promise.resolve();
  }
  if (filePath) loadPromise = load();

  function add({ phrase, meaning, example = '', source = 'user', confidence = 0.7, status = 'candidate' }) {
    const ts = now().toISOString();
    const id = `${now().getTime()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry = { id, phrase: String(phrase || '').trim(), meaning: String(meaning || '').trim(), example: String(example || ''), source, confidence: Math.min(1, Math.max(0, Number(confidence) || 0.7)), status, createdAt: ts, updatedAt: ts };
    entries.set(id, entry);
    persist();
    return entry;
  }

  function update(id, patch) {
    const e = entries.get(id);
    if (!e) return null;
    const updated = { ...e, ...patch, id, updatedAt: now().toISOString() };
    entries.set(id, updated);
    persist();
    return updated;
  }

  function remove(id) { const ok = entries.delete(id); if (ok) persist(); return ok; }
  function list({ status, query } = {}) {
    let result = [...entries.values()];
    if (status) result = result.filter((e) => e.status === status);
    if (query) {
      const q = String(query).toLowerCase();
      result = result.filter((e) => e.phrase.toLowerCase().includes(q) || e.meaning.toLowerCase().includes(q));
    }
    return result;
  }

  function approve(id) { return update(id, { status: 'active', confidence: 1 }); }
  function retire(id) { return update(id, { status: 'retired' }); }

  return { add, update, remove, list, approve, retire, ready: () => loadPromise || Promise.resolve() };
}

module.exports = { createLanguageVocabulary };