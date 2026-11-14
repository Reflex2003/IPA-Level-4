const { createAdbTargetService } = require('./adb-target-service');

function createAndroidTunnelService({ runAdb, port = 3114 } = {}) {
  if (typeof runAdb !== 'function') throw new TypeError('runAdb must be provided.');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new TypeError('port must be a valid local port.');
  const adb = createAdbTargetService({ runAdb });

  async function runSelected(args) {
    try { return await adb.run(args); }
    catch { throw new Error('Android Debug Bridge could not complete this tunnel action. Recheck the phone connection and retry.'); }
  }

  async function hasReverseMapping(candidateId) {
    try {
      adb.select(candidateId);
      const { stdout = '' } = await runSelected(['reverse', '--list']);
      return stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
    } catch {
      return false;
    }
  }

  async function chooseTarget(preferredSerial = process.env.IPA_ADB_SERIAL) {
    let devices;
    try { devices = await adb.discover(); }
    catch { throw new Error('IPA could not scan Android connections. Recheck Android Debug Bridge, then retry.'); }
    const connected = devices.filter((device) => device.state === 'device');
    if (!connected.length) throw new Error('No connected Android device found. Connect a trusted phone and retry.');

    if (preferredSerial) {
      // Match by model/label is not possible without serial exposure; allow callers to preselect via adb target APIs.
      // As a fallback for tool usage, prefer an already-reverse-mapped device when multiple are present.
    }

    if (connected.length === 1) return connected[0];

    // Prefer device that already has the reverse tunnel for this port.
    for (const candidate of connected) {
      if (await hasReverseMapping(candidate.id)) return candidate;
    }

    const usb = connected.filter((device) => device.connectionType === 'USB');
    if (usb.length === 1) return usb[0];
    if (usb.length === 0) {
      // Multiple wireless devices: pick first stable discovered device but report clearly.
      return connected[0];
    }

    // Multiple USB devices and no existing mapping: still ambiguous.
    throw new Error('More than one USB phone is connected. Disconnect extra USB phones or set IPA_ADB_SERIAL/selection, then retry.');
  }

  async function withSelectedTarget(action, preferredSerial) {
    const candidate = await chooseTarget(preferredSerial);
    adb.select(candidate.id);
    const safeLabel = adb.selection().label;
    const result = await action();
    return { device: safeLabel, ...result };
  }

  async function link(preferredSerial) {
    return withSelectedTarget(async () => {
      await runSelected(['reverse', `tcp:${port}`, `tcp:${port}`]);
      const { stdout = '' } = await runSelected(['reverse', '--list']);
      const linked = stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
      if (!linked) throw new Error('The phone tunnel could not be verified. No connection change was confirmed.');
      return { linked: true, port, message: `Phone tunnel ready on port ${port} for ${adb.selection().label}. Open http://127.0.0.1:${port} on the phone and sign in to IPA.` };
    }, preferredSerial);
  }

  async function unlink(preferredSerial) {
    return withSelectedTarget(async () => {
      const before = await runSelected(['reverse', '--list']);
      const existing = (before.stdout || '').split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
      if (!existing) return { linked: false, port, message: `No phone tunnel found on port ${port} for ${adb.selection().label}.` };
      await runSelected(['reverse', '--remove', `tcp:${port}`]);
      const { stdout = '' } = await runSelected(['reverse', '--list']);
      const linked = stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
      return { linked, port, message: linked ? `The phone tunnel is still present on port ${port} for ${adb.selection().label}.` : `Phone tunnel on port ${port} removed for ${adb.selection().label}.` };
    }, preferredSerial);
  }

  return { link, unlink };
}

module.exports = { createAndroidTunnelService };
