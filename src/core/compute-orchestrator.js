'use strict';

function createComputeOrchestrator() {
  const nodes = new Map();

  function registerNode({ id, name, platform, resources = {}, capabilities = [] }) {
    nodes.set(id, { id, name: name || id, platform: platform || 'unknown', resources, capabilities: [...capabilities], status: 'available', lastUsed: null });
    return nodes.get(id);
  }

  function updateNode(id, patch) {
    const n = nodes.get(id);
    if (!n) return null;
    Object.assign(n, patch);
    return n;
  }

  function selectNode({ requires = [], minRamMb = 0, preferLowPower = false } = {}) {
    const candidates = [...nodes.values()].filter((n) => n.status === 'available' && (n.resources.ramMb || 0) >= minRamMb && requires.every((c) => n.capabilities.includes(c)));
    if (candidates.length === 0) return null;
    // Score: prefer low power for small tasks, prefer high RAM for heavy
    candidates.sort((a, b) => {
      if (preferLowPower) return (a.resources.powerWatts || 999) - (b.resources.powerWatts || 999);
      return (b.resources.ramMb || 0) - (a.resources.ramMb || 0);
    });
    const chosen = candidates[0];
    chosen.lastUsed = new Date().toISOString();
    return chosen;
  }

  function listNodes() { return [...nodes.values()]; }
  function removeNode(id) { return nodes.delete(id); }

  return { registerNode, updateNode, selectNode, listNodes, removeNode };
}

module.exports = { createComputeOrchestrator };
