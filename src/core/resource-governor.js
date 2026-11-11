const os = require('node:os');
const fs = require('node:fs/promises');
const path = require('node:path');

async function cpuSnapshot(sampleMs = 120) {
  const before = os.cpus().map((cpu) => ({ ...cpu.times }));
  await new Promise((resolve) => setTimeout(resolve, sampleMs));
  const after = os.cpus();
  const totals = after.map((cpu, i) => {
    const previous = before[i];
    const total = Object.values(cpu.times).reduce((sum, value) => sum + value, 0) - Object.values(previous).reduce((sum, value) => sum + value, 0);
    const idle = cpu.times.idle - previous.idle;
    return total > 0 ? 100 * (1 - idle / total) : null;
  });
  const available = totals.filter(Number.isFinite);
  return {
    percent: available.length ? Number((available.reduce((a, b) => a + b, 0) / available.length).toFixed(1)) : null,
    cores: totals.map((percent, index) => ({
      index: index + 1,
      percent: Number.isFinite(percent) ? Number(percent.toFixed(1)) : null,
      frequencyMHz: Number.isFinite(after[index]?.speed) && after[index].speed > 0 ? after[index].speed : null,
      frequencyStatus: after[index]?.speed > 0 ? 'available' : 'unavailable',
    })),
    logicalCores: after.length,
  };
}

async function cpuPercent(sampleMs = 120) {
  return (await cpuSnapshot(sampleMs)).percent;
}

async function getResourceSnapshot({ projectRoot = path.resolve(__dirname, '../..'), sampleMs = 120 } = {}) {
  const [cpu, fsStats] = await Promise.all([cpuSnapshot(sampleMs), fs.statfs(projectRoot).catch(() => null)]);
  const total = os.totalmem();
  const free = os.freemem();
  const usedPercent = total ? Number((((total - free) / total) * 100).toFixed(1)) : null;
  return {
    sampledAt: new Date().toISOString(),
    cpuPercent: cpu.percent,
    cpu: { percent: cpu.percent, logicalCores: cpu.logicalCores, cores: cpu.cores, loadAverage: process.platform === 'win32' ? { value: null, status: 'platform-limited', note: 'System load average is not provided on Windows.' } : { value: os.loadavg(), status: 'available', note: 'One, five, and fifteen minute load averages.' } },
    memory: { totalBytes: total || null, freeBytes: free || null, availableBytes: free || null, usedBytes: total ? Math.max(0, total - free) : null, usedPercent, pressure: usedPercent === null ? 'unavailable' : usedPercent >= 90 ? 'high' : usedPercent >= 80 ? 'elevated' : 'normal' },
    storage: fsStats ? { freeBytes: fsStats.bavail * fsStats.bsize, totalBytes: fsStats.blocks * fsStats.bsize, usedBytes: (fsStats.blocks - fsStats.bavail) * fsStats.bsize, usedPercent: fsStats.blocks ? Number((((fsStats.blocks - fsStats.bavail) / fsStats.blocks) * 100).toFixed(1)) : null, status: 'available', scope: 'IPA project volume' } : { status: 'unavailable', note: 'The IPA project volume could not be queried.' },
    gpu: { available: false, status: 'platform-limited', note: 'GPU usage and memory require a platform adapter that is not configured.' },
    thermal: { status: 'unavailable', cpuTemperatureC: null, note: 'No supported CPU temperature provider is configured.' },
    battery: { status: 'unavailable', percentage: null, charging: null, temperatureC: null, voltageMv: null, note: 'No battery provider is configured.' },
    network: { status: 'not-measured', uploadBytesPerSecond: null, downloadBytesPerSecond: null, latencyMs: null, note: 'Network throughput and latency are not sampled by the built-in provider.' },
    policy: usedPercent >= 90 ? 'conserve' : usedPercent >= 80 ? 'light' : 'normal',
    process: { rssBytes: process.memoryUsage().rss, heapUsedBytes: process.memoryUsage().heapUsed },
  };
}

module.exports = { getResourceSnapshot, cpuPercent, cpuSnapshot };
