'use strict';
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);

async function getBluetoothState() {
  if (process.platform !== 'win32') return { status: 'unsupported', note: 'Bluetooth inspection supports Windows only.' };
  try {
    const { stdout } = await execFileAsync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', 'Get-PnpDevice -Class Bluetooth | Select-Object Status,FriendlyName | ConvertTo-Json -Compress'], { timeout: 10000 });
    let devices = [];
    try { const parsed = JSON.parse(stdout); devices = Array.isArray(parsed) ? parsed : [parsed]; } catch { devices = []; }
    return { status: 'available', devices: devices.map((d) => ({ name: d.FriendlyName || 'Unknown', status: d.Status || 'unknown' })) };
  } catch (error) {
    return { status: 'error', note: error.message };
  }
}

function createBluetoothService() { return { getState: getBluetoothState }; }

module.exports = { createBluetoothService, getBluetoothState };
