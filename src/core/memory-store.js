const crypto = require('node:crypto');
const path = require('node:path');
const { readJson, mutateJson, replaceJson } = require('./json-store');

const CATEGORIES = ['profile', 'preference', 'relationship', 'project', 'device', 'routine', 'fact', 'context', 'task', 'configuration'];
const SENSITIVE_CATEGORIES = new Set(['relationship']);

function keyFromSecret(secret) {
  return crypto.scryptSync(secret, 'ipa-level-4-memory-v1', 32);
}

function createMemoryStore({ filePath = path.join(process.cwd(), 'var', 'state', 'memory.json'), secret = process.env.IPA_MEMORY_PASSPHRASE, now = () => new Date() } = {}) {
  const encryptionKey = secret ? keyFromSecret(secret) : null;
  async function load() { return readJson(filePath, { version: 1, entries: [] }); }
  function reveal(entry) {
    if (!entry.protected) return { ...entry };
    if (!encryptionKey) return { ...entry, value: '[Protected memory: configure IPA_MEMORY_PASSPHRASE to unlock]' };
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, Buffer.from(entry.protected.iv, 'base64'));
      decipher.setAuthTag(Buffer.from(entry.protected.tag, 'base64'));
      const value = Buffer.concat([decipher.update(Buffer.from(entry.protected.data, 'base64')), decipher.final()]).toString('utf8');
      return { id: entry.id, category: entry.category, key: entry.key, value, createdAt: entry.createdAt, updatedAt: entry.updatedAt, sensitive: true };
    } catch { return { id: entry.id, category: entry.category, key: entry.key, value: '[Protected memory could not be unlocked]', createdAt: entry.createdAt, updatedAt: entry.updatedAt, sensitive: true }; }
  }
  function protect(value) {
    if (!encryptionKey) throw Object.assign(new Error('Sensitive memory is locked. Set IPA_MEMORY_PASSPHRASE in your local environment first.'), { statusCode: 423 });
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);
    const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
  }
  async function create({ category, key, value, sensitive = false }) {
    if (!CATEGORIES.includes(category)) throw Object.assign(new Error('Choose a supported memory category.'), { statusCode: 400 });
    if (typeof key !== 'string' || !key.trim() || typeof value !== 'string' || !value.trim() || key.length > 120 || value.length > 4000) throw Object.assign(new Error('Memory key and value are required (maximum 120 and 4000 characters).'), { statusCode: 400 });
    return mutateJson(filePath, { version: 1, entries: [] }, (state) => {
      const id = crypto.randomUUID();
      const at = now().toISOString();
      const protectEntry = SENSITIVE_CATEGORIES.has(category) || sensitive === true || sensitive === 'true';
      const entry = { id, category, key: key.trim(), createdAt: at, updatedAt: at };
      if (protectEntry) entry.protected = protect(value.trim());
      else entry.value = value.trim();
      state.entries.unshift(entry);
      return reveal(entry);
    });
  }
  async function list({ query = '', category } = {}) {
    const state = await load();
    return state.entries.map(reveal).filter((entry) => (!category || entry.category === category) && (!query || `${entry.key} ${entry.value}`.toLowerCase().includes(query.toLowerCase())));
  }
  async function remove(id) {
    return mutateJson(filePath, { version: 1, entries: [] }, (state) => {
      const before = state.entries.length;
      state.entries = state.entries.filter((entry) => entry.id !== id);
      return state.entries.length !== before;
    });
  }
  async function update(id, { key, value }) {
    return mutateJson(filePath, { version: 1, entries: [] }, (state) => {
      const entry = state.entries.find((item) => item.id === id);
      if (!entry) return null;
      if (key !== undefined) {
        if (typeof key !== 'string' || !key.trim() || key.length > 120) throw Object.assign(new Error('Memory key is invalid.'), { statusCode: 400 });
        entry.key = key.trim();
      }
      if (value !== undefined) {
        if (typeof value !== 'string' || !value.trim() || value.length > 4000) throw Object.assign(new Error('Memory value is invalid.'), { statusCode: 400 });
        if (entry.protected) entry.protected = protect(value.trim()); else entry.value = value.trim();
      }
      entry.updatedAt = now().toISOString();
      return reveal(entry);
    });
  }
  async function exportData() { return { version: 1, entries: (await load()).entries }; }
  async function importData(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.entries) || data.entries.length > 1000) throw Object.assign(new Error('Memory import format is invalid.'), { statusCode: 400 });
    for (const entry of data.entries) {
      if (!entry || typeof entry.id !== 'string' || !CATEGORIES.includes(entry.category) || typeof entry.key !== 'string' || (entry.protected ? typeof entry.protected.data !== 'string' : typeof entry.value !== 'string')) throw Object.assign(new Error('Memory import contains an invalid entry.'), { statusCode: 400 });
    }
    await replaceJson(filePath, data);
    return data.entries.length;
  }
  return { create, list, remove, update, exportData, importData, isEncryptionConfigured: () => Boolean(encryptionKey), categories: CATEGORIES };
}

module.exports = { createMemoryStore, CATEGORIES, SENSITIVE_CATEGORIES };
