'use strict';
const path = require('node:path');

const PROTECTED_PATHS = ['.git', '.ssh', 'secrets', 'credentials', 'system', 'protected'];

function createFilesystemControl({ permissionEngine, auditLedger } = {}) {
  function isProtected(targetPath) {
    const normalized = path.normalize(targetPath).toLowerCase();
    return PROTECTED_PATHS.some((p) => normalized.includes(path.sep + p + path.sep) || normalized.endsWith(path.sep + p) || normalized.includes('/' + p + '/') || normalized.endsWith('/' + p));
  }

  function accessLevel(targetPath) {
    if (isProtected(targetPath)) return 'highly-sensitive';
    return 'normal';
  }

  async function write(targetPath, content, { user, device, authorization, confirm = false } = {}) {
    const level = accessLevel(targetPath);
    if (level === 'highly-sensitive') {
      if (!confirm) return { ok: false, reason: 'protected-path', path: targetPath };
      if (permissionEngine && !permissionEngine.allows('filesystem.elevated', device, 4)) return { ok: false, reason: 'elevated-required' };
    }
    if (auditLedger) auditLedger.record({ user, action: 'filesystem.write', device, target: targetPath, authorization, result: 'attempted', metadata: { bytes: String(content).length } });
    return { ok: true, path: targetPath, bytes: String(content).length, level };
  }

  async function read(targetPath, { user, device } = {}) {
    if (auditLedger) auditLedger.record({ user, action: 'filesystem.read', device, target: targetPath, result: 'attempted' });
    return { ok: true, path: targetPath, level: accessLevel(targetPath) };
  }

  return { isProtected, accessLevel, write, read, PROTECTED_PATHS };
}

module.exports = { createFilesystemControl, PROTECTED_PATHS };
