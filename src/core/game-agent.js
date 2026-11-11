const MODES = Object.freeze(['assist', 'co-pilot', 'autonomous']);

function createGameAgent({ capabilityManager, visionSessionService, resourceReader, skills = [], adapters = {} } = {}) {
  const skillIndex = new Map(skills.map((skill) => [skill.id, skill]));

  function status() {
    const hasSkill = skillIndex.size > 0;
    const assistReady = hasSkill && Boolean(adapters.vision) && Boolean(adapters.strategy) && Boolean(visionSessionService);
    const coPilotReady = assistReady && Boolean(adapters.input) && Boolean(adapters.verify);
    return {
      state: assistReady ? 'adapter-configured' : 'foundation-only',
      modes: [
        { mode: 'assist', available: assistReady },
        { mode: 'co-pilot', available: coPilotReady },
        { mode: 'autonomous', available: coPilotReady },
      ],
      skills: [...skillIndex.values()].map(({ id, name }) => ({ id, name, state: 'registered' })),
      adapters: { vision: Boolean(adapters.vision), input: Boolean(adapters.input), strategy: Boolean(adapters.strategy), verification: Boolean(adapters.verify) },
      note: 'No game-specific skill, game capture provider, or input controller is connected. IPA will not interact with a game.',
    };
  }

  async function preflight({ deviceId, skillId, mode = 'assist', userAuthorized = false } = {}) {
    const blockers = [];
    if (!MODES.includes(mode)) blockers.push('unsupported-mode');
    if (!userAuthorized) blockers.push('explicit-user-authorization-required');
    if (!skillIndex.has(skillId)) blockers.push('game-skill-unavailable');
    const device = capabilityManager?.get(deviceId);
    if (!device || !device.trust.startsWith('trusted') || device.connection !== 'online') blockers.push('trusted-online-device-required');
    const screen = device?.capabilities.find((item) => item.id === 'vision.screen');
    if (!screen || screen.state !== 'supported' || !['granted', 'not_required'].includes(screen.authorization)) blockers.push('authorized-screen-observation-unavailable');
    const resources = resourceReader ? await resourceReader() : null;
    if (resources?.policy === 'conserve') blockers.push('resource-policy-conserve');
    if (!visionSessionService || !adapters.vision) blockers.push('vision-adapter-unavailable');
    if (!adapters.strategy) blockers.push('decision-engine-unavailable');
    if (mode !== 'assist' && !adapters.input) blockers.push('input-controller-unavailable');
    if (mode !== 'assist' && !adapters.verify) blockers.push('action-verification-unavailable');
    return { ready: blockers.length === 0, mode, deviceId: device ? device.id : null, blockers, resourcePolicy: resources?.policy || 'unknown' };
  }

  return { status, preflight };
}

module.exports = { createGameAgent, GAME_AGENT_MODES: MODES };
