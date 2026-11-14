const CAPABILITIES = Object.freeze({
  'status.read': { risk: 'low', enabled: true },
  'device.info.read': { risk: 'low', enabled: true },
  'device.capabilities.read': { risk: 'low', enabled: true },
  'vision.status.read': { risk: 'low', enabled: true },
  'game.status.read': { risk: 'low', enabled: true },
  'features.status.read': { risk: 'low', enabled: true },
  'memory.read': { risk: 'medium', enabled: true },
  'memory.write': { risk: 'medium', enabled: true },
  'task.read': { risk: 'low', enabled: true },
  'task.write': { risk: 'medium', enabled: true },
  'mission.read': { risk: 'low', enabled: true },
  'mission.write': { risk: 'medium', enabled: true },
  'system.inspect': { risk: 'low', enabled: true },
  'camera.preview': { risk: 'high', enabled: false },
  'microphone.capture': { risk: 'high', enabled: false },
  'windows.control': { risk: 'high', enabled: false },
  'filesystem.outside-project': { risk: 'high', enabled: false },
  'web.external': { risk: 'high', enabled: false },
  'entertainment.read': { risk: 'low', enabled: true },
  'knowledge.graph.read': { risk: 'low', enabled: true },
  'knowledge.graph.write': { risk: 'medium', enabled: true },
  'agent.read': { risk: 'low', enabled: true },
  'pairing.read': { risk: 'low', enabled: true },
  'pairing.write': { risk: 'medium', enabled: true },
  'vocabulary.read': { risk: 'low', enabled: true },
  'vocabulary.write': { risk: 'medium', enabled: true },
  'news.read': { risk: 'low', enabled: true },
  'device.mesh.read': { risk: 'low', enabled: true },
  'device.mesh.write': { risk: 'medium', enabled: true },
  'media.read': { risk: 'low', enabled: true },
  'context.handoff.read': { risk: 'low', enabled: true },
  'context.handoff.write': { risk: 'medium', enabled: true },
  'model.cloud': { risk: 'high', enabled: false },
  'plugin.execute': { risk: 'high', enabled: false },
  'device.write': { risk: 'high', enabled: false },
  'automation.execute': { risk: 'high', enabled: false },
});

function createPermissionPolicy(overrides = {}) {
  const grants = { ...overrides };
  return {
    list() { return Object.entries(CAPABILITIES).map(([id, rule]) => ({ id, risk: rule.risk, enabled: grants[id] === true || (grants[id] !== false && rule.enabled) })); },
    allows(id) { const rule = CAPABILITIES[id]; return Boolean(rule && (grants[id] === true || (grants[id] !== false && rule.enabled))); },
    assert(id) {
      if (!CAPABILITIES[id]) throw Object.assign(new Error('Unknown capability.'), { statusCode: 403 });
      if (!this.allows(id)) throw Object.assign(new Error(`Capability is disabled: ${id}`), { statusCode: 403 });
    },
  };
}

module.exports = { createPermissionPolicy, CAPABILITIES };
