const { createAdbTargetService } = require('./adb-target-service');

function createAndroidTunnelService({ runAdb, port = 3114 } = {}) {
  if (typeof runAdb !== 'function') throw new TypeError('runAdb must be provided.');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new TypeError('port must be a valid local port.');
  const adb = createAdbTargetService({ runAdb });

  async function runSelected(args) {
    try { return await adb.run(args); }
    catch { throw new Error('Android Debug Bridge could not complete this tunnel action. Recheck the phone connection and retry.'); }
  }

  async function chooseTarget() {
    let devices;
    try { devices = await adb.discover(); }
    catch { throw new Error('IPA could not scan Android connections. Recheck Android Debug Bridge, then retry.'); }
    const connected = devices.filter((device) => device.state === 'device');
    const usb = connected.filter((device) => device.connectionType === 'USB');
    if (usb.length === 1) return usb[0];
    if (usb.length > 1) throw new Error('More than one USB phone is connected. Leave one connected, then retry.');
    if (connected.length === 1) return connected[0];
    throw new Error('Connect one phone by USB, then retry. IPA will not guess between multiple phone connections.');
  }

  async function withSelectedTarget(action) {
    const candidate = await chooseTarget();
    adb.select(candidate.id);
    const safeLabel = adb.selection().label;
    const result = await action();
    return { device: safeLabel, ...result };
  }

  async function link() {
    return withSelectedTarget(async () => {
      await runSelected(['reverse', `tcp:${port}`, `tcp:${port}`]);
      const { stdout = '' } = await runSelected(['reverse', '--list']);
      const linked = stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
      if (!linked) throw new Error('The phone tunnel could not be verified. No connection change was confirmed.');
      return { linked: true, port, message: `Phone tunnel ready on port ${port}. Open http://127.0.0.1:${port} on the phone and sign in to IPA.` };
    });
  }

  async function unlink() {
    return withSelectedTarget(async () => {
      const before = await runSelected(['reverse', '--list']);
      const existing = (before.stdout || '').split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
      if (!existing) return { linked: false, port, message: `No phone tunnel found on port ${port}.` };
      await runSelected(['reverse', '--remove', `tcp:${port}`]);
      const { stdout = '' } = await runSelected(['reverse', '--list']);
      const linked = stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
      return { linked, port, message: linked ? `The phone tunnel is still present on port ${port}.` : `Phone tunnel on port ${port} removed.` };
    });
  }

  return { link, unlink };
}

module.exports = { createAndroidTunnelService };
