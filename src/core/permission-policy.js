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
  'filesystem.elevated': { risk: 'high', enabled: false },
  'system.config': { risk: 'high', enabled: false },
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
  'network.read': { risk: 'low', enabled: true },
  'media.read': { risk: 'low', enabled: true },
  'media.file.access': { risk: 'high', enabled: false },
  'context.handoff.read': { risk: 'low', enabled: true },
  'context.handoff.write': { risk: 'medium', enabled: true },
  'device.permission.read': { risk: 'low', enabled: true },
  'device.permission.write': { risk: 'high', enabled: true },
  'security.guardian.read': { risk: 'low', enabled: true },
  'security.guardian.write': { risk: 'high', enabled: true },
  'model.cloud': { risk: 'high', enabled: false },
  'model.manage': { risk: 'medium', enabled: true },
  'plugin.execute': { risk: 'high', enabled: false },
  'device.write': { risk: 'high', enabled: false },
  'automation.execute': { risk: 'high', enabled: false },
  'process.control': { risk: 'high', enabled: false },
  'hardware.control': { risk: 'high', enabled: false },
  'software.control': { risk: 'high', enabled: false },
  'system.control': { risk: 'high', enabled: false },
});

function createPermissionPolicy(overrides = {}) {
  const grants = { ...overrides };
  const revoked = new Set();
  return {
    list() { return Object.entries(CAPABILITIES).map(([id, rule]) => ({ id, risk: rule.risk, enabled: grants[id] === true || (grants[id] !== false && rule.enabled && !revoked.has(id)) })); },
    allows(id) { const rule = CAPABILITIES[id]; if (revoked.has(id)) return false; return Boolean(rule && (grants[id] === true || (grants[id] !== false && rule.enabled))); },
    assert(id) {
      if (!CAPABILITIES[id]) throw Object.assign(new Error('Unknown capability.'), { statusCode: 403 });
      if (!this.allows(id)) throw Object.assign(new Error(`Capability is disabled: ${id}`), { statusCode: 403 });
    },
    grant(id) { if (CAPABILITIES[id]) { grants[id] = true; revoked.delete(id); } return this.allows(id); },
    revoke(id) { revoked.add(id); grants[id] = false; },
    grantAllHighRisk() { Object.keys(CAPABILITIES).forEach((id) => { if (CAPABILITIES[id].risk === 'high') this.grant(id); }); },
    revokeAllHighRisk() { Object.keys(CAPABILITIES).forEach((id) => { if (CAPABILITIES[id].risk === 'high') this.revoke(id); }); },
    resetHighRisk() { Object.keys(CAPABILITIES).forEach((id) => { if (CAPABILITIES[id].risk === 'high') { delete grants[id]; revoked.delete(id); } }); },
  };
}

module.exports = { createPermissionPolicy, CAPABILITIES };
