const test = require('node:test');
const assert = require('node:assert/strict');
const { createDeviceCapabilityManager } = require('../src/core/device-capability-manager');
const { createVisionSessionService } = require('../src/core/vision-session-service');
const { createGameAgent } = require('../src/core/game-agent');

test('device capabilities remain unknown until a trusted adapter reports them', () => {
  const manager = createDeviceCapabilityManager();
  assert.equal(manager.get('android-node').capabilities.find((item) => item.id === 'vision.camera').state, 'unknown');
  assert.equal(manager.selectProvider('vision.camera'), null);
  manager.update('android-node', {
    trust: 'trusted', connection: 'online',
    capabilities: [{ id: 'vision.camera', state: 'supported', authorization: 'granted', source: 'test-adapter' }],
  });
  assert.equal(manager.selectProvider('vision.camera').id, 'android-node');
  assert.equal(manager.selectProvider('vision.screen'), null);
});

test('vision sessions require explicit authorization, verified capability, and a provider', async () => {
  const manager = createDeviceCapabilityManager();
  const starts = [];
  const stops = [];
  const service = createVisionSessionService({
    capabilityManager: manager,
    providers: { 'vision.camera': { async start(input) { starts.push(input); return { id: 'provider-1' }; }, async stop(id) { stops.push(id); } } },
    now: () => new Date('2026-11-11T10:00:00Z'),
  });
  await assert.rejects(service.start({ deviceId: 'ipa-laptop', purpose: 'photography' }), /Explicit user authorization/);
  await assert.rejects(service.start({ deviceId: 'ipa-laptop', purpose: 'photography', userAuthorized: true }), /verified, authorized vision capability/);
  manager.update('ipa-laptop', { connection: 'online', trust: 'trusted-local', capabilities: [{ id: 'vision.camera', state: 'supported', authorization: 'granted' }] });
  const session = await service.start({ deviceId: 'ipa-laptop', purpose: 'photography', userAuthorized: true });
  assert.equal(session.privacyState, 'active-user-authorized');
  assert.equal(session.retainedImages, false);
  assert.deepEqual(starts, [{ deviceId: 'ipa-laptop', purpose: 'photography' }]);
  await service.end(session.id);
  assert.deepEqual(stops, ['provider-1']);
});

test('expired vision sessions stop their provider and are removed', async () => {
  const manager = createDeviceCapabilityManager();
  let timestamp = new Date('2026-11-11T10:00:00Z');
  const stopped = [];
  manager.update('ipa-laptop', { connection: 'online', trust: 'trusted-local', capabilities: [{ id: 'vision.camera', state: 'supported', authorization: 'granted' }] });
  const service = createVisionSessionService({
    capabilityManager: manager,
    providers: { 'vision.camera': { async start() { return { id: 'temporary-session' }; }, async stop(id) { stopped.push(id); } } },
    now: () => timestamp,
    ttlMs: 1000,
  });
  const session = await service.start({ deviceId: 'ipa-laptop', purpose: 'scene-understanding', userAuthorized: true });
  timestamp = new Date(timestamp.getTime() + 1001);
  assert.deepEqual(await service.list(), []);
  assert.deepEqual(stopped, ['temporary-session']);
  assert.equal(await service.end(session.id), false);
});

test('game agent preflight reports missing trust, vision, skill, and input adapters without acting', async () => {
  const manager = createDeviceCapabilityManager();
  const agent = createGameAgent({ capabilityManager: manager, skills: [] });
  const status = agent.status();
  assert.equal(status.state, 'foundation-only');
  assert.equal(status.modes.find((item) => item.mode === 'autonomous').available, false);
  const result = await agent.preflight({ deviceId: 'android-node', skillId: 'efootball', mode: 'co-pilot', userAuthorized: true });
  assert.equal(result.ready, false);
  assert.ok(result.blockers.includes('game-skill-unavailable'));
  assert.ok(result.blockers.includes('trusted-online-device-required'));
  assert.ok(result.blockers.includes('input-controller-unavailable'));
});
