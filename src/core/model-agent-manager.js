'use strict';

function createModelAgentManager() {
  const models = new Map();
  const agents = new Map();

  function registerModel({ id, name, provider = 'local', runtime = 'unknown', mode = 'offline', device = 'laptop', endpoint = null, capabilities = [], contextSize = 4096, priority = 50, status = 'available' }) {
    const model = { id, name, provider, runtime, mode, device, endpoint, capabilities: [...capabilities], contextSize, priority, status, registeredAt: new Date().toISOString() };
    models.set(id, model);
    return model;
  }

  function unregisterModel(id) { return models.delete(id); }
  function getModel(id) { return models.get(id) || null; }
  function listModels({ mode, device, status } = {}) {
    let result = [...models.values()];
    if (mode) result = result.filter((m) => m.mode === mode);
    if (device) result = result.filter((m) => m.device === device);
    if (status) result = result.filter((m) => m.status === status);
    return result;
  }

  function registerAgent({ id, name, role, modelId, tools = [], permissions = [], instructions = '' }) {
    const agent = { id, name, role, modelId, tools: [...tools], permissions: [...permissions], instructions, status: 'idle', createdAt: new Date().toISOString() };
    agents.set(id, agent);
    return agent;
  }

  function unregisterAgent(id) { return agents.delete(id); }
  function getAgent(id) { return agents.get(id) || null; }
  function listAgents() { return [...agents.values()]; }

  function selectModel({ taskType, requiresOnline = false, preferLowPower = false, minContext = 0 } = {}) {
    const candidates = [...models.values()].filter((m) => m.status === 'available' && m.contextSize >= minContext && (!requiresOnline || m.mode === 'online'));
    if (candidates.length === 0) return null;
    // Score: priority desc, then low power preference
    candidates.sort((a, b) => {
      if (preferLowPower) {
        const aPower = a.device === 'phone' ? 0 : 1;
        const bPower = b.device === 'phone' ? 0 : 1;
        if (aPower !== bPower) return aPower - bPower;
      }
      return b.priority - a.priority;
    });
    return candidates[0];
  }

  function selectAgent(taskType) {
    const agentsList = [...agents.values()].filter((a) => a.status !== 'disabled');
    // Simple: match role to task type
    const match = agentsList.find((a) => a.role === taskType);
    return match || agentsList.find((a) => a.role === 'general') || null;
  }

  // Register default general agent
  registerAgent({ id: 'general', name: 'General Assistant Agent', role: 'general', modelId: null, tools: ['chat', 'memory'], permissions: ['basic'] });

  return { registerModel, unregisterModel, getModel, listModels, registerAgent, unregisterAgent, getAgent, listAgents, selectModel, selectAgent };
}

module.exports = { createModelAgentManager };
