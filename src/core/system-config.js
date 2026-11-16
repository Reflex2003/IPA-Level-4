'use strict';

function createSystemConfig({ permissionEngine, auditLedger, platformAdapter } = {}) {
  const PROTECTED = ['system-directories', 'credentials', 'security-data'];

  async function apply(setting, value, { user, device, authorization } = {}) {
    if (permissionEngine && !permissionEngine.allows('system.config', device, 4)) {
      return { ok: false, reason: 'elevated-required' };
    }
    if (PROTECTED.includes(setting)) {
      return { ok: false, reason: 'protected-setting', setting };
    }
    if (auditLedger) auditLedger.record({ user, action: 'system.config.apply', device, target: setting, authorization, result: 'attempted', metadata: { value } });
    const adapter = platformAdapter || { execute: async () => ({ status: 'no-adapter' }) };
    const result = await adapter.execute('system.config', { setting, value });
    if (auditLedger) auditLedger.record({ user, action: 'system.config.apply', device, target: setting, authorization, result: result?.status || 'unknown' });
    return { ok: true, result };
  }

  function listProtected() { return [...PROTECTED]; }

  return { apply, listProtected };
}

module.exports = { createSystemConfig };
