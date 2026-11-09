const BUILTIN = [
  { id: 'local-scope', title: 'Local capabilities', text: 'IPA currently runs on the local machine. Device checks are read-only and user-triggered. No cloud model or external web agent is enabled by default.', source: 'Project configuration', trust: 'verified-local', updatedAt: '2026-11-09' },
  { id: 'hardware-status', title: 'Hardware verification', text: 'Hardware support shown in the dashboard is not proof of a current physical connection. Phone checks require a user request and an available ADB connection.', source: 'Project verification policy', trust: 'verified-local', updatedAt: '2026-11-09' },
];

function createKnowledgeBase({ entries = BUILTIN } = {}) {
  return {
    list(query = '') { return entries.filter((item) => !query || `${item.title} ${item.text} ${item.source}`.toLowerCase().includes(query.toLowerCase())).map((item) => ({ ...item })); },
    answer(query) {
      const matches = this.list(query).slice(0, 3);
      return { confidence: matches.length ? 'likely' : 'unknown', answer: matches[0]?.text || 'I do not have a verified local source for that yet.', sources: matches.map(({ id, title, source, trust }) => ({ id, title, source, trust })) };
    },
  };
}

module.exports = { createKnowledgeBase, BUILTIN };
