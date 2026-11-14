const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createStatusService, defaultRunAdb } = require('./services/status-service');
const { createDeviceInfoService } = require('./services/device-info-service');
const { createAdbTargetService } = require('./services/adb-target-service');
const { createEntertainmentService } = require('./services/entertainment-service');
const { createMemoryStore } = require('./core/memory-store');
const { createTaskService } = require('./core/task-service');
const { createMissionService } = require('./core/mission-service');
const { createAutomationService } = require('./core/automation-service');
const { createStudyService } = require('./core/study-service');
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
const { createKnowledgeGraph } = require('./core/knowledge-graph');
const { createAgentRegistry } = require('./core/agent-registry');
const { createPairingService } = require('./core/pairing-service');
const { createLanguageVocabulary } = require('./core/language-vocabulary');
const { createDeviceMesh } = require('./core/device-mesh');
const { createContextHandoff } = require('./core/context-handoff');
const { createNewsService } = require('./services/news-service');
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

function createApplication({ port = Number.parseInt(process.env.IPA_PORT || `${DEFAULT_PORT}`, 10), projectRoot = PROJECT_ROOT, dataRoot = path.resolve(process.env.IPA_DATA_DIR || path.join(projectRoot, 'var')), memoryPassphrase = process.env.IPA_MEMORY_PASSPHRASE, authPin = process.env.IPA_PIN, runAdb, fetchImpl, now } = {}) {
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
  const studyService = createStudyService({ filePath: path.join(dataRoot, 'state', 'study.json'), ...(now ? { now } : {}) });
  const permissionPolicy = createPermissionPolicy();
  const modelRouter = createModelRouter();
  const knowledgeBase = createKnowledgeBase();
  const resourceReader = () => getResourceSnapshot({ projectRoot });
  const resourceManager = createResourceManagerService({ projectRoot, adbTargetService });
  const systemDoctor = createSystemDoctor({ projectRoot, dataRoot, memoryEncryptionConfigured: memoryStore.isEncryptionConfigured(), getResourceManagerSnapshot: () => resourceManager.getSnapshot(), adbTargetService, ...(now ? { now } : {}) });
  const deviceCapabilityManager = createDeviceCapabilityManager({ ...(now ? { now } : {}) });
  const visionSessionService = createVisionSessionService({ capabilityManager: deviceCapabilityManager, ...(now ? { now } : {}) });
  const gameAgent = createGameAgent({ capabilityManager: deviceCapabilityManager, visionSessionService, resourceReader });
  const entertainmentService = createEntertainmentService({ fetchImpl: typeof fetchImpl === 'function' ? fetchImpl : (typeof fetch === 'function' ? fetch : undefined) });
  const { createAdbAutoConnect } = require('./services/adb-auto-connect');
  const autoConnect = createAdbAutoConnect({ runAdb: (args) => adbTargetService.run(args), port, log: () => {}, onChange: (result) => eventBus.publish('device', 'Android auto-connect state updated.', result) });
  const newsService = createNewsService({ fetchImpl: typeof fetchImpl === 'function' ? fetchImpl : (typeof fetch === 'function' ? fetch : undefined) });
  const knowledgeGraph = createKnowledgeGraph({ filePath: path.join(dataRoot, 'state', 'knowledge-graph.json'), ...(now ? { now } : {}) });
  const agentRegistry = createAgentRegistry({ filePath: path.join(dataRoot, 'state', 'agents.json'), ...(now ? { now } : {}) });
  const pairingService = createPairingService({ filePath: path.join(dataRoot, 'state', 'pairings.json'), ...(now ? { now } : {}) });
  const languageVocabulary = createLanguageVocabulary({ filePath: path.join(dataRoot, 'state', 'vocabulary.json'), ...(now ? { now } : {}) });
  const deviceMesh = createDeviceMesh({ filePath: path.join(dataRoot, 'state', 'device-mesh.json'), ...(now ? { now } : {}) });
  const contextHandoff = createContextHandoff({ filePath: path.join(dataRoot, 'state', 'context-handoff.json'), ...(now ? { now } : {}) });
  // Ensure this device is represented in the mesh.
  if (!deviceMesh.get('ipa-laptop')) {
    deviceMesh.register({ id: 'ipa-laptop', name: 'IPA Laptop (this device)', type: 'laptop', platform: 'windows', connectionType: 'local', trust: 'trusted-local', status: 'active', capabilities: ['system.resources', 'storage.read', 'network.status'] });
  } else {
    deviceMesh.update('ipa-laptop', { name: 'IPA Laptop (this device)', status: 'active', connectionType: 'local', trust: 'trusted-local' });
  }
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
        // Reflect discovered Android node in device mesh (best-effort, no raw identifiers exposed).
        const meshEntry = {
          id: 'android-node',
          name: selection?.label || 'Android node',
          type: 'android',
          platform: 'android',
          connectionType: selection?.transport || 'unknown',
          status: selection ? 'connected' : (devices.length ? 'discovered' : 'offline'),
          trust: 'unverified',
          capabilities: ['status.read', 'device.info.read'],
        };
        if (!deviceMesh.get('android-node')) deviceMesh.register(meshEntry);
        else deviceMesh.update('android-node', meshEntry);
        sendJson(response, 200, { devices, selection }); return;
      }
      if (request.method === 'GET' && pathname === '/api/adb/selection') { permissionPolicy.assert('device.info.read'); sendJson(response, 200, { selection: adbTargetService.selection() }); return; }
      if (request.method === 'POST' && pathname === '/api/adb/select') {
        permissionPolicy.assert('device.info.read');
        const { id } = await readBody(request);
        const selection = adbTargetService.select(id);
        deviceCapabilityManager.update('android-node', { trust: 'unverified', connection: 'online', capabilities: [] });
        if (!deviceMesh.get('android-node')) deviceMesh.register({ id: 'android-node', name: selection?.label || 'Android node', type: 'android', platform: 'android', connectionType: selection?.transport || 'unknown', status: 'connected', trust: 'unverified', capabilities: ['status.read', 'device.info.read'] });
        else deviceMesh.update('android-node', { name: selection?.label || 'Android node', connectionType: selection?.transport || 'unknown', status: 'connected', trust: 'unverified' });
        sendJson(response, 200, { selection }); return;
      }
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
      if (request.method === 'GET' && pathname === '/api/entertainment/search') { permissionPolicy.assert('entertainment.read'); const results = await entertainmentService.search({ query: requestUrl.searchParams.get('q') || '', kind: requestUrl.searchParams.get('kind') || 'all', limit: requestUrl.searchParams.get('limit') || 12 }); sendJson(response, 200, results); return; }
      // Knowledge graph
      if (request.method === 'GET' && pathname === '/api/knowledge-graph/nodes') { permissionPolicy.assert('knowledge.graph.read'); sendJson(response, 200, { nodes: knowledgeGraph.listNodes({ type: requestUrl.searchParams.get('type') || undefined, query: requestUrl.searchParams.get('q') || undefined }) }); return; }
      if (request.method === 'POST' && pathname === '/api/knowledge-graph/nodes') { permissionPolicy.assert('knowledge.graph.write'); const node = knowledgeGraph.addNode(await readBody(request)); sendJson(response, 201, { node }); return; }
      const kgNodeMatch = pathname.match(/^\/api\/knowledge-graph\/nodes\/([a-f0-9-]{36})$/i);
      if (kgNodeMatch && request.method === 'PUT') { permissionPolicy.assert('knowledge.graph.write'); const node = knowledgeGraph.updateNode(kgNodeMatch[1], await readBody(request)); if (!node) { sendJson(response, 404, { error: 'Node not found.' }); return; } sendJson(response, 200, { node }); return; }
      if (kgNodeMatch && request.method === 'DELETE') { permissionPolicy.assert('knowledge.graph.write'); const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation required.' }); return; } const removed = knowledgeGraph.removeNode(kgNodeMatch[1]); sendJson(response, removed ? 200 : 404, removed ? { deleted: true } : { error: 'Node not found.' }); return; }
      if (request.method === 'GET' && pathname === '/api/knowledge-graph/edges') { permissionPolicy.assert('knowledge.graph.read'); sendJson(response, 200, { edges: knowledgeGraph.listEdges({ from: requestUrl.searchParams.get('from') || undefined, to: requestUrl.searchParams.get('to') || undefined, relation: requestUrl.searchParams.get('relation') || undefined }) }); return; }
      if (request.method === 'POST' && pathname === '/api/knowledge-graph/edges') { permissionPolicy.assert('knowledge.graph.write'); const edge = knowledgeGraph.addEdge(await readBody(request)); if (!edge) { sendJson(response, 400, { error: 'Both endpoint nodes must exist.' }); return; } sendJson(response, 201, { edge }); return; }
      if (request.method === 'GET' && pathname === '/api/knowledge-graph/stats') { permissionPolicy.assert('knowledge.graph.read'); sendJson(response, 200, knowledgeGraph.stats()); return; }
      if (request.method === 'GET' && pathname === '/api/knowledge-graph/neighbors') { permissionPolicy.assert('knowledge.graph.read'); const id = requestUrl.searchParams.get('id'); sendJson(response, 200, { nodes: id ? knowledgeGraph.neighbors(id, Number(requestUrl.searchParams.get('depth') || 1)) : [] }); return; }

      // Agents
      if (request.method === 'GET' && pathname === '/api/agents') { permissionPolicy.assert('agent.read'); sendJson(response, 200, { agents: agentRegistry.list(), tasks: agentRegistry.listTasks() }); return; }
      if (request.method === 'POST' && pathname === '/api/agents/delegate') { permissionPolicy.assert('agent.read'); const body = await readBody(request); const task = agentRegistry.delegate(body); if (!task) { sendJson(response, 404, { error: 'Agent not found or disabled.' }); return; } sendJson(response, 201, { task }); return; }
      if (request.method === 'POST' && pathname === '/api/agents/complete') { permissionPolicy.assert('agent.read'); const body = await readBody(request); const task = agentRegistry.completeTask(body.taskId, body.result); if (!task) { sendJson(response, 404, { error: 'Task not found.' }); return; } sendJson(response, 200, { task }); return; }

      // Pairing library
      if (request.method === 'GET' && pathname === '/api/pairing') { permissionPolicy.assert('pairing.read'); sendJson(response, 200, { pairings: pairingService.list() }); return; }
      if (request.method === 'POST' && pathname === '/api/pairing') { permissionPolicy.assert('pairing.write'); const record = pairingService.create(await readBody(request)); sendJson(response, 201, { pairing: record }); return; }
      const pairingMatch = pathname.match(/^\/api\/pairing\/([a-f0-9-]{36})$/i);
      if (pairingMatch && request.method === 'GET') { permissionPolicy.assert('pairing.read'); const record = pairingService.get(pairingMatch[1]); if (!record) { sendJson(response, 404, { error: 'Pairing not found.' }); return; } sendJson(response, 200, { pairing: record }); return; }
      if (pairingMatch && request.method === 'POST' && requestUrl.searchParams.get('action') === 'revoke') { permissionPolicy.assert('pairing.write'); const record = pairingService.revoke(pairingMatch[1]); if (!record) { sendJson(response, 404, { error: 'Pairing not found.' }); return; } sendJson(response, 200, { pairing: record }); return; }
      if (pairingMatch && request.method === 'POST' && requestUrl.searchParams.get('action') === 'regenerate') { permissionPolicy.assert('pairing.write'); const record = pairingService.regenerate(pairingMatch[1]); if (!record) { sendJson(response, 404, { error: 'Pairing not found.' }); return; } sendJson(response, 200, { pairing: record }); return; }
      if (pairingMatch && request.method === 'DELETE') { permissionPolicy.assert('pairing.write'); const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation required.' }); return; } const removed = pairingService.remove(pairingMatch[1]); sendJson(response, removed ? 200 : 404, removed ? { deleted: true } : { error: 'Pairing not found.' }); return; }
      if (request.method === 'POST' && pathname === '/api/pairing/resolve') { permissionPolicy.assert('pairing.read'); const body = await readBody(request); const record = pairingService.getByCode(body.code); if (!record || pairingService.isExpired(record)) { sendJson(response, 404, { error: 'Pairing code is invalid or expired.' }); return; } pairingService.markUsed(record.id); sendJson(response, 200, { pairing: record }); return; }

      // Vocabulary
      if (request.method === 'GET' && pathname === '/api/vocabulary') { permissionPolicy.assert('vocabulary.read'); sendJson(response, 200, { entries: languageVocabulary.list({ status: requestUrl.searchParams.get('status') || undefined, query: requestUrl.searchParams.get('q') || undefined }) }); return; }
      if (request.method === 'POST' && pathname === '/api/vocabulary') { permissionPolicy.assert('vocabulary.write'); const entry = languageVocabulary.add(await readBody(request)); sendJson(response, 201, { entry }); return; }
      const vocabMatch = pathname.match(/^\/api\/vocabulary\/([^/]+)$/i);
      if (vocabMatch && request.method === 'PATCH') { permissionPolicy.assert('vocabulary.write'); const entry = languageVocabulary.update(vocabMatch[1], await readBody(request)); if (!entry) { sendJson(response, 404, { error: 'Entry not found.' }); return; } sendJson(response, 200, { entry }); return; }
      if (vocabMatch && request.method === 'DELETE') { permissionPolicy.assert('vocabulary.write'); const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation required.' }); return; } const removed = languageVocabulary.remove(vocabMatch[1]); sendJson(response, removed ? 200 : 404, removed ? { deleted: true } : { error: 'Entry not found.' }); return; }
      if (request.method === 'POST' && pathname === '/api/vocabulary/approve') { permissionPolicy.assert('vocabulary.write'); const body = await readBody(request); const entry = languageVocabulary.approve(body.id); if (!entry) { sendJson(response, 404, { error: 'Entry not found.' }); return; } sendJson(response, 200, { entry }); return; }

      // News
      if (request.method === 'GET' && pathname === '/api/news') { permissionPolicy.assert('news.read'); const result = await newsService.headlines({ category: requestUrl.searchParams.get('category') || undefined, limit: requestUrl.searchParams.get('limit') || 20 }); sendJson(response, 200, result); return; }

      // Device mesh
      if (request.method === 'GET' && pathname === '/api/device-mesh') { permissionPolicy.assert('device.mesh.read'); sendJson(response, 200, { devices: deviceMesh.list(), topology: deviceMesh.topology() }); return; }
      if (request.method === 'POST' && pathname === '/api/device-mesh/register') { permissionPolicy.assert('device.mesh.write'); const device = deviceMesh.register(await readBody(request)); sendJson(response, 201, { device }); return; }
      const meshMatch = pathname.match(/^\/api\/device-mesh\/([^/]+)$/i);
      if (meshMatch && request.method === 'PATCH') { permissionPolicy.assert('device.mesh.write'); const device = deviceMesh.update(meshMatch[1], await readBody(request)); if (!device) { sendJson(response, 404, { error: 'Device not found.' }); return; } sendJson(response, 200, { device }); return; }

      // Media discovery (approved folders)
      if (request.method === 'GET' && pathname === '/api/media/discover') { permissionPolicy.assert('media.read'); const rootPath = requestUrl.searchParams.get('path'); const mediaExts = new Set(['.mp3', '.wav', '.flac', '.m4a', '.mp4', '.mkv', '.avi', '.mov', '.webm']); const result = await resourceManager.listDirectory(rootPath, 'name'); const media = (result.entries || []).filter((e) => e.type === 'file' && mediaExts.has(String(e.name).toLowerCase().slice(String(e.name).lastIndexOf('.')))); sendJson(response, 200, { root: result.root, media, note: 'Media discovery reads metadata only; no files are changed.' }); return; }

      // Context handoff
      if (request.method === 'GET' && pathname === '/api/context/handoff') { permissionPolicy.assert('context.handoff.read'); sendJson(response, 200, { bundles: contextHandoff.list({ toDevice: requestUrl.searchParams.get('toDevice') || undefined }) }); return; }
      if (request.method === 'POST' && pathname === '/api/context/handoff') { permissionPolicy.assert('context.handoff.write'); const bundle = contextHandoff.create(await readBody(request)); sendJson(response, 201, { bundle }); return; }
      const handoffMatch = pathname.match(/^\/api\/context\/handoff\/([^/]+)$/i);
      if (handoffMatch && request.method === 'GET') { permissionPolicy.assert('context.handoff.read'); const bundle = contextHandoff.get(handoffMatch[1]); if (!bundle) { sendJson(response, 404, { error: 'Bundle not found.' }); return; } sendJson(response, 200, { bundle }); return; }
      if (handoffMatch && request.method === 'POST' && requestUrl.searchParams.get('action') === 'consume') { permissionPolicy.assert('context.handoff.write'); const bundle = contextHandoff.consume(handoffMatch[1]); if (!bundle) { sendJson(response, 404, { error: 'Bundle not found.' }); return; } sendJson(response, 200, { bundle }); return; }

      if (request.method === 'GET' && pathname === '/api/adb/auto-connect') { permissionPolicy.assert('device.info.read'); sendJson(response, 200, autoConnect.status()); return; }
      if (request.method === 'POST' && pathname === '/api/adb/auto-connect') { permissionPolicy.assert('device.info.read'); const body = await readBody(request); if (body.wirelessEndpoint) { autoConnect.setWirelessEndpoint(body.wirelessEndpoint); try { const fs = require('node:fs'); const path = require('node:path'); const dir = path.join(dataRoot, 'state'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'adb-wireless.json'), JSON.stringify({ endpoint: body.wirelessEndpoint })); } catch { /* best effort */ } } if (body.action === 'start') autoConnect.start(); if (body.action === 'stop') autoConnect.stop(); const result = await autoConnect.tick(); sendJson(response, 200, { ...result, status: autoConnect.status() }); return; }

      if (request.method === 'GET' && pathname === '/api/tasks') { sendJson(response, 200, { tasks: await taskService.list() }); return; }
      if (request.method === 'GET' && pathname === '/api/study') { sendJson(response, 200, await studyService.list()); return; }
      if (request.method === 'POST' && pathname === '/api/study/cards') { const card = await studyService.create(await readBody(request)); eventBus.publish('study.card', 'A study card was created.'); await auditLog.write('study.card.create', 'A study card was created.', { cardId: card.id }); sendJson(response, 201, { card }); return; }
      const studyReviewMatch = pathname.match(/^\/api\/study\/cards\/([a-f0-9-]{36})\/review$/i);
      if (studyReviewMatch && request.method === 'PATCH') { const body = await readBody(request); const card = await studyService.review(studyReviewMatch[1], body.rating); await auditLog.write('study.card.review', 'A study card review was recorded.', { cardId: card.id, rating: body.rating }); sendJson(response, 200, { card }); return; }
      const studyCardMatch = pathname.match(/^\/api\/study\/cards\/([a-f0-9-]{36})$/i);
      if (studyCardMatch && request.method === 'DELETE') { const body = await readBody(request); if (body.confirm !== true) { sendJson(response, 400, { error: 'Explicit confirmation is required before deleting a study card.' }); return; } await studyService.remove(studyCardMatch[1]); await auditLog.write('study.card.delete', 'A study card was explicitly deleted.', { cardId: studyCardMatch[1] }); sendJson(response, 200, { deleted: true }); return; }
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
  return { server, auth, services: { statusService, deviceInfoService, adbTargetService, deviceCapabilityManager, visionSessionService, gameAgent, resourceManager, systemDoctor, memoryStore, taskService, studyService, missionService, automationService, eventBus, auditLog, permissionPolicy, modelRouter, knowledgeBase, core, knowledgeGraph, agentRegistry, pairingService, languageVocabulary, deviceMesh, newsService, entertainmentService, autoConnect } };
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
    const autoConnect = application.services.autoConnect;
    // Load persisted wireless endpoint
    const fs = require('node:fs');
    const epFile = require('node:path').join(application.dataRoot || '.', 'state', 'adb-wireless.json');
    try {
      const data = JSON.parse(fs.readFileSync(epFile, 'utf8'));
      if (data.endpoint) autoConnect.setWirelessEndpoint(data.endpoint);
    } catch { /* no persisted endpoint */ }
    if (process.env.IPA_ADB_WIRELESS) autoConnect.setWirelessEndpoint(process.env.IPA_ADB_WIRELESS);
    autoConnect.start();
  });
  const stop = () => application.server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

module.exports = { createApplication, describeListenError, listenApplication, readBody };
