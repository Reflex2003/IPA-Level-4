const fs = require('node:fs/promises');
const path = require('node:path');

function createAuditLog({ filePath = path.join(process.cwd(), 'var', 'logs', 'audit.jsonl'), maxBytes = 262144 } = {}) {
  async function write(type, message, details = {}) {
    const row = `${JSON.stringify({ at: new Date().toISOString(), type, message, details })}\n`;
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    try {
      const stat = await fs.stat(filePath);
      if (stat.size + Buffer.byteLength(row) > maxBytes) {
        const previous = `${filePath}.1`;
        await fs.rm(previous, { force: true });
        await fs.rename(filePath, previous);
      }
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    await fs.appendFile(filePath, row, { encoding: 'utf8', mode: 0o600 });
  }
  async function list(limit = 100) {
    let text;
    try { text = await fs.readFile(filePath, 'utf8'); } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
    return text.split(/\r?\n/).filter(Boolean).slice(-Math.min(Math.max(limit, 1), 250)).reverse().map((line) => {
      try { return JSON.parse(line); } catch { return { type: 'warning', message: 'Unreadable audit entry' }; }
    });
  }
  return { write, list };
}

module.exports = { createAuditLog };
