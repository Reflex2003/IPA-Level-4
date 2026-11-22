const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { createApplication, describeListenError, listenApplication } = require('../src/server');

test('port conflict startup message explains that an IPA instance is already running', async () => {
  const port = await freePort();
  const firstDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-listen-first-'));
  const secondDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-listen-second-'));
  const first = createApplication({ port, dataRoot: firstDirectory, projectRoot: path.resolve(__dirname, '..'), authPin: 'test-only-first-pin' });
  const second = createApplication({ port, dataRoot: secondDirectory, projectRoot: path.resolve(__dirname, '..'), authPin: 'test-only-second-pin' });
  try {
    await listenApplication(first, { port });
    await assert.rejects(listenApplication(second, { port }), (error) => {
      const message = describeListenError(error, '127.0.0.1', port);
      assert.match(message, new RegExp(`already using http://127\\.0\\.0\\.1:${port}`));
      assert.match(message, /stop the existing IPA process/);
      return true;
    });
    assert.equal(second.server.listening, false);
  } finally {
    if (first.server.listening) await new Promise((resolve) => first.server.close(resolve));
    if (second.server.listening) await new Promise((resolve) => second.server.close(resolve));
    await fs.rm(firstDirectory, { recursive: true, force: true });
    await fs.rm(secondDirectory, { recursive: true, force: true });
  }
});

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

test('Control Centre enforces local sign-in, CSRF, loopback host, and request confirmations', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-server-'));
  const port = await freePort();
  const calls = [];
  let ollamaForwarded = false;
  const app = createApplication({
    port,
    projectRoot: path.resolve(__dirname, '..'),
    dataRoot: directory,
    authPin: 'test-only-pin-1234',
    memoryPassphrase: 'test-only-memory-key',
    runAdb: async (...args) => {
      calls.push(args);
      if (args[0] === 'devices') return { stdout: 'List of devices attached\nprivate-target:46281 device\n' };
      const command = args.join(' ');
      if (command.includes('forward --list')) return { stdout: ollamaForwarded ? 'private-target:46281 tcp:11435 tcp:11434\n' : '' };
      if (command.includes('forward tcp:11435 tcp:11434')) { ollamaForwarded = true; return { stdout: '' }; }
      if (command.includes('forward --remove tcp:11435')) { ollamaForwarded = false; return { stdout: '' }; }
      if (command.includes('get-state')) return { stdout: 'device\n' };
      if (command.includes('ro.product.model')) return { stdout: 'Mock Android\n' };
      if (command.includes('ro.build.version.release')) return { stdout: '16\n' };
      return { stdout: 'Filesystem 1K-blocks Used Available Use% Mounted on\n/dev/mock 100000 50000 50000 50% /data\n' };
    },
  });
  await new Promise((resolve, reject) => app.server.once('error', reject).listen(port, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${port}`;
  try {
    const locked = await fetch(`${base}/api/tasks`);
    assert.equal(locked.status, 401);
    assert.equal((await fetch(`${base}/api/study`)).status, 401, 'study data is protected by the local session');
    assert.equal(calls.length, 0, 'opening the API does not contact Android');

    const signIn = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: 'test-only-pin-1234' }) });
    assert.equal(signIn.status, 200);
    const session = await signIn.json();
    const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];

    const capabilityResponse = await fetch(`${base}/api/device-capabilities`, { headers: { Cookie: cookie } });
    assert.equal(capabilityResponse.status, 200);
    const capabilityData = await capabilityResponse.json();
    assert.equal(capabilityData.devices.find((device) => device.id === 'android-node').capabilities.find((item) => item.id === 'vision.camera').state, 'unknown');
    const visionResponse = await fetch(`${base}/api/vision`, { headers: { Cookie: cookie } });
    assert.equal((await visionResponse.json()).state, 'unavailable');
    const gameResponse = await fetch(`${base}/api/game-agent`, { headers: { Cookie: cookie } });
    assert.equal((await gameResponse.json()).state, 'foundation-only');
    const featureResponse = await fetch(`${base}/api/features`, { headers: { Cookie: cookie } });
    assert.equal(featureResponse.status, 200);
    const featureData = await featureResponse.json();
    assert.ok(featureData.features.some((feature) => feature.id === 'project-zero-usb'));
    assert.ok(featureData.features.some((feature) => feature.id === 'study-mode'));
    assert.equal(calls.length, 0, 'capability/vision/game/feature status does not contact Android');

    const networkResponse = await fetch(`${base}/api/network`, { headers: { Cookie: cookie } });
    assert.equal(networkResponse.status, 200);
    const networkStatus = await networkResponse.json();
    assert.ok(['LOCAL', 'TAILSCALE', 'CONNECTING', 'OFFLINE'].includes(networkStatus.activeTransport));
    assert.ok(Array.isArray(networkStatus.availableTransports));

    const studyList = await fetch(`${base}/api/study`, { headers: { Cookie: cookie } });
    assert.equal(studyList.status, 200);
    const studyCreate = await fetch(`${base}/api/study/cards`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: 'Biology', question: 'What is osmosis?', answer: 'Water diffusion across a selectively permeable membrane.' }) });
    assert.equal(studyCreate.status, 201);
    const studyCard = (await studyCreate.json()).card;
    const studyReview = await fetch(`${base}/api/study/cards/${studyCard.id}/review`, { method: 'PATCH', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 'got-it' }) });
    assert.equal(studyReview.status, 200);
    assert.equal((await studyReview.json()).card.correct, 1);
    const studyDeleteDenied = await fetch(`${base}/api/study/cards/${studyCard.id}`, { method: 'DELETE', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: false }) });
    assert.equal(studyDeleteDenied.status, 400);
    const studyDelete = await fetch(`${base}/api/study/cards/${studyCard.id}`, { method: 'DELETE', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
    assert.equal(studyDelete.status, 200);

    const missionList = await fetch(`${base}/api/missions`, { headers: { Cookie: cookie } });
    assert.equal(missionList.status, 200);
    const missionCreate = await fetch(`${base}/api/missions`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ goal: 'Prepare environment', steps: ['Inspect tools', 'Save result'] }) });
    assert.equal(missionCreate.status, 201);
    const createdMission = (await missionCreate.json()).mission;
    assert.equal(createdMission.mode, 'plan-only');
    const missionCheckpoint = await fetch(`${base}/api/missions/${createdMission.id}`, { method: 'PATCH', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ stepId: createdMission.steps[0].id, stepStatus: 'active' }) });
    assert.equal(missionCheckpoint.status, 200);
    assert.equal((await missionCheckpoint.json()).mission.status, 'active');

    const denied = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'No CSRF token' }) });
    assert.equal(denied.status, 403);

    const created = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Test local task' }) });
    assert.equal(created.status, 201);
    const createdTask = (await created.json()).task;
    assert.equal(createdTask.title, 'Test local task');
    const deleteWithoutConfirmation = await fetch(`${base}/api/tasks/${createdTask.id}`, { method: 'DELETE', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: false }) });
    assert.equal(deleteWithoutConfirmation.status, 400);
    const deleteConfirmed = await fetch(`${base}/api/tasks/${createdTask.id}`, { method: 'DELETE', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
    assert.equal(deleteConfirmed.status, 200);

    const wrongHostStatus = await new Promise((resolve, reject) => {
      const request = http.request({ hostname: '127.0.0.1', port, path: '/api/health', headers: { Host: `attacker.invalid:${port}` } }, (response) => { response.resume(); resolve(response.statusCode); });
      request.on('error', reject); request.end();
    });
    assert.equal(wrongHostStatus, 421);

    const traversal = await fetch(`${base}/%2e%2e%2fpackage.json`);
    assert.equal(traversal.status, 403);

    const unselectedStatus = await fetch(`${base}/api/status`, { headers: { Cookie: cookie } });
    assert.equal(unselectedStatus.status, 409);
    assert.equal(calls.length, 0, 'a device check is not run before the user chooses a target');
    const chatStatus = await fetch(`${base}/api/chat`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'check status' }) });
    assert.equal(chatStatus.status, 200);
    assert.match((await chatStatus.json()).results[0].answer, /First choose your phone/);
    assert.equal(calls.length, 0, 'chat commands also require a selected phone before contacting Android');

    const scan = await fetch(`${base}/api/adb/devices`, { headers: { Cookie: cookie } });
    assert.equal(scan.status, 200);
    const scanData = await scan.json();
    assert.equal(scanData.devices[0].model, 'Mock Android');
    assert.equal(JSON.stringify(scanData).includes('private-target'), false, 'raw ADB endpoint is not sent to the browser');
    const meshResponse = await fetch(`${base}/api/device-mesh`, { headers: { Cookie: cookie } });
    const meshData = await meshResponse.json();
    const adbMeshPhone = meshData.devices.find((device) => device.id.startsWith('android-adb-'));
    assert.equal(adbMeshPhone.currentTransport, 'Wireless ADB');
    assert.equal(JSON.stringify(meshData).includes('private-target'), false);
    const selected = await fetch(`${base}/api/adb/select`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: scanData.devices[0].id }) });
    assert.equal(selected.status, 200, await selected.clone().text());

    const phoneOllama = await fetch(`${base}/api/adb/ollama/link`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(phoneOllama.status, 200, await phoneOllama.clone().text());
    const phoneOllamaResult = await phoneOllama.json();
    assert.equal(phoneOllamaResult.endpoint, 'http://127.0.0.1:11435');
    assert.equal(JSON.stringify(phoneOllamaResult).includes('private-target'), false);
    const phoneOllamaRemove = await fetch(`${base}/api/adb/ollama/unlink`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(phoneOllamaRemove.status, 200);
    assert.equal((await phoneOllamaRemove.json()).linked, false);

    const status = await fetch(`${base}/api/status`, { headers: { Cookie: cookie } });
    assert.equal(status.status, 200);
    assert.equal((await status.json()).androidNode.state, 'available');
    const deviceInfo = await fetch(`${base}/api/device-info`, { headers: { Cookie: cookie } });
    assert.equal((await deviceInfo.json()).androidNode.model, 'Mock Android');
    assert.ok(calls.filter((args) => args.includes('forward')).length >= 5, 'phone Ollama was explicitly forwarded and removed over ADB');

    const headers = await fetch(base);
    assert.equal(headers.status, 200);
    assert.match(headers.headers.get('content-security-policy'), /default-src 'self'/);
    assert.match(await headers.text(), /IPA — Control Centre/);
    const manifest = await fetch(`${base}/manifest.webmanifest`);
    assert.equal(manifest.status, 200);
    assert.match(manifest.headers.get('content-type'), /application\/manifest\+json/);
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});
