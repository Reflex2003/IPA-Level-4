const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createStatusService, defaultRunAdb } = require('./services/status-service');
const { createDeviceInfoService } = require('./services/device-info-service');
const { createAdbTargetService } = require('./services/adb-target-service');
const { createMemoryStore } = require('./core/memory-store');
const { createTaskService } = require('./core/task-service');
const { createMissionService } = require('./core/mission-service');
const { createAutomationService } = require('./core/automation-service');
const { createEventBus } = require('./core/event-bus');
const { createAuditLog } = require('./core/audit-log');
const { createPermissionPolicy } = require('./core/permission-policy');
const { createModelRouter } = require('./core/model-router');
const { createKnowledgeBase } = require('./core/knowledge-base');
const { listPlugins } = require('./core/plugin-registry');
const { getResourceSnapshot } = require('./core/resource-governor');
const { createResourceManagerService } = require('./core/resource-manager');
const { createSystemDoctor } = require('./core/system-doctor');
const { createIpaCore } = require('./core/ipa-core');
const { createLocalAuth } = require('./core/local-auth');
const { createDeviceCapabilityManager } = require('./core/device-capability-manager');
const { createVisionSessionService } = require('./core/vision-session-service');
const { createGameAgent } = require('./core/game-agent');
const featureRegistry = require('../configs/feature-registry.json');

const DEFAULT_PORT = 3114;
const HOST = '127.0.0.1';
const PUBLIC_ROOT = path.join(__dirname, '..', 'public');
const PROJECT_ROOT = path.resolve(__dirname, '..');
const MAX_BODY_BYTES = 128 * 1024;
const contentTypes = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8' };

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Request body is too large.'), { statusCode: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Request body must be valid JSON.'), { statusCode: 400 }); }
}

function describeListenError(error, host, port) {
  if (error?.code === 'EADDRINUSE') return `IPA is already using http://${host}:${port}. Keep using the open IPA window, or stop the existing IPA process before starting another.`;
  return `IPA could not start: ${error?.message || 'unknown server error'}`;
}

function listenApplication(application, { host = HOST, port = DEFAULT_PORT, onError = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const handleStartError = (error) => {
      application.server.removeListener('listening', handleListening);
      onError(error);
      reject(error);
    };
    const handleListening = () => {
      application.server.removeListener('error', handleStartError);
      application.server.on('error', onError);
      resolve();
    };
    application.server.once('error', handleStartError);
    application.server.once('listening', handleListening);
    application.server.listen(port, host);
  });
}

function createApplication({ port = Number.parseInt(process.env.IPA_PORT || `${DEFAULT_PORT}`, 10), projectRoot = PROJECT_ROOT, dataRoot = path.resolve(process.env.IPA_DATA_DIR || path.join(projectRoot, 'var')), memoryPassphrase = process.env.IPA_MEMORY_PASSPHRASE, authPin = process.env.IPA_PIN, runAdb, now } = {}) {
  const adbTargetService = createAdbTargetService({ runAdb: runAdb ? (args) => runAdb(...args) : defaultRunAdb, ...(now ? { now } : {}) });
  const statusService = createStatusService({ runAdb: () => adbTargetService.run(['get-state']), ...(now ? { now } : {}) });
  const deviceInfoService = createDeviceInfoService({ runAdb: (args) => adbTargetService.run(args), ...(now ? { now } : {}) });
  const eventBus = createEventBus({ ...(now ? { now } : {}) });
  const auditLog = createAuditLog({ filePath: path.join(dataRoot, 'logs', 'audit.jsonl') });
  const auth = createLocalAuth({ filePath: path.join(dataRoot, 'state', 'auth.json'), ...(authPin ? { configuredPin: authPin } : {}), ...(now ? { now: () => now().getTime() } : {}) });
  const memoryStore = createMemoryStore({ filePath: path.join(dataRoot, 'state', 'memory.json'), ...(memoryPassphrase ? { secret: memoryPassphrase } : {}), ...(now ? { now } : {}) });
  const taskService = createTaskService({ filePath: path.join(dataRoot, 'state', 'tasks.json'), ...(now ? { now } : {}) });
  const missionService = createMissionService({ filePath: path.join(dataRoot, 'state', 'missions.json'), ...(now ? { now } : {}) });
  const automationService = createAutomationService({ filePath: path.join(dataRoot, 'state', 'reminders.json'), ...(now ? { now } : {}) });
  const permissionPolicy = createPermissionPolicy();
  const modelRouter = createModelRouter();
  const knowledgeBase = createKnowledgeBase();
  const resourceReader = () => getResourceSnapshot({ projectRoot });
  const resourceManager = createResourceManagerService({ projectRoot, adbTargetService });
  const systemDoctor = createSystemDoctor({ projectRoot, dataRoot, memoryEncryptionConfigured: memoryStore.isEncryptionConfigured(), getResourceManagerSnapshot: () => resourceManager.getSnapshot(), adbTargetService, ...(now ? { now } : {}) });
  const deviceCapabilityManager = createDeviceCapabilityManager({ ...(now ? { now } : {}) });
  const visionSessionService = createVisionSessionService({ capabilityManager: deviceCapabilityManager, ...(now ? { now } : {}) });
  const gameAgent = createGameAgent({ capabilityManager: deviceCapabilityManager, visionSessionService, resourceReader });
  const core = createIpaCore({ statusService, deviceInfoService, adbTargetService, memoryStore, taskService, resourceReader, eventBus, auditLog });

  async function serveStatic(pathname, response) {
    const decoded = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const filePath = path.resolve(PUBLIC_ROOT, `.${decoded}`);
    const relative = path.relative(PUBLIC_ROOT, filePath);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) { sendJson(response, 403, { error: 'Forbidden' }); return; }
    try {
      const content = await fs.readFile(filePath);
      response.writeHead(200, { 'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      response.end(content);
    } catch (error) { sendJson(response, error.code === 'ENOENT' ? 404 : 500, { error: error.code === 'ENOENT' ? 'Not found' : 'Unable to read local resource.' }); }
  }

  const server = http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    const remote = request.socket.remoteAddress;
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) { sendJson(response, 403, { error: 'Loopback access only.' }); return; }
    const host = request.headers.host || '';
    if (!new RegExp(`^(127\\.0\\.0\\.1|localhost):${port}$`, 'i').test(host)) { sendJson(response, 421, { error: 'Use the local IPA address shown in the terminal.' }); return; }

    let requestUrl;
    try { requestUrl = new URL(request.url, `http://${host}`); }
    catch { sendJson(response, 400, { error: 'Invalid request URL.' }); return; }

    const writeMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
    if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) { sendJson(response, 405, { error: 'Method not allowed.' }); return; }
    try {
      const pathname = requestUrl.pathname;
      if (pathname === '/api/session' && request.method === 'GET') {
        const sessionId = (request.headers.cookie || '').match(/(?:^|;\s*)ipa_session=([a-zA-Z0-9_-]+)/)?.[1];
        const currentSession = auth.session(sessionId);
        sendJson(response, 200, { authenticated: Boolean(currentSession), csrfToken: currentSession?.csrfToken || null, memoryEncryptionConfigured: memoryStore.isEncryptionConfigured() }); return;
      }
      if (pathname === '/api/login' && request.method === 'POST') {
        if (request.headers.origin !== `http://${host}`) { sendJson(response, 403, { error: 'Login must come from the local IPA page.' }); return; }
        const body = await readBody(request);
        try {
          const result = auth.login(body.pin);
          response.setHeader('Set-Cookie', auth.cookie(result.id));
          sendJson(response, 200, { authenticated: true, csrfToken: result.csrfToken, memoryEncryptionConfigured: memoryStore.isEncryptionConfigured() });
        } catch (error) {
          await auditLog.write('auth.failure', 'Local sign-in failed.').catch(() => {});
          throw error;
        }
        return;
      }
      if (pathname.startsWith('/api/')) {
        const sessionId = (request.headers.cookie || '').match(/(?:^|;\s*)ipa_session=([a-zA-Z0-9_-]+)/)?.[1];
        const currentSession = auth.session(sessionId);
        if (!currentSession) { sendJson(response, 401, { error: 'Sign in to the local Control Centre first.' }); return; }
        if (writeMethod && (request.headers.origin !== `http://${host}` || request.headers['x-ipa-token'] !== currentSession.csrfToken)) { sendJson(response, 403, { error: 'The local session token or origin check failed. Reload the page and try again.' }); return; }
        if (pathname === '/api/logout' && request.method === 'POST') { auth.logout(sessionId); response.setHeader('Set-Cookie', auth.cookie('', 0)); sendJson(response, 200, { loggedOut: true }); return; }
      }
      if (request.method === 'GET' && pathname === '/api/health') { sendJson(response, 200, { state: 'available', version: require('../package.json').version, node: process.version, uptimeSeconds: Math.floor(process.uptime()) }); return; }
      if (request.method === 'GET' && pathname === '/api/overview') {
        const [resources, tasks, reminders, recentEvents, recentAudit, models, status] = await Promise.all([resourceReader(), taskService.list(), automationService.list(), Promise.resolve(eventBus.list().slice(0, 12)), auditLog.list(20), Promise.resolve(modelRouter.list()), Promise.resolve(statusService.initialStatus())]);
        sendJson(response, 200, { status, resources, tasks, reminders, events: recentEvents, audit: recentAudit, models, capabilities: permissionPolicy.list() }); return;
      }
      if (request.method === 'GET' && pathname === '/api/status') { permissionPolicy.assert('status.read'); if (!adbTargetService.selection()) { sendJson(response, 409, { error: 'First choose your phone using Find connected devices.' }); return; } sendJson(response, 200, await statusService.checkDevice()); return; }
      if (request.method === 'GET' && pathname === '/api/adb/devices') {
        permissionPolicy.assert('device.info.read');
        const previous = adbTargetService.selection();
        const devices = await adbTargetService.discover();
        const selection = adbTargetService.selection();
        if (selection) deviceCapabilityManager.update('android-node', { trust: 'unverified', connection: 'online', capabilities: [] });
        else if (previous) deviceCapabilityManager.update('android-node', { trust: 'unverified', connection: 'offline', capabilities: [] });
        sendJson(response, 200, { devices, selection }); return;
      }
      if (request.method === 'GET' && pathname === '/api/adb/selection') { permissionPolicy.assert('device.info.read'); sendJson(response, 200, { selection: adbTargetService.selection() }); return; }
      if (request.method === 'POST' && pathname === '/api/adb/select') { permissionPolicy.assert('device.info.read'); const { id } = await readBody(request); const selection = adbTargetService.select(id); deviceCapabilityManager.update('android-node', { trust: 'unverified', connection: 'online', capabilities: [] }); sendJson(response, 200, { selection }); return; }
      if (request.method === 'GET' && pathname === '/api/device-capabilities') { permissionPolicy.assert('device.capabilities.read'); sendJson(response, 200, { devices: deviceCapabilityManager.list(), selection: 'Only trusted, online devices with reported and authorized capabilities can be selected.' }); return; }
      if (request.method === 'GET' && pathname === '/api/vision') { permissionPolicy.assert('vision.status.read'); sendJson(response, 200, { ...visionSessionService.status(), sessions: await visionSessionService.list() }); return; }
      if (request.method === 'GET' && pathname === '/api/game-agent') { permissionPolicy.assert('game.status.read'); sendJson(response, 200, gameAgent.status()); return; }
      if (request.method === 'GET' && pathname === '/api/features') { permissionPolicy.assert('features.status.read'); sendJson(response, 200, featureRegistry); return; }
      if (request.method === 'GET' && pathname === '/api/device-info') { permissionPolicy.assert('device.info.read'); if (!adbTargetService.selection()) { sendJson(response, 409, { error: 'First choose your phone using Find connected devices.' }); return; } sendJson(response, 200, await deviceInfoService.checkDeviceInfo()); return; }
      if (request.method === 'GET' && pathname === '/api/resources') { sendJson(response, 200, await resourceReader()); return; }
      if (request.method === 'GET' && pathname === '/api/resource-manager') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await resourceManager.getSnapshot()); return; }
      if (request.method === 'GET' && pathname === '/api/resource-manager/android') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await resourceManager.checkAndroidResources()); return; }
      if (request.method === 'GET' && pathname === '/api/resource-manager/storage-roots') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await resourceManager.getStorageRoots()); return; }
      if (request.method === 'GET' && pathname === '/api/resource-manager/storage') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await resourceManager.listDirectory(requestUrl.searchParams.get('path'), requestUrl.searchParams.get('sort') || 'name')); return; }
      if (request.method === 'GET' && pathname === '/api/resource-manager/large-files') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await resourceManager.scanFiles(requestUrl.searchParams.get('path'), { thresholdBytes: Number(requestUrl.searchParams.get('thresholdBytes') || 100 * 1024 ** 2), mode: 'large' })); return; }
      if (request.method === 'GET' && pathname === '/api/resource-manager/duplicates') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await resourceManager.scanFiles(requestUrl.searchParams.get('path'), { mode: 'duplicates' })); return; }
      if (request.method === 'GET' && pathname === '/api/system-doctor') { permissionPolicy.assert('system.inspect'); sendJson(response, 200, await systemDoctor.run()); return; }
      if (request.method === 'GET' && pathname === '/api/capabilities') { sendJson(response, 200, { capabilities: permissionPolicy.list() }); return; }
      if (request.method === 'GET' && pathname === '/api/events') { sendJson(response, 200, { events: eventBus.list(), audit: await auditLog.list(100) }); return; }
      if (request.method === 'GET' && pathname === '/api/models') { sendJson(response, 200, { models: modelRouter.list(), localEndpoint: await modelRouter.probeLocal() }); return; }
      if (request.method === 'GET' && pathname === '/api/knowledge') { sendJson(response, 200, { entries: knowledgeBase.list(requestUrl.searchParams.get('q') || '') }); return; }
      if (request.method === 'GET' && pathname === '/api/plugins') { sendJson(response, 200, { plugins: listPlugins() }); return; }
      if (request.method === 'GET' && pathname === '/api/memory') { permissionPolicy.assert('memory.read'); sendJson(response, 200, { entries: await memoryStore.list({ query: requestUrl.searchParams.get('q') || '', category: requestUrl.searchParams.get('category') || undefined }), encryptionConfigured: memoryStore.isEncryptionConfigured() }); return; }
      if (request.method === 'POST' && pathname === '/api/memory') {
        permissionPolicy.assert('memory.write'); const body = await readBody(request); const entry = await memoryStore.create(body);
        eventBus.publish('memory', 'A memory was explicitly saved.', { category: entry.category }); await auditLog.write('memory.create', 'Explicit memory saved.', { category: entry.category }); sendJson(response, 201, { entry }); return;
      }
      if (request.method === 'GET' && pathname === '/api/memory/export') { sendJson(response, 200, await memoryStore.exportData()); return; }
      if (request.method === 'POST' && pathname === '/api/memory/import') { const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation is required before replacing local memory.' }); return; } const count = await memoryStore.importData({ version: body.version, entries: body.entries }); await auditLog.write('memory.import', 'Memory import completed.', { count }); sendJson(response, 200, { imported: count }); return; }
      const memoryMatch = pathname.match(/^\/api\/memory\/([a-f0-9-]{36})$/i);
      if (memoryMatch && request.method === 'PUT') { const entry = await memoryStore.update(memoryMatch[1], await readBody(request)); if (!entry) { sendJson(response, 404, { error: 'Memory not found.' }); return; } await auditLog.write('memory.update', 'Memory updated.', { id: entry.id, category: entry.category }); sendJson(response, 200, { entry }); return; }
      if (memoryMatch && request.method === 'DELETE') { const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation is required before forgetting a memory.' }); return; } const removed = await memoryStore.remove(memoryMatch[1]); if (!removed) { sendJson(response, 404, { error: 'Memory not found.' }); return; } await auditLog.write('memory.delete', 'Memory explicitly deleted.'); sendJson(response, 200, { deleted: true }); return; }
      if (request.method === 'GET' && pathname === '/api/tasks') { sendJson(response, 200, { tasks: await taskService.list() }); return; }
      if (request.method === 'GET' && pathname === '/api/missions') { permissionPolicy.assert('mission.read'); sendJson(response, 200, { missions: await missionService.list() }); return; }
      if (request.method === 'POST' && pathname === '/api/missions') { permissionPolicy.assert('mission.write'); const mission = await missionService.create(await readBody(request)); eventBus.publish('mission', 'A plan-only mission was created.', { missionId: mission.id }); await auditLog.write('mission.create', 'Plan-only mission created.', { missionId: mission.id }); sendJson(response, 201, { mission }); return; }
      const missionMatch = pathname.match(/^\/api\/missions\/([a-f0-9-]{36})$/i);
      if (missionMatch && request.method === 'PATCH') { permissionPolicy.assert('mission.write'); const mission = await missionService.update(missionMatch[1], await readBody(request)); if (!mission) { sendJson(response, 404, { error: 'Mission not found.' }); return; } await auditLog.write('mission.checkpoint', 'Mission checkpoint saved.', { missionId: mission.id, status: mission.status }); sendJson(response, 200, { mission }); return; }
      if (request.method === 'POST' && pathname === '/api/tasks') { const task = await taskService.create(await readBody(request)); eventBus.publish('task', 'A task was added.', { taskId: task.id }); await auditLog.write('task.create', 'Task added.', { taskId: task.id }); sendJson(response, 201, { task }); return; }
      const taskMatch = pathname.match(/^\/api\/tasks\/([a-f0-9-]{36})$/i);
      if (taskMatch && request.method === 'PATCH') { const task = await taskService.update(taskMatch[1], await readBody(request)); if (!task) { sendJson(response, 404, { error: 'Task not found.' }); return; } await auditLog.write('task.update', 'Task updated.', { taskId: task.id, status: task.status }); sendJson(response, 200, { task }); return; }
      if (taskMatch && request.method === 'DELETE') { const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation is required before deleting a task.' }); return; } const removed = await taskService.remove(taskMatch[1]); if (!removed) { sendJson(response, 404, { error: 'Task not found.' }); return; } await auditLog.write('task.delete', 'Task explicitly deleted.'); sendJson(response, 200, { deleted: true }); return; }
      if (request.method === 'GET' && pathname === '/api/reminders') { sendJson(response, 200, { reminders: await automationService.list() }); return; }
      if (request.method === 'POST' && pathname === '/api/reminders') { const reminder = await automationService.create(await readBody(request)); eventBus.publish('reminder', 'A local reminder was scheduled.', { reminderId: reminder.id }); await auditLog.write('reminder.create', 'Reminder scheduled.', { reminderId: reminder.id }); sendJson(response, 201, { reminder }); return; }
      if (request.method === 'POST' && pathname === '/api/reminders/poll') { const due = await automationService.completeDue(); for (const reminder of due) eventBus.publish('reminder.due', `Reminder due: ${reminder.title}`, { reminderId: reminder.id }); sendJson(response, 200, { due }); return; }
      const reminderMatch = pathname.match(/^\/api\/reminders\/([a-f0-9-]{36})$/i);
      if (reminderMatch && request.method === 'DELETE') { const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation is required before cancelling a reminder.' }); return; } const cancelled = await automationService.cancel(reminderMatch[1]); if (!cancelled) { sendJson(response, 404, { error: 'Reminder not found or already completed.' }); return; } sendJson(response, 200, { cancelled: true }); return; }
      if (request.method === 'POST' && pathname === '/api/chat') { const body = await readBody(request); if (typeof body.message !== 'string') { sendJson(response, 400, { error: 'Message is required.' }); return; } const result = await core.handle(body.message, body.conversationId); sendJson(response, 200, result); return; }
      if (request.method === 'POST' && pathname === '/api/chat/clear') { const body = await readBody(request); core.clearConversation(body.conversationId); sendJson(response, 200, { cleared: true }); return; }
      if (request.method === 'GET' && pathname === '/api/diagnostics') {
        const [resources, tasks, memory, reminders] = await Promise.all([resourceReader(), taskService.list(), memoryStore.list(), automationService.list()]);
        sendJson(response, 200, { generatedAt: new Date().toISOString(), checks: [
          { name: 'Node runtime', state: Number(process.versions.node.split('.')[0]) >= 24 ? 'pass' : 'warning', detail: process.version },
          { name: 'Loopback binding', state: 'pass', detail: `127.0.0.1:${port}` },
          { name: 'Android bridge', state: 'pending', detail: 'Checked only when you request a device status or overview.' },
          { name: 'Local model', state: 'pending', detail: 'No model is configured; deterministic local commands remain available.' },
          { name: 'Memory encryption', state: memoryStore.isEncryptionConfigured() ? 'pass' : 'pending', detail: memoryStore.isEncryptionConfigured() ? 'Sensitive relationship entries are encrypted at rest.' : 'Sensitive memory is locked until IPA_MEMORY_PASSPHRASE is configured.' },
          { name: 'Resource policy', state: resources.policy === 'conserve' ? 'warning' : 'pass', detail: `${resources.memory.usedPercent}% memory used; policy ${resources.policy}.` },
          { name: 'Persisted records', state: 'pass', detail: `${memory.length} memory entries, ${tasks.length} tasks, ${reminders.length} reminders.` },
          { name: 'External capabilities', state: 'pending', detail: 'Cloud, web, OS control, microphone, camera, and plugin execution are disabled by default.' },
        ] }); return;
      }
      if (request.method === 'GET' || request.method === 'HEAD') { if (request.method === 'HEAD') { response.writeHead(200); response.end(); return; } await serveStatic(pathname, response); return; }
      sendJson(response, 405, { error: 'Method not allowed.' });
    } catch (error) {
      const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
      if (status === 500) await auditLog.write('error', 'A local API request failed.', { path: requestUrl.pathname }).catch(() => {});
      sendJson(response, status, { error: status === 500 ? 'The local request failed safely. Check Diagnostics for more information.' : error.message });
    }
  });
  return { server, auth, services: { statusService, deviceInfoService, adbTargetService, deviceCapabilityManager, visionSessionService, gameAgent, resourceManager, systemDoctor, memoryStore, taskService, missionService, automationService, eventBus, auditLog, permissionPolicy, modelRouter, knowledgeBase, core } };
}

if (require.main === module) {
  const port = Number.parseInt(process.env.IPA_PORT || `${DEFAULT_PORT}`, 10);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) { console.error('IPA_PORT must be a valid port from 1024 to 65535.'); process.exit(1); }
  const application = createApplication({ port });
  listenApplication(application, {
    host: HOST,
    port,
    onError: (error) => {
      console.error(describeListenError(error, HOST, port));
      process.exit(1);
    },
  }).then(() => {
    if (application.auth.firstRunPin) console.log(`IPA first-run access PIN (keep it private): ${application.auth.firstRunPin}`);
    console.log(`IPA Control Centre is available at http://${HOST}:${port}`);
  });
  const stop = () => application.server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

module.exports = { createApplication, describeListenError, listenApplication, readBody };
