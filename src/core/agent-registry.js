'use strict';
const { readJson, replaceJson } = require('./json-store');

function createAgentRegistry({ filePath, now = () => new Date() } = {}) {
  const agents = new Map();
  const tasks = [];
  let loadPromise = null;

  function persist() {
    if (!filePath) return;
    replaceJson(filePath, { agents: [...agents.values()], tasks: [...tasks] }).catch(() => {});
  }

  function register({ id, name, role, modelId, capabilities = [], tools = [], permissions = [], enabled = true }, { persist: doPersist = true } = {}) {
    const existing = agents.get(id);
    const agent = {
      id,
      name: name || existing?.name || id,
      role: role || existing?.role || 'agent',
      modelId: modelId === undefined ? (existing?.modelId || null) : (typeof modelId === 'string' && modelId ? modelId : null),
      capabilities: Array.isArray(capabilities) ? [...capabilities] : (existing?.capabilities || []),
      tools: Array.isArray(tools) ? [...new Set(tools.filter((tool) => typeof tool === 'string'))] : (existing?.tools || []),
      permissions: Array.isArray(permissions) ? [...new Set(permissions.filter((permission) => typeof permission === 'string'))] : (existing?.permissions || []),
      enabled: typeof enabled === 'boolean' ? enabled : (existing?.enabled !== false),
      status: existing?.status || 'idle',
      createdAt: existing?.createdAt || now().toISOString(),
    };
    agents.set(id, agent);
    if (doPersist) persist();
    return agent;
  }

  function unregister(id) { const ok = agents.delete(id); if (ok) persist(); return ok; }
  function get(id) { return agents.get(id) || null; }
  function list() { return [...agents.values()]; }
  function setEnabled(id, enabled) { const a = agents.get(id); if (!a) return null; a.enabled = enabled; persist(); return a; }
  function setStatus(id, status) { const a = agents.get(id); if (!a) return null; a.status = status; persist(); return a; }

  function delegate({ agentId, task, payload }) {
    const agent = agents.get(agentId);
    if (!agent || !agent.enabled) return null;
    const record = { id: `${now().getTime()}-${Math.random().toString(36).slice(2, 8)}`, agentId, task, payload, status: 'queued', createdAt: now().toISOString() };
    tasks.push(record);
    agent.status = 'working';
    persist();
    return record;
  }

  function completeTask(taskId, result) {
    const taskRecord = tasks.find((t) => t.id === taskId);
    if (!taskRecord) return null;
    taskRecord.status = 'completed';
    taskRecord.result = result;
    taskRecord.completedAt = now().toISOString();
    const agent = agents.get(taskRecord.agentId);
    if (agent) agent.status = 'idle';
    persist();
    return taskRecord;
  }

  function listTasks({ agentId } = {}) {
    return agentId ? tasks.filter((t) => t.agentId === agentId) : [...tasks];
  }

  function ensureBuiltIns() {
    register({ id: 'core', name: 'Core Agent', role: 'coordination', capabilities: ['routing', 'memory', 'tasks'] }, { persist: false });
    register({ id: 'device', name: 'Device Agent', role: 'device-management', capabilities: ['adb', 'capabilities', 'status'] }, { persist: false });
    register({ id: 'memory', name: 'Memory Agent', role: 'memory', capabilities: ['crud', 'search', 'graph'] }, { persist: false });
    register({ id: 'security', name: 'Security Agent', role: 'security', capabilities: ['auth', 'permissions', 'audit'] }, { persist: false });
    register({ id: 'resource', name: 'Resource Agent', role: 'resources', capabilities: ['cpu', 'ram', 'storage', 'battery'] }, { persist: false });
    register({ id: 'troubleshoot', name: 'Troubleshooting Agent', role: 'diagnostics', capabilities: ['doctor', 'recovery'] }, { persist: false });
  }

  async function load() {
    if (!filePath) return;
    const data = await readJson(filePath, { agents: [], tasks: [] });
    for (const agent of data.agents || []) agents.set(agent.id, agent);
    tasks.splice(0, tasks.length, ...(data.tasks || []));
  }

  ensureBuiltIns();
  if (filePath) {
    loadPromise = load().then(() => { ensureBuiltIns(); }).catch(() => { ensureBuiltIns(); });
  }

  return { register, unregister, get, list, setEnabled, setStatus, delegate, completeTask, listTasks, ready: () => loadPromise || Promise.resolve() };
}

module.exports = { createAgentRegistry };
