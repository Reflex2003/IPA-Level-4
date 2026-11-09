const crypto = require('node:crypto');

function createConversationContext({ maxConversations = 30, maxTurns = 12 } = {}) {
  const contexts = new Map();
  function get(id) {
    const key = typeof id === 'string' && /^[a-z0-9-]{20,80}$/i.test(id) ? id : crypto.randomUUID();
    if (!contexts.has(key)) contexts.set(key, []);
    return { id: key, turns: contexts.get(key) };
  }
  function add(id, role, text) {
    const context = get(id);
    context.turns.push({ role, text, at: new Date().toISOString() });
    context.turns.splice(0, Math.max(0, context.turns.length - maxTurns));
    while (contexts.size > maxConversations) contexts.delete(contexts.keys().next().value);
    return context;
  }
  function clear(id) { return contexts.delete(id); }
  return { get, add, clear };
}

module.exports = { createConversationContext };
