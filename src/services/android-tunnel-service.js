const { createAdbTargetService } = require('./adb-target-service');

function createAndroidTunnelService({ runAdb, port = 3114, ollamaLocalPort = 11435, ollamaDevicePort = 11434 } = {}) {
  if (typeof runAdb !== 'function') throw new TypeError('runAdb must be provided.');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new TypeError('port must be a valid local port.');
  if (![ollamaLocalPort, ollamaDevicePort].every((value) => Number.isInteger(value) && value >= 1024 && value <= 65535) || ollamaLocalPort === ollamaDevicePort) throw new TypeError('Ollama tunnel ports must be distinct valid TCP ports.');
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
      const selection = adb.selectBySerial(preferredSerial);
      return connected.find((device) => device.id === selection.id);
    }

    if (connected.length === 1) return connected[0];

    // A unique wired phone is the intended target when multiple wireless peers
    // are also visible; do not confuse unrelated wireless debugging sessions.
    const usb = connected.filter((device) => device.connectionType === 'USB');
    if (usb.length === 1) return usb[0];
    if (usb.length > 1) throw new Error('More than one Android phone is connected by USB. Select the intended phone before retrying.');

    // With wireless-only devices, prefer one uniquely identified by an existing mapping.
    const mapped = [];
    for (const candidate of connected) {
      if (await hasReverseMapping(candidate.id)) mapped.push(candidate);
    }
    if (mapped.length === 1) return mapped[0];
    if (mapped.length > 1) throw new Error('More than one Android phone has this tunnel. Select the intended phone before retrying.');

    throw new Error('More than one Android phone is connected. Disconnect the extra phones or set IPA_ADB_SERIAL to the intended target, then retry.');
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

  async function linkOllama(preferredSerial) {
    return withSelectedTarget(async () => {
      await runSelected(['forward', `tcp:${ollamaLocalPort}`, `tcp:${ollamaDevicePort}`]);
      const { stdout = '' } = await runSelected(['forward', '--list']);
      const linked = stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${ollamaLocalPort} tcp:${ollamaDevicePort}`));
      if (!linked) throw new Error('The phone Ollama tunnel could not be verified. No model connection was confirmed.');
      return { linked: true, localPort: ollamaLocalPort, devicePort: ollamaDevicePort, endpoint: `http://127.0.0.1:${ollamaLocalPort}`, message: `Ollama is forwarded from the selected phone. In Intelligence → Models, use endpoint http://127.0.0.1:${ollamaLocalPort}. The phone must have its Ollama API running on port ${ollamaDevicePort}.` };
    }, preferredSerial);
  }

  async function unlinkOllama(preferredSerial) {
    return withSelectedTarget(async () => {
      const { stdout = '' } = await runSelected(['forward', '--list']);
      const existing = stdout.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${ollamaLocalPort} tcp:${ollamaDevicePort}`));
      if (!existing) return { linked: false, localPort: ollamaLocalPort, message: 'No phone Ollama tunnel was found.' };
      await runSelected(['forward', '--remove', `tcp:${ollamaLocalPort}`]);
      const after = await runSelected(['forward', '--list']);
      const linked = String(after.stdout || '').split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${ollamaLocalPort} tcp:${ollamaDevicePort}`));
      return { linked, localPort: ollamaLocalPort, message: linked ? 'The phone Ollama tunnel is still present.' : 'Phone Ollama tunnel removed.' };
    }, preferredSerial);
  }

  return { link, unlink, linkOllama, unlinkOllama };
}

module.exports = { createAndroidTunnelService };
