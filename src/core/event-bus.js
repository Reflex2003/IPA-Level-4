function createEventBus({ limit = 200, now = () => new Date() } = {}) {
  const events = [];
  return {
    publish(type, message, details = {}) {
      const event = { id: `${now().getTime()}-${Math.random().toString(36).slice(2, 8)}`, at: now().toISOString(), type, message, details };
      events.unshift(event);
      events.splice(limit);
      return event;
    },
    list() { return events.map((event) => structuredClone(event)); },
  };
}

module.exports = { createEventBus };
