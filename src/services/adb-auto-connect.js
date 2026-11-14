'use strict';

function createAdbAutoConnect({ runAdb, port = 3114, intervalMs = 15000, log = () => {}, onChange } = {}) {
  if (typeof runAdb !== 'function') throw new Error('runAdb is required');
  let timer = null;
  let wirelessEndpoint = process.env.IPA_ADB_WIRELESS || null;
  let lastStatus = { usb: false, wireless: false, reverse: false, message: 'not started' };

  async function runAdbSafe(args) {
    try { return await runAdb(args); } catch (error) { return { error }; }
  }

  async function ensureReverse(deviceArg = []) {
    const result = await runAdbSafe([...deviceArg, 'reverse', `tcp:${port}`, `tcp:${port}`]);
    if (result && !result.error) {
      lastStatus.reverse = true;
      lastStatus.message = 'reverse tunnel ready';
      return true;
    }
    lastStatus.reverse = false;
    lastStatus.message = result?.error?.message || 'reverse failed';
    return false;
  }

  async function tick() {
    // 1. USB devices
    const devicesResult = await runAdbSafe(['devices']);
    const output = devicesResult?.stdout || '';
    const usbLines = output.split(/\r?\n/).filter((line) => /\tdevice$/.test(line.trim()));
    if (usbLines.length > 0) {
      lastStatus.usb = true;
      const reverseReady = await ensureReverse([]);
      if (reverseReady) onChange?.({ usb: true, wireless: false, reverse: true, message: 'USB reverse tunnel ready' });
      return lastStatus;
    }
    lastStatus.usb = false;

    // 2. Wireless endpoint
    if (wirelessEndpoint) {
      const connectResult = await runAdbSafe(['connect', wirelessEndpoint]);
      const connectOutput = (connectResult?.stdout || '') + (connectResult?.stderr || '');
      if (/connected/i.test(connectOutput) || /already connected/i.test(connectOutput)) {
        lastStatus.wireless = true;
        const reverseReady = await ensureReverse(['-s', wirelessEndpoint]);
        if (reverseReady) onChange?.({ usb: false, wireless: true, reverse: true, message: 'Wireless ADB connected; reverse tunnel ready' });
        return lastStatus;
      }
      lastStatus.wireless = false;
    }
    lastStatus.message = 'no device available; will retry';
    return lastStatus;
  }

  function start() {
    if (timer) return;
    tick().catch(() => {});
    timer = setInterval(() => { tick().catch(() => {}); }, intervalMs);
    log('adb auto-connect started');
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function setWirelessEndpoint(endpoint) {
    wirelessEndpoint = endpoint;
  }

  function status() { return { ...lastStatus, wirelessEndpoint, intervalMs }; }

  return { start, stop, tick, setWirelessEndpoint, status };
}

module.exports = { createAdbAutoConnect };
