const os = require('node:os');
const fs = require('node:fs/promises');
const path = require('node:path');

async function cpuPercent(sampleMs = 120) {
  const before = os.cpus().map((cpu) => ({ ...cpu.times }));
  await new Promise((resolve) => setTimeout(resolve, sampleMs));
  const after = os.cpus();
  const totals = after.map((cpu, i) => {
    const previous = before[i];
    const total = Object.values(cpu.times).reduce((sum, value) => sum + value, 0) - Object.values(previous).reduce((sum, value) => sum + value, 0);
    const idle = cpu.times.idle - previous.idle;
    return total > 0 ? 100 * (1 - idle / total) : 0;
  });
  return totals.length ? Number((totals.reduce((a, b) => a + b, 0) / totals.length).toFixed(1)) : null;
}

async function getResourceSnapshot({ projectRoot = path.resolve(__dirname, '../..'), sampleMs = 120 } = {}) {
  const [cpu, fsStats] = await Promise.all([cpuPercent(sampleMs), fs.statfs(projectRoot).catch(() => null)]);
  const total = os.totalmem();
  const free = os.freemem();
  const usedPercent = total ? Number((((total - free) / total) * 100).toFixed(1)) : null;
  return {
    sampledAt: new Date().toISOString(),
    cpuPercent: cpu,
    memory: { totalBytes: total, freeBytes: free, usedPercent },
    storage: fsStats ? { freeBytes: fsStats.bavail * fsStats.bsize, totalBytes: fsStats.blocks * fsStats.bsize } : null,
    gpu: { available: false, note: 'GPU telemetry is not exposed by the built-in Windows adapter.' },
    policy: usedPercent >= 90 ? 'conserve' : usedPercent >= 80 ? 'light' : 'normal',
    process: { rssBytes: process.memoryUsage().rss, heapUsedBytes: process.memoryUsage().heapUsed },
  };
}

module.exports = { getResourceSnapshot, cpuPercent };
