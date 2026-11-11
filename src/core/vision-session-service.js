const PURPOSES = new Set(['scene-understanding', 'photography', 'screen-understanding', 'game-vision', 'device-assistance']);

function createVisionSessionService({ capabilityManager, providers = {}, now = () => new Date(), ttlMs = 5 * 60 * 1000 } = {}) {
  const sessions = new Map();

  async function list() {
    const current = now().getTime();
    for (const [id, session] of sessions) {
      if (Date.parse(session.expiresAt) <= current) await end(id, 'expired');
    }
    return [...sessions.values()].map((session) => ({ ...session }));
  }

  function status() {
    return {
      state: Object.keys(providers).length ? 'adapter-configured' : 'unavailable',
      activeSessions: sessions.size,
      purposes: [...PURPOSES],
      imageRetention: 'none-by-default',
      note: Object.keys(providers).length ? 'A vision provider is configured; each session still requires explicit authorization.' : 'No vision provider is connected. The existing browser camera preview remains a separate user-started feature.',
    };
  }

  async function start({ deviceId, capability = 'vision.camera', purpose, userAuthorized = false } = {}) {
    if (!userAuthorized) throw Object.assign(new Error('Explicit user authorization is required for a vision session.'), { statusCode: 403 });
    if (!PURPOSES.has(purpose)) throw Object.assign(new Error('Vision purpose is unsupported.'), { statusCode: 400 });
    const profile = capabilityManager?.get(deviceId);
    const capabilityInfo = profile?.capabilities.find((item) => item.id === capability);
    if (!profile || !profile.trust.startsWith('trusted') || profile.connection !== 'online') {
      throw Object.assign(new Error('A trusted, online vision device is required.'), { statusCode: 403 });
    }
    if (!capabilityInfo || capabilityInfo.state !== 'supported' || !['granted', 'not_required'].includes(capabilityInfo.authorization)) {
      throw Object.assign(new Error('The selected device has no verified, authorized vision capability.'), { statusCode: 403 });
    }
    const provider = providers[capability];
    if (!provider || typeof provider.start !== 'function') throw Object.assign(new Error('No provider can start this vision capability.'), { statusCode: 503 });
    const startedAt = now();
    const providerSession = await provider.start({ deviceId, purpose });
    const session = {
      id: require('node:crypto').randomUUID(),
      requesterDeviceId: 'ipa-laptop', deviceId, capability, purpose,
      startedAt: startedAt.toISOString(), expiresAt: new Date(startedAt.getTime() + ttlMs).toISOString(),
      privacyState: 'active-user-authorized', providerSessionId: providerSession?.id || null,
      retainedImages: false,
    };
    sessions.set(session.id, session);
    return { ...session };
  }

  async function end(id, reason = 'user-ended') {
    const session = sessions.get(id);
    if (!session) return false;
    const provider = providers[session.capability];
    if (typeof provider?.stop === 'function') await provider.stop(session.providerSessionId);
    sessions.delete(id);
    return { ended: true, reason };
  }

  return { status, list, start, end };
}

module.exports = { createVisionSessionService, VISION_PURPOSES: PURPOSES };
