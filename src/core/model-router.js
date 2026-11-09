function createModelRouter({ localModels = [], cloudModels = [] } = {}) {
  const models = [
    ...localModels.map((item) => ({ ...item, provider: 'local' })),
    ...cloudModels.map((item) => ({ ...item, provider: 'cloud', enabled: false })),
  ];
  return {
    list() { return models.map(({ id, name, provider, enabled = false, tasks = [] }) => ({ id, name, provider, enabled, tasks })); },
    route({ privacy = 'private', complexity = 'low', onlineAllowed = false, resourcePolicy = 'normal' } = {}) {
      const local = models.find((model) => model.provider === 'local' && model.enabled && (!model.tasks?.length || model.tasks.includes(complexity)));
      if (local && resourcePolicy !== 'conserve') return { model: local.id, provider: 'local', reason: 'Enabled local model matches the task.' };
      if (privacy !== 'private' && onlineAllowed) {
        const cloud = models.find((model) => model.provider === 'cloud' && model.enabled);
        if (cloud) return { model: cloud.id, provider: 'cloud', reason: 'Online use is explicitly allowed for this task.' };
      }
      return { model: null, provider: null, reason: privacy === 'private' ? 'No local model is configured; private content stays on this device.' : 'No permitted model is available.' };
    },
    async probeLocal(url = process.env.IPA_LOCAL_MODEL_URL) {
      if (!url) return { configured: false, available: false, message: 'No local model endpoint is configured.' };
      let parsed;
      try { parsed = new URL(url); } catch { return { configured: true, available: false, message: 'Local model endpoint URL is invalid.' }; }
      if (!['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) return { configured: true, available: false, message: 'Only loopback model endpoints are allowed by the default privacy policy.' };
      try {
        const response = await fetch(parsed, { signal: AbortSignal.timeout(1500) });
        return { configured: true, available: response.ok, message: response.ok ? 'Local endpoint responded.' : 'Local endpoint did not report ready.' };
      } catch { return { configured: true, available: false, message: 'Local model endpoint is not responding.' }; }
    },
  };
}

module.exports = { createModelRouter };
