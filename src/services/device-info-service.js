const os = require('node:os');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { getAdbExecutable } = require('./status-service');

const execFileAsync = promisify(execFile);

async function defaultRunAdb(args) {
  return execFileAsync(getAdbExecutable(), args, {
    timeout: 8000,
    windowsHide: true,
  });
}

function formatGigabytes(kilobytes) {
  return `${(kilobytes / 1024 / 1024).toFixed(1)} GB`;
}

function parseStorage(output) {
  const rows = output.trim().split(/\r?\n/).filter(Boolean);
  const values = rows.at(-1)?.trim().split(/\s+/) || [];
  const totalKb = Number(values[1]);
  const availableKb = Number(values[3]);

  if (!Number.isFinite(totalKb) || !Number.isFinite(availableKb)) {
    return { total: 'Unavailable', free: 'Unavailable' };
  }

  return {
    total: formatGigabytes(totalKb),
    free: formatGigabytes(availableKb),
  };
}

function getLaptopInfo(adbState = 'not_checked', adbLabel = 'Not checked yet') {
  return {
    operatingSystem: os.platform() === 'win32' ? 'Windows' : os.platform(),
    nodeJs: process.version,
    adb: { state: adbState, label: adbLabel },
  };
}

function createDeviceInfoService({ runAdb = defaultRunAdb, now = () => new Date() } = {}) {
  function initialInfo() {
    return {
      laptop: getLaptopInfo(),
      androidNode: {
        state: 'not_checked',
        label: 'Not checked yet',
        message: 'Select View device info to check the Android mobile node.',
        model: null,
        androidVersion: null,
        storage: null,
      },
      lastChecked: null,
    };
  }

  async function checkDeviceInfo() {
    const checkedAt = now().toISOString();

    try {
      const [model, androidVersion, storage] = await Promise.all([
        runAdb(['shell', 'getprop', 'ro.product.model']),
        runAdb(['shell', 'getprop', 'ro.build.version.release']),
        runAdb(['shell', 'df', '-k', '/data']),
      ]);

      return {
        laptop: getLaptopInfo('available', 'Available'),
        androidNode: {
          state: 'available',
          label: 'Available',
          message: 'The Android mobile node is available for development.',
          model: model.stdout.trim() || 'Unknown',
          androidVersion: androidVersion.stdout.trim() || 'Unknown',
          storage: parseStorage(storage.stdout),
        },
        lastChecked: checkedAt,
      };
    } catch {
      return {
        laptop: getLaptopInfo('error', 'Error'),
        androidNode: {
          state: 'error',
          label: 'Error',
          message: 'The device information could not be checked. Reconnect the phone, then try again.',
          model: null,
          androidVersion: null,
          storage: null,
        },
        lastChecked: checkedAt,
      };
    }
  }

  return { initialInfo, checkDeviceInfo };
}

module.exports = { createDeviceInfoService, parseStorage };
