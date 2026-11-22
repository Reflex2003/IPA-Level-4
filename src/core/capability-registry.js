'use strict';

function createCapabilityRegistry() {
  const capabilities = new Map();

  function register({ id, name, category, description = '', aliases = [], actions = [], enabled = true }) {
    const cap = { id, name, category, description, aliases: [...aliases], actions: [...actions], enabled };
    capabilities.set(id, cap);
    return cap;
  }

  function unregister(id) { return capabilities.delete(id); }
  function get(id) { return capabilities.get(id) || null; }
  function list({ category } = {}) {
    const all = [...capabilities.values()];
    return category ? all.filter((c) => c.category === category) : all;
  }

  function search(query) {
    const q = String(query || '').toLowerCase().trim();
    if (!q) return [];
    const results = [];
    for (const cap of capabilities.values()) {
      const fields = [cap.id, cap.name, cap.category, cap.description, ...cap.aliases, ...cap.actions];
      const haystack = fields.join(' ').toLowerCase();
      let score = null;
      // Prefix match (strongest)
      if (cap.name.toLowerCase().startsWith(q) || cap.id.toLowerCase().startsWith(q)) score = 0;
      // Word-boundary prefix
      else if (fields.some((f) => String(f).toLowerCase().split(/\s+/).some((w) => w.startsWith(q)))) score = 1;
      // Substring
      else if (haystack.includes(q)) score = 2 + haystack.indexOf(q);
      // Fuzzy: all chars in order
      else {
        let i = 0;
        for (const ch of haystack) { if (i < q.length && ch === q[i]) i++; }
        if (i === q.length) score = 10 + (haystack.length - q.length);
      }
      if (score !== null) results.push({ ...cap, score });
    }
    return results.sort((a, b) => a.score - b.score).slice(0, 25);
  }

  // Register built-in capabilities
  const builtins = [
    { id: 'bluetooth', name: 'Bluetooth', category: 'hardware', description: 'Bluetooth state and paired devices (read-only on this Windows adapter)', aliases: ['bl', 'bt', 'wireless'], actions: ['inspect', 'list'] },
    { id: 'fastest-bluetooth', name: 'Fastest Bluetooth', category: 'connectivity', description: 'Bluetooth device prioritization settings', aliases: ['fast bt'], actions: ['prioritize'] },
    { id: 'media', name: 'Media', category: 'entertainment', description: 'Available media search and playback integrations', aliases: ['me', 'music', 'movie', 'video'], actions: ['search'] },
    { id: 'apple-music', name: 'Apple Music', category: 'media', description: 'Apple Music service', aliases: ['apple', 'music'], actions: ['search'] },
    { id: 'moviebox', name: 'MovieBox', category: 'media', description: 'MovieBox service', aliases: ['movies'], actions: ['search'] },
    { id: 'devices', name: 'Devices', category: 'system', description: 'Device bridge and mesh', aliases: ['phone', 'laptop', 'adb'], actions: ['scan', 'connect'] },
    { id: 'permissions', name: 'Permissions', category: 'security', description: 'Capability permission levels', aliases: ['se', 'access', 'security'], actions: ['view', 'set'] },
    { id: 'processes', name: 'Processes', category: 'system', description: 'Process control', aliases: ['task', 'cpu'], actions: ['list', 'stop'] },
    { id: 'models', name: 'Models', category: 'intelligence', description: 'Ollama and API model configurations', aliases: ['qw', 'qwen', 'ollama', 'openai', 'gemini', 'llm', 'ai'], actions: ['list', 'register', 'select'] },
    { id: 'memory', name: 'Memory', category: 'intelligence', description: 'Personal memory', aliases: ['remember', 'recall'], actions: ['list', 'add', 'search'] },
    { id: 'knowledge-graph', name: 'Knowledge Graph', category: 'intelligence', description: 'Relationship graph', aliases: ['graph', 'links'], actions: ['list', 'add'] },
    { id: 'automation', name: 'Automation', category: 'system', description: 'Reminders and triggers', aliases: ['reminder', 'schedule'], actions: ['list', 'create'] },
    { id: 'monitoring', name: 'Monitoring', category: 'system', description: 'Resource monitoring', aliases: ['cpu', 'ram', 'battery'], actions: ['view'] },
    { id: 'security-guardian', name: 'Security Guardian', category: 'security', description: 'Security events', aliases: ['audit', 'guard'], actions: ['view'] },
  ];
  builtins.forEach((c) => register(c));

  return { register, unregister, get, list, search };
}

module.exports = { createCapabilityRegistry };
