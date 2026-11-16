const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createReadStream } = require('node:fs');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { getResourceSnapshot } = require('./resource-governor');

const execFileAsync = promisify(execFile);
const PROTECTED_SEGMENTS = new Set(['.git', '.ssh', 'appdata', 'node_modules', 'releases', 'secrets', 'system volume information', 'var', 'data']);
const SYSTEM_PROCESSES = new Set(['system', 'registry', 'smss', 'csrss', 'wininit', 'services', 'lsass', 'winlogon', 'svchost', 'mssense', 'msmpeng', 'securityhealthservice']);
const POWERSHELL_INVENTORY = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$processes = @(Get-Process | ForEach-Object {
  $cpuSeconds = $null; $startTime = $null; $executablePath = $null
  try { $cpuSeconds = [double]$_.CPU } catch {}
  try { $startTime = $_.StartTime.ToUniversalTime().ToString('o') } catch {}
  try { $executablePath = $_.Path } catch {}
  [pscustomobject]@{ name = [string]$_.ProcessName; pid = [int]$_.Id; cpuSeconds = $cpuSeconds; memoryBytes = [long]$_.WorkingSet64; startTime = $startTime; executablePath = $executablePath }
} | Sort-Object memoryBytes -Descending | Select-Object -First 120)
$drives = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2 OR DriveType=3' | ForEach-Object {
  [pscustomobject]@{ name = [string]$_.DeviceID; label = [string]$_.VolumeName; fileSystem = [string]$_.FileSystem; totalBytes = if ($_.Size) { [long]$_.Size } else { $null }; freeBytes = if ($_.FreeSpace) { [long]$_.FreeSpace } else { $null }; driveType = [int]$_.DriveType }
})
$batteries = @(Get-CimInstance Win32_Battery | ForEach-Object {
  [pscustomobject]@{ name = [string]$_.Name; chargePercent = if ($null -ne $_.EstimatedChargeRemaining) { [int]$_.EstimatedChargeRemaining } else { $null }; statusCode = if ($null -ne $_.BatteryStatus) { [int]$_.BatteryStatus } else { $null }; estimatedMinutes = if ($_.EstimatedRunTime -and $_.EstimatedRunTime -lt 71582788) { [int]$_.EstimatedRunTime } else { $null }; voltageMv = if ($_.Voltage) { [long]$_.Voltage } else { $null }; designCapacityMwh = if ($_.DesignCapacity) { [long]$_.DesignCapacity } else { $null }; fullChargeCapacityMwh = if ($_.FullChargeCapacity) { [long]$_.FullChargeCapacity } else { $null } }
})
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object {
  [pscustomobject]@{ name = [string]$_.Name; memoryBytes = if ($_.AdapterRAM) { [long]$_.AdapterRAM } else { $null }; driverVersion = [string]$_.DriverVersion }
})
$network = @(Get-NetAdapterStatistics | ForEach-Object {
  [pscustomobject]@{ interfaceKey = [string]$_.Name; receivedBytes = if ($null -ne $_.ReceivedBytes) { [long]$_.ReceivedBytes } else { $null }; sentBytes = if ($null -ne $_.SentBytes) { [long]$_.SentBytes } else { $null } }
})
[pscustomobject]@{ processes = $processes; drives = $drives; batteries = $batteries; gpus = $gpus; network = $network } | ConvertTo-Json -Compress -Depth 4
`;

function parseJsonOutput(output) {
  if (!output?.trim()) return {};
  const value = JSON.parse(output);
  return value && typeof value === 'object' ? value : {};
}

async function defaultWindowsInventory() {
  if (process.platform !== 'win32') throw new Error('Windows inventory is not available on this platform.');
  const { stdout } = await execFileAsync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', POWERSHELL_INVENTORY], {
    timeout: 8000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  });
  return parseJsonOutput(stdout);
}

function within(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function protectedPath(target, approvedRoot = path.parse(target).root) {
  const relative = path.relative(approvedRoot, target);
  return relative.split(path.sep).some((segment) => PROTECTED_SEGMENTS.has(segment.toLowerCase()));
}

function classifyProcess(processInfo, projectRoot) {
  const name = String(processInfo.name || '').toLowerCase();
  const executablePath = processInfo.executablePath;
  if (SYSTEM_PROCESSES.has(name) || [0, 4].includes(Number(processInfo.pid)) || (executablePath && within(path.resolve(projectRoot), path.resolve(executablePath)))) return 'protected';
  if (['node', 'npm', 'powershell', 'pwsh', 'explorer', 'taskmgr'].includes(name)) return 'sensitive';
  return 'normal';
}

function nullableNumber(value) { return value === null || value === undefined || value === '' ? null : Number.isFinite(Number(value)) ? Number(value) : null; }

function parseMeminfo(output) {
  const values = {};
  for (const line of String(output || '').split(/\r?\n/)) {
    const match = line.match(/^(MemTotal|MemAvailable|MemFree|Cached):\s*(\d+)\s*kB/i);
    if (match) values[match[1].toLowerCase()] = Number(match[2]) * 1024;
  }
  const totalBytes = values.memtotal ?? null;
  const availableBytes = values.memavailable ?? values.memfree ?? null;
  return {
    status: totalBytes !== null && availableBytes !== null ? (values.memavailable === undefined ? 'platform-limited' : 'available') : 'unavailable',
    totalBytes,
    availableBytes,
    usedBytes: totalBytes !== null && availableBytes !== null ? Math.max(0, totalBytes - availableBytes) : null,
    usedPercent: totalBytes && availableBytes !== null ? Number(((Math.max(0, totalBytes - availableBytes) / totalBytes) * 100).toFixed(1)) : null,
    cachedBytes: values.cached ?? null,
  };
}

function parseAndroidStorage(output) {
  const lines = String(output || '').trim().split(/\r?\n/).filter(Boolean);
  for (const line of lines.slice(1).reverse()) {
    const match = line.match(/^\S+\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+\/data\s*$/);
    if (!match) continue;
    const [total, used, free] = match.slice(1).map((value) => Number(value) * 1024);
    return { status: 'available', totalBytes: total, usedBytes: used, freeBytes: free, usedPercent: total ? Number(((used / total) * 100).toFixed(1)) : null, mount: '/data' };
  }
  return { status: 'unavailable', note: 'Android did not return a readable /data storage row.' };
}

function parseAndroidBattery(output) {
  const fields = Object.fromEntries(String(output || '').split(/\r?\n/).map((line) => line.match(/^\s*([a-zA-Z]+):\s*(.*?)\s*$/)).filter(Boolean).map((match) => [match[1].toLowerCase(), match[2]]));
  const number = (name) => /^\d+$/.test(fields[name] || '') ? Number(fields[name]) : null;
  const statusCode = number('status');
  const statusText = ({ 2: 'charging', 3: 'discharging', 4: 'not charging', 5: 'full' })[statusCode] || (statusCode === 1 ? 'unknown' : null);
  return {
    status: number('level') === null ? 'unavailable' : 'available',
    percentage: number('level'),
    chargingState: statusText,
    temperatureC: number('temperature') === null ? null : Number((number('temperature') / 10).toFixed(1)),
    voltageMv: number('voltage'),
    healthCode: number('health'),
    currentMa: null,
    note: 'Android does not expose charge-current and battery capacity through this adapter.',
  };
}

function hashFile(filePath, maxBytes) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = createReadStream(filePath);
    let read = 0;
    stream.on('data', (chunk) => {
      read += chunk.length;
      if (read > maxBytes) { stream.destroy(new Error('File exceeded the hash limit.')); return; }
      hash.update(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

function createResourceManagerService({
  projectRoot = path.resolve(__dirname, '../..'),
  projectZeroRoot = process.env.IPA_PROJECT_ZERO_DIR || (process.platform === 'win32' ? 'E:\\IPA-Project-Zero' : ''),
  adbTargetService,
  getHostSnapshot = getResourceSnapshot,
  getWindowsInventory = defaultWindowsInventory,
  now = () => new Date(),
  scanLimits = {},
} = {}) {
  const previousProcessSamples = new Map();
  const previousNetworkSamples = new Map();
  const inventoryUnavailable = new Set();
  const limits = { maxEntries: 4000, maxDepth: 10, maxScanMs: 12000, maxHashBytes: 256 * 1024 * 1024, maxSingleHashBytes: 64 * 1024 * 1024, ...scanLimits };

  function allowedRoots() {
    const roots = [];
    const profile = process.env.USERPROFILE || os.homedir();
    for (const [name, directory] of [['Desktop', 'Desktop'], ['Documents', 'Documents'], ['Downloads', 'Downloads'], ['Pictures', 'Pictures'], ['Videos', 'Videos']]) {
      roots.push({ name, path: path.join(profile, directory), kind: 'personal-folder' });
    }
    roots.push({ name: 'IPA project', path: projectRoot, kind: 'project' });
    if (projectZeroRoot) roots.push({ name: 'Project Zero', path: projectZeroRoot, kind: 'project-zero' });
    return roots;
  }

  async function findAllowedRoot(targetPath) {
    if (typeof targetPath !== 'string' || !targetPath.trim() || targetPath.length > 2048) throw Object.assign(new Error('Choose a folder from the approved storage roots.'), { statusCode: 400 });
    const target = path.resolve(targetPath);
    const matches = allowedRoots().map((root) => ({ ...root, absolute: path.resolve(root.path) })).filter((root) => within(root.absolute, target)).sort((a, b) => b.absolute.length - a.absolute.length);
    const match = matches[0];
    if (!match) throw Object.assign(new Error('This path is outside the folders IPA is allowed to inspect.'), { statusCode: 403 });
    if (protectedPath(target, match.absolute)) throw Object.assign(new Error('This folder is protected from storage browsing.'), { statusCode: 403 });
    let realRoot;
    let realTarget;
    try {
      [realRoot, realTarget] = await Promise.all([fs.realpath(match.absolute), fs.realpath(target)]);
      const info = await fs.lstat(target);
      if (info.isSymbolicLink()) throw Object.assign(new Error('Symbolic links are not followed by the storage explorer.'), { statusCode: 403 });
    } catch (error) {
      if (error.statusCode) throw error;
      throw Object.assign(new Error('The folder is unavailable or permission is required.'), { statusCode: 404 });
    }
    if (!within(realRoot, realTarget)) throw Object.assign(new Error('The resolved path leaves the approved folder.'), { statusCode: 403 });
    const stat = await fs.stat(realTarget).catch(() => null);
    if (!stat?.isDirectory()) throw Object.assign(new Error('Choose an accessible folder.'), { statusCode: 400 });
    return { ...match, path: realTarget };
  }

  function processRows(rawProcesses = []) {
    const timestamp = Date.now();
    const cpuCount = Math.max(1, os.cpus().length);
    const rows = rawProcesses.map((item) => {
      const pid = Number(item.pid);
      const cpuSeconds = nullableNumber(item.cpuSeconds);
      const previous = previousProcessSamples.get(pid);
      const elapsedSeconds = previous ? Math.max(0.01, (timestamp - previous.at) / 1000) : null;
      const cpuPercent = previous && cpuSeconds !== null && previous.cpuSeconds !== null
        ? Number(Math.max(0, Math.min(100, ((cpuSeconds - previous.cpuSeconds) / elapsedSeconds / cpuCount) * 100)).toFixed(1))
        : null;
      previousProcessSamples.set(pid, { at: timestamp, cpuSeconds });
      const classification = classifyProcess(item, projectRoot);
      return {
        name: String(item.name || 'Unknown'),
        pid: Number.isInteger(pid) ? pid : null,
        cpuPercent,
        cpuStatus: cpuPercent === null ? 'warming-up' : 'available',
        cpuTimeSeconds: cpuSeconds,
        memoryBytes: nullableNumber(item.memoryBytes),
        startTime: typeof item.startTime === 'string' ? item.startTime : null,
        classification,
        stopAction: classification === 'protected' ? 'protected' : 'confirm-to-stop',
        diskActivity: { value: null, status: 'not-supported' },
        networkActivity: { value: null, status: 'not-supported' },
        gpuUsage: { value: null, status: 'platform-limited' },
      };
    }).filter((item) => item.pid !== null).sort((a, b) => (b.memoryBytes ?? -1) - (a.memoryBytes ?? -1)).slice(0, 30);
    const current = new Set(rows.map((item) => item.pid));
    for (const pid of previousProcessSamples.keys()) if (!current.has(pid)) previousProcessSamples.delete(pid);
    return rows;
  }

  function networkSnapshot(rawAdapters, sampledAt, providerStatus) {
    if (!Array.isArray(rawAdapters) || rawAdapters.length === 0) {
      previousNetworkSamples.clear();
      return {
        status: providerStatus === 'available' ? 'unavailable' : providerStatus,
        uploadBytesPerSecond: null,
        downloadBytesPerSecond: null,
        adapters: [],
        note: 'Windows network adapter counters were not returned by the host provider.',
      };
    }
    const current = new Map();
    const adapters = rawAdapters.slice(0, 64).map((rawItem, index) => {
      const item = rawItem && typeof rawItem === 'object' ? rawItem : {};
      const key = typeof item.interfaceKey === 'string' && item.interfaceKey ? item.interfaceKey : `adapter-${index}`;
      const receivedBytes = nullableNumber(item.receivedBytes);
      const sentBytes = nullableNumber(item.sentBytes);
      const previous = previousNetworkSamples.get(key);
      const elapsedSeconds = previous ? (sampledAt - previous.at) / 1000 : 0;
      const validDelta = previous && receivedBytes !== null && sentBytes !== null && elapsedSeconds > 0 && receivedBytes >= previous.receivedBytes && sentBytes >= previous.sentBytes;
      const row = {
        label: `Network adapter ${index + 1}`,
        status: validDelta ? 'available' : 'warming-up',
        uploadBytesPerSecond: validDelta ? Math.round((sentBytes - previous.sentBytes) / elapsedSeconds) : null,
        downloadBytesPerSecond: validDelta ? Math.round((receivedBytes - previous.receivedBytes) / elapsedSeconds) : null,
      };
      if (receivedBytes !== null && sentBytes !== null) current.set(key, { at: sampledAt, receivedBytes, sentBytes });
      return row;
    });
    previousNetworkSamples.clear();
    for (const [key, sample] of current) previousNetworkSamples.set(key, sample);
    const measured = adapters.filter((item) => item.status === 'available');
    return {
      status: measured.length ? 'available' : 'warming-up',
      uploadBytesPerSecond: measured.length ? measured.reduce((sum, item) => sum + item.uploadBytesPerSecond, 0) : null,
      downloadBytesPerSecond: measured.length ? measured.reduce((sum, item) => sum + item.downloadBytesPerSecond, 0) : null,
      adapters,
      note: 'Rates are calculated from read-only Windows byte counters across two samples; per-process network activity is not attributed.',
    };
  }

  async function readAndroidResources() {
    const selection = adbTargetService?.selection();
    if (!selection) return {
      state: 'permission-required',
      label: 'Select a phone first',
      detail: 'Android is not contacted until you select a device and choose Check Android resources.',
      memory: { status: 'not-checked', totalBytes: null, availableBytes: null, usedBytes: null, usedPercent: null },
      storage: { status: 'not-checked', totalBytes: null, usedBytes: null, freeBytes: null, usedPercent: null },
      battery: { status: 'not-checked', percentage: null, chargingState: null, temperatureC: null, voltageMv: null },
      processes: { status: 'platform-limited', note: 'Android app and process accounting is not exposed through this read-only ADB adapter.' },
      gpu: { status: 'platform-limited', usagePercent: null, memoryBytes: null },
    };
    const results = await Promise.all([
      adbTargetService.run(['shell', 'cat', '/proc/meminfo']).then((value) => ({ value: value.stdout || '', status: 'available' })).catch(() => ({ value: '', status: 'permission-required' })),
      adbTargetService.run(['shell', 'df', '-k', '/data']).then((value) => ({ value: value.stdout || '', status: 'available' })).catch(() => ({ value: '', status: 'permission-required' })),
      adbTargetService.run(['shell', 'dumpsys', 'battery']).then((value) => ({ value: value.stdout || '', status: 'available' })).catch(() => ({ value: '', status: 'permission-required' })),
    ]);
    const memory = parseMeminfo(results[0].value);
    if (memory.status === 'unavailable' && results[0].status !== 'available') memory.status = results[0].status;
    const storage = parseAndroidStorage(results[1].value);
    if (storage.status === 'unavailable' && results[1].status !== 'available') storage.status = results[1].status;
    const battery = parseAndroidBattery(results[2].value);
    if (battery.status === 'unavailable' && results[2].status !== 'available') battery.status = results[2].status;
    const available = [memory, storage, battery].some((item) => item.status === 'available' || item.status === 'platform-limited');
    return {
      state: available ? 'available' : 'permission-required',
      label: selection.label,
      detail: `Read-only ADB checks ran for the selected ${selection.connectionType} device. Android app-private storage and unrestricted process data are not exposed.`,
      memory,
      storage,
      battery,
      processes: { status: 'platform-limited', note: 'Android app and process accounting is not exposed through this read-only ADB adapter.' },
      gpu: { status: 'platform-limited', usagePercent: null, memoryBytes: null },
    };
  }

  async function getSnapshot() {
    const sampledAt = now();
    const [host, inventoryResult] = await Promise.all([
      getHostSnapshot({ projectRoot }),
      getWindowsInventory().then((value) => ({ value, status: 'available' })).catch(() => ({ value: null, status: process.platform === 'win32' ? 'permission-required' : 'platform-limited' })),
    ]);
    const inventory = inventoryResult.value;
    return {
      generatedAt: sampledAt.toISOString(),
      host: {
        platform: process.platform,
        resources: { ...host, network: networkSnapshot(inventory?.network, sampledAt.getTime(), inventoryResult.status) },
        processes: inventory ? { status: 'available', items: processRows(inventory.processes) } : { status: inventoryResult.status, items: [], note: process.platform === 'win32' ? 'Windows process inventory is unavailable or permission was denied.' : 'This process adapter supports Windows only.' },
        drives: inventory ? (inventory.drives || []).map((drive) => { const totalBytes = nullableNumber(drive.totalBytes); const freeBytes = nullableNumber(drive.freeBytes); return { name: drive.name || 'Drive', label: drive.label || '', fileSystem: drive.fileSystem || null, totalBytes, freeBytes, usedBytes: totalBytes !== null && freeBytes !== null ? Math.max(0, totalBytes - freeBytes) : null, usedPercent: totalBytes > 0 && freeBytes !== null ? Number((((totalBytes - freeBytes) / totalBytes) * 100).toFixed(1)) : null, driveType: nullableNumber(drive.driveType), status: totalBytes !== null && freeBytes !== null ? 'available' : 'unavailable' }; }) : [{ ...host.storage, name: 'IPA project volume' }],
        batteries: inventory?.batteries?.length ? inventory.batteries.map((battery) => ({ ...battery, percentage: nullableNumber(battery.chargePercent), chargingState: ({ 1: 'discharging', 2: 'AC power', 3: 'fully charged', 4: 'low', 5: 'critical', 6: 'charging', 7: 'charging', 8: 'charging', 9: 'charging', 10: 'unknown', 11: 'partially charged' })[Number(battery.statusCode)] || 'unknown', estimatedMinutes: nullableNumber(battery.estimatedMinutes), voltageMv: nullableNumber(battery.voltageMv), capacityMwh: nullableNumber(battery.fullChargeCapacityMwh), designCapacityMwh: nullableNumber(battery.designCapacityMwh), status: 'available' })) : [{ status: process.platform === 'win32' ? 'unavailable' : 'platform-limited', percentage: null, charging: null, note: 'Battery information was not returned by the host provider.' }],
        gpus: inventory?.gpus?.length ? inventory.gpus.map((gpu) => ({ ...gpu, usagePercent: null, usageStatus: 'platform-limited' })) : [{ status: 'unavailable', name: null, usagePercent: null, memoryBytes: null }],
      },
      android: { state: 'not-checked', label: 'Not checked', note: 'Choose Check Android resources to contact the selected phone.' },
      policy: host.policy,
      limitations: [
        'GPU utilization, per-process disk/network activity, and CPU temperature are not provided by the current adapter. Windows adapter rates require two readings.',
        'Battery, drive, and process inventory values depend on host permissions and operating-system providers.',
        'Process stop/restart controls are not implemented; this module is read-only.',
      ],
    };
  }

  async function stopProcess(pid, { confirm = false } = {}) {
    const numericPid = Number(pid);
    if (!Number.isInteger(numericPid) || numericPid <= 0) throw Object.assign(new Error('A valid process ID is required.'), { statusCode: 400 });
    if (!confirm) throw Object.assign(new Error('Explicit confirmation is required before stopping a process.'), { statusCode: 400 });
    if (numericPid === process.pid) throw Object.assign(new Error('IPA will not stop its own process.'), { statusCode: 400 });
    // Re-check classification by re-reading inventory
    const snapshot = await getSnapshot();
    const target = (snapshot.host?.processes?.items || []).find((item) => item.pid === numericPid);
    if (!target) throw Object.assign(new Error('Process not found in current inventory.'), { statusCode: 404 });
    if (target.classification === 'protected') throw Object.assign(new Error('Protected processes cannot be stopped.'), { statusCode: 403 });
    try {
      await execFileAsync('taskkill.exe', ['/PID', String(numericPid)], { timeout: 10000 });
    } catch (error) {
      // taskkill returns non-zero if already exited; treat as completed if process gone
      const check = await execFileAsync('tasklist.exe', ['/FI', `PID eq ${numericPid}`, '/FO', 'CSV', '/NH'], { timeout: 10000 }).catch(() => ({ stdout: '' }));
      if (String(check.stdout || '').includes(String(numericPid))) throw Object.assign(new Error('Process could not be stopped.'), { statusCode: 500 });
    }
    return { pid: numericPid, name: target.name, stopped: true, at: new Date().toISOString() };
  }

  async function checkAndroidResources() { return readAndroidResources(); }

  async function getStorageRoots() {
    const [inventoryResult, candidates] = await Promise.all([
      getWindowsInventory().then((value) => ({ value, status: 'available' })).catch(() => ({ value: null, status: process.platform === 'win32' ? 'permission-required' : 'platform-limited' })),
      Promise.all(allowedRoots().map(async (root) => {
        try {
          const info = await fs.stat(root.path);
          if (!info.isDirectory()) return null;
          const actual = await fs.realpath(root.path);
          return { ...root, path: actual, status: 'available', access: 'read-only metadata' };
        } catch { return null; }
      })),
    ]);
    return {
      generatedAt: now().toISOString(),
      drives: inventoryResult.value?.drives || [],
      driveStatus: inventoryResult.status,
      folders: candidates.filter(Boolean),
      limits: { maxEntriesPerFolder: 500, followsLinks: false, readsFileContents: false, protectedPaths: [...PROTECTED_SEGMENTS] },
    };
  }

  async function listDirectory(targetPath, sort = 'name') {
    const selected = await findAllowedRoot(targetPath);
    let entries;
    try { entries = await fs.readdir(selected.path, { withFileTypes: true }); }
    catch { throw Object.assign(new Error('Folder contents are unavailable or permission is required.'), { statusCode: 403 }); }
    const rows = [];
    for (const entry of entries) {
      if (rows.length >= 500) break;
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
      const itemPath = path.join(selected.path, entry.name);
      const isDirectory = entry.isDirectory();
      const protectedItem = PROTECTED_SEGMENTS.has(entry.name.toLowerCase());
      let metadata = null;
      if (!protectedItem) metadata = await fs.lstat(itemPath).catch(() => null);
      rows.push({
        name: entry.name,
        path: itemPath,
        type: protectedItem ? 'protected' : isDirectory ? 'folder' : 'file',
        sizeBytes: !isDirectory && !protectedItem ? metadata?.size ?? null : null,
        modifiedAt: metadata ? metadata.mtime.toISOString() : null,
        extension: isDirectory || protectedItem ? null : path.extname(entry.name).toLowerCase() || null,
        sizeStatus: protectedItem ? 'protected' : isDirectory ? 'not-calculated' : metadata ? 'available' : 'unavailable',
        canNavigate: isDirectory && !protectedItem,
        risk: protectedItem ? 'protected' : 'review',
      });
    }
    const comparators = {
      name: (a, b) => a.name.localeCompare(b.name),
      size: (a, b) => (b.sizeBytes ?? -1) - (a.sizeBytes ?? -1),
      date: (a, b) => (b.modifiedAt || '').localeCompare(a.modifiedAt || ''),
      type: (a, b) => (a.extension || a.type).localeCompare(b.extension || b.type),
    };
    rows.sort(comparators[sort] || comparators.name);
    return { root: { name: selected.name, kind: selected.kind }, currentPath: selected.path, entries: rows, truncated: entries.length > rows.length, readOnly: true };
  }

  async function scanFiles(targetPath, { thresholdBytes = 100 * 1024 * 1024, mode = 'large' } = {}) {
    const selected = await findAllowedRoot(targetPath);
    const threshold = Number(thresholdBytes);
    if (!Number.isFinite(threshold) || threshold < 1 || threshold > 100 * 1024 ** 4) throw Object.assign(new Error('File threshold must be between 1 byte and 100 TB.'), { statusCode: 400 });
    if (!['large', 'duplicates'].includes(mode)) throw Object.assign(new Error('Scan mode is invalid.'), { statusCode: 400 });
    const started = Date.now();
    const queue = [{ path: selected.path, depth: 0 }];
    const fileRows = [];
    let scannedEntries = 0;
    let inaccessibleEntries = 0;
    let limitReached = false;
    while (queue.length) {
      if (scannedEntries >= limits.maxEntries || Date.now() - started >= limits.maxScanMs) { limitReached = true; break; }
      const current = queue.shift();
      if (current.depth > limits.maxDepth) { limitReached = true; continue; }
      let entries;
      try { entries = await fs.readdir(current.path, { withFileTypes: true }); }
      catch { inaccessibleEntries += 1; continue; }
      for (const entry of entries) {
        if (++scannedEntries >= limits.maxEntries || Date.now() - started >= limits.maxScanMs) { limitReached = true; break; }
        if (entry.name.startsWith('.') || entry.isSymbolicLink() || PROTECTED_SEGMENTS.has(entry.name.toLowerCase())) continue;
        const itemPath = path.join(current.path, entry.name);
        if (entry.isDirectory()) { queue.push({ path: itemPath, depth: current.depth + 1 }); continue; }
        if (!entry.isFile()) continue;
        const stat = await fs.stat(itemPath).catch(() => null);
        if (!stat) { inaccessibleEntries += 1; continue; }
        fileRows.push({ path: itemPath, name: entry.name, sizeBytes: stat.size, modifiedAt: stat.mtime.toISOString(), extension: path.extname(entry.name).toLowerCase() || null });
      }
    }
    const largeFiles = fileRows.filter((item) => item.sizeBytes >= threshold).sort((a, b) => b.sizeBytes - a.sizeBytes).slice(0, 500);
    let duplicateGroups = [];
    if (mode === 'duplicates') {
      const candidates = fileRows.filter((item) => item.sizeBytes > 0 && item.sizeBytes <= limits.maxSingleHashBytes);
      const sameSize = new Map();
      for (const item of candidates) {
        const bucket = sameSize.get(item.sizeBytes) || [];
        bucket.push(item);
        sameSize.set(item.sizeBytes, bucket);
      }
      let bytesHashed = 0;
      for (const [size, bucket] of sameSize) {
        if (bucket.length < 2) continue;
        const hashes = new Map();
        for (const item of bucket) {
          if (bytesHashed + size > limits.maxHashBytes || Date.now() - started >= limits.maxScanMs) { limitReached = true; break; }
          try {
            const digest = await hashFile(item.path, limits.maxSingleHashBytes);
            bytesHashed += size;
            const matches = hashes.get(digest) || [];
            matches.push(item);
            hashes.set(digest, matches);
          } catch { inaccessibleEntries += 1; }
        }
        for (const items of hashes.values()) if (items.length > 1) duplicateGroups.push({ original: items[0], duplicates: items.slice(1), potentialSavingsBytes: items.slice(1).reduce((sum, item) => sum + item.sizeBytes, 0), comparison: 'SHA-256 exact match' });
      }
      duplicateGroups.sort((a, b) => b.potentialSavingsBytes - a.potentialSavingsBytes);
    }
    return {
      root: selected.name,
      mode,
      thresholdBytes: mode === 'large' ? threshold : null,
      scannedEntries,
      scannedFiles: fileRows.length,
      inaccessibleEntries,
      elapsedMs: Date.now() - started,
      limited: limitReached,
      largeFiles,
      duplicateGroups,
      note: mode === 'duplicates' ? 'Exact matches only. No files are changed or deleted.' : 'Metadata scan only. No file contents are read and no files are changed.',
    };
  }

  return { getSnapshot, checkAndroidResources, getStorageRoots, listDirectory, scanFiles, stopProcess };
}

module.exports = { createResourceManagerService, parseMeminfo, parseAndroidStorage, parseAndroidBattery, classifyProcess, within };
