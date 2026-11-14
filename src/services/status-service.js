const { execFile } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const ADB_COMMAND_TIMEOUT_MS = 15000;

function getAdbExecutable() {
  if (process.env.IPA_ADB_PATH) return process.env.IPA_ADB_PATH;

  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
  }

  return 'adb';
}

async function defaultRunAdb(args = ['get-state']) {
  return execFileAsync(getAdbExecutable(), args, {
    // USB reconnects can make Windows start the ADB daemon lazily. Five
    // seconds killed the first scan while that handshake was still running.
    timeout: ADB_COMMAND_TIMEOUT_MS,
    windowsHide: true,
  });
}

function createStatusService({ runAdb = defaultRunAdb, now = () => new Date() } = {}) {
  const recentChecks = [];

  function addToHistory(status) {
    recentChecks.unshift({
      checkedAt: status.lastChecked,
      androidState: status.androidNode.state,
      androidLabel: status.androidNode.label,
    });
    recentChecks.splice(5);

    return { ...status, recentChecks: [...recentChecks] };
  }

  function baseStatus() {
    return {
      ipaCore: { state: 'available', label: 'Available' },
      laptop: { state: 'available', label: 'Available' },
    };
  }

  function initialStatus() {
    return {
      ...baseStatus(),
      androidNode: {
        state: 'not_checked',
        label: 'Not checked yet',
        message: 'Select Check status to confirm the Android mobile node.',
      },
      lastChecked: null,
      recentChecks: [],
    };
  }

  async function checkDevice() {
    const checkedAt = now().toISOString();

    try {
      const { stdout = '' } = await runAdb();
      const available = stdout.trim() === 'device';

      return addToHistory({
        ...baseStatus(),
        androidNode: available
          ? {
              state: 'available',
              label: 'Available',
              message: 'The Android mobile node is available for development.',
            }
          : {
              state: 'unavailable',
              label: 'Unavailable',
              message: 'Reconnect the phone, then select Check status.',
            },
        lastChecked: checkedAt,
      });
    } catch {
      return addToHistory({
        ...baseStatus(),
        androidNode: {
          state: 'error',
          label: 'Error',
          message: 'The phone connection could not be checked. Confirm Android Debug Bridge is available, then try again.',
        },
        lastChecked: checkedAt,
      });
    }
  }

  return { initialStatus, checkDevice };
}

module.exports = { createStatusService, getAdbExecutable, defaultRunAdb, ADB_COMMAND_TIMEOUT_MS };
