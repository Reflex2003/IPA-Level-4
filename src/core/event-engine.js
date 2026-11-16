'use strict';

function createEventEngine() {
  const rules = [];
  const events = [];
  const handlers = [];

  function addRule({ name, condition, action, enabled = true }) {
    const rule = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, condition, action, enabled };
    rules.push(rule);
    return rule;
  }

  function removeRule(id) { return rules.splice(rules.findIndex((r) => r.id === id), 1).length > 0; }

  function onEvent(handler) { handlers.push(handler); }

  function emit(event) {
    events.push({ ...event, at: new Date().toISOString() });
    if (events.length > 500) events.shift();
    handlers.forEach((h) => { try { h(event); } catch { /* ignore */ } });
    // Evaluate rules
    for (const rule of rules) {
      if (!rule.enabled) continue;
      try {
        if (rule.condition(event)) {
          rule.action(event);
        }
      } catch { /* ignore */ }
    }
  }

  function listEvents({ limit } = {}) {
    const result = [...events].reverse();
    return limit ? result.slice(0, Number(limit)) : result;
  }

  function listRules() { return [...rules]; }

  return { addRule, removeRule, onEvent, emit, listEvents, listRules };
}

module.exports = { createEventEngine };
