'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');

const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.avi', '.mov', '.webm', '.m4v']);
const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.aac', '.flac', '.wav', '.ogg', '.opus']);

function mediaType(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  return null;
}

function titleFromFilename(filename) {
  return path.basename(filename, path.extname(filename)).replace(/[._-]+/g, ' ').trim();
}

function createMediaIndexService({ projectRoot } = {}) {
  const index = new Map(); // id -> entry

  async function scanRoot(rootPath, deviceId = 'local') {
    const results = [];
    async function walk(dir, depth = 0) {
      if (depth > 6) return;
      let entries;
      try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name.startsWith('.')) continue;
          await walk(full, depth + 1);
        } else if (entry.isFile()) {
          const type = mediaType(entry.name);
          if (!type) continue;
          let stat;
          try { stat = await fs.stat(full); } catch { continue; }
          const id = `${deviceId}:${full}`;
          const record = { id, deviceId, type, title: titleFromFilename(entry.name), filename: entry.name, path: full, sizeBytes: stat.size, modifiedAt: stat.mtime.toISOString(), source: 'local' };
          index.set(id, record);
          results.push(record);
        }
      }
    }
    await walk(rootPath);
    return results;
  }

  function search(query) {
    const q = String(query || '').toLowerCase().trim();
    if (!q) return [...index.values()];
    return [...index.values()].filter((e) => e.title.toLowerCase().includes(q) || e.filename.toLowerCase().includes(q));
  }

  function list({ type, deviceId } = {}) {
    let result = [...index.values()];
    if (type) result = result.filter((e) => e.type === type);
    if (deviceId) result = result.filter((e) => e.deviceId === deviceId);
    return result;
  }

  function removeByDevice(deviceId) {
    for (const [id, e] of index) if (e.deviceId === deviceId) index.delete(id);
  }

  function stats() {
    const byType = {};
    for (const e of index.values()) byType[e.type] = (byType[e.type] || 0) + 1;
    return { total: index.size, byType };
  }

  return { scanRoot, search, list, removeByDevice, stats };
}

module.exports = { createMediaIndexService, mediaType, titleFromFilename, VIDEO_EXTS, AUDIO_EXTS };
