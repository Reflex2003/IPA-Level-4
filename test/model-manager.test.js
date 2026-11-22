const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { createApplication } = require('../src/server');
const { createModelManager } = require('../src/core/model-manager');
const { createModelAdapters } = require('../src/adapters/model-adapters');
const { createIpaCore } = require('../src/core/ipa-core');

function inMemorySecrets() {
  const values = new Map();
  return { values, async save(id, value) { values.set(id, value); }, async get(id) { return values.get(id) || ''; }, async has(id) { return values.has(id); }, async remove(id) { values.delete(id); } };
}

async function withManager(run, options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-models-'));
  const secrets = inMemorySecrets();
  const manager = createModelManager({ filePath: path.join(directory, 'models.json'), adapters: options.adapters || { async chat() { return { reply: 'ok' }; }, async test() { return { ok: true, message: 'tested' }; }, async discover() { return []; } }, secretStore: secrets });
  try { await run(manager, directory, secrets); } finally { await fs.rm(directory, { recursive: true, force: true }); }
}

test('model configurations persist without API secrets and expose only secret presence', async () => {
  await withManager(async (manager, directory, secrets) => {
    const model = await manager.add({ id: 'openai-main', name: 'OpenAI', provider: 'openai', modelId: 'gpt-example', apiKey: 'never-write-this', isDefault: true });
    assert.equal(model.secretConfigured, true);
    assert.equal(JSON.stringify(model).includes('never-write-this'), false);
    assert.equal((await fs.readFile(path.join(directory, 'models.json'), 'utf8')).includes('never-write-this'), false);
    assert.equal(secrets.values.get('openai-main'), 'never-write-this');
    assert.equal((await manager.defaultModel()), 'openai-main');
  });
});

test('routing chooses local models by default and requires explicit consent for cloud models', async () => {
  await withManager(async (manager) => {
    await manager.add({ id: 'cloud', name: 'Cloud', provider: 'openai', modelId: 'gpt-example' });
    await manager.add({ id: 'local', name: 'Qwen', provider: 'ollama', modelId: 'qwen3:4b' });
    assert.equal((await manager.route()).model.id, 'local');
    assert.equal((await manager.route({ modelId: 'cloud' })).model.id, 'local');
    assert.equal((await manager.route({ modelId: 'cloud', allowRemote: true })).model.id, 'cloud');
    await manager.setTaskRoute('coding', 'cloud');
    assert.equal((await manager.route({ task: 'coding', allowRemote: true })).model.id, 'cloud');
  });
});

test('model fallback never crosses from a local provider to a cloud provider', async () => {
  const calls = [];
  const adapters = {
    async chat(model) { calls.push(model.id); if (model.id === 'local-one') throw new Error('offline'); return { reply: 'local fallback' }; },
    async test() { return { ok: true, message: 'ok' }; }, async discover() { return []; },
  };
  await withManager(async (manager) => {
    await manager.add({ id: 'local-one', name: 'Offline Qwen', provider: 'ollama', modelId: 'qwen3:4b' });
    await manager.add({ id: 'local-two', name: 'Local backup', provider: 'ollama', modelId: 'small-model' });
    await manager.add({ id: 'cloud', name: 'Cloud', provider: 'openai', modelId: 'gpt-example' });
    const result = await manager.chat({ message: 'hello', modelId: 'local-one', fallback: true });
    assert.equal(result.reply, 'local fallback');
    assert.deepEqual(calls, ['local-one', 'local-two']);
  }, { adapters });
});

test('model metadata does not imply vision or embedding execution support', async () => {
  await withManager(async (manager) => {
    await manager.add({ id: 'vision', name: 'Vision-capable metadata', provider: 'ollama', modelId: 'qwen3:4b', vision: true, modelType: 'multimodal' });
    await manager.add({ id: 'embedding', name: 'Embedding metadata', provider: 'ollama', modelId: 'embed-example', modelType: 'embedding' });
    await assert.rejects(manager.chat({ message: 'describe this picture', task: 'vision', modelId: 'vision' }), { statusCode: 501 });
    await assert.rejects(manager.test('embedding'), { statusCode: 501 });
  });
});

test('remote Ollama over plain HTTP needs an explicit private-network trust setting', async () => {
  await withManager(async (manager) => {
    await assert.rejects(manager.add({ id: 'phone', name: 'Phone Qwen', provider: 'ollama', modelId: 'qwen3:4b', endpoint: 'http://192.168.1.20:11434' }), /explicit trust confirmation/);
    const phone = await manager.add({ id: 'phone', name: 'Phone Qwen', provider: 'ollama', modelId: 'qwen3:4b', endpoint: 'http://192.168.1.20:11434', allowInsecureLan: true });
    assert.equal(phone.endpoint, 'http://192.168.1.20:11434');
    await assert.rejects(manager.add({ id: 'bad', name: 'Bad endpoint', provider: 'ollama', modelId: 'qwen3:4b', endpoint: 'http://example.com:11434', allowInsecureLan: true }), /private-LAN address/);
  });
});

test('OpenAI adapter uses the common Responses API contract and keeps keys in the authorization header', async () => {
  let request;
  const adapters = createModelAdapters({ fetchImpl: async (url, options) => { request = { url, options }; return { ok: true, async json() { return { model: 'gpt-example', output_text: 'hello from model' }; } }; } });
  const result = await adapters.chat({ id: 'openai', provider: 'openai', modelId: 'gpt-example' }, [{ role: 'user', content: 'hello' }], { apiKey: 'secret-value' });
  assert.equal(result.reply, 'hello from model');
  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal(request.options.headers.Authorization, 'Bearer secret-value');
  assert.equal(request.options.body.includes('secret-value'), false);
});

test('Ollama adapter calls the native chat API without requiring a key', async () => {
  let request;
  const adapters = createModelAdapters({ fetchImpl: async (url, options) => { request = { url, options }; return { ok: true, async json() { return { message: { content: 'local reply' } }; } }; } });
  const result = await adapters.chat({ id: 'qwen', provider: 'ollama', modelId: 'qwen3:4b', endpoint: 'http://127.0.0.1:11434' }, [{ role: 'user', content: 'hello' }]);
  assert.equal(result.reply, 'local reply');
  assert.equal(request.url, 'http://127.0.0.1:11434/api/chat');
  assert.equal(JSON.parse(request.options.body).stream, false);
});

test('Gemini adapter uses the common provider interface and returns Search grounding sources', async () => {
  let request;
  const adapters = createModelAdapters({ fetchImpl: async (url, options) => { request = { url, options }; return { ok: true, async json() { return { candidates: [{ content: { parts: [{ text: 'verified answer' }] }, groundingMetadata: { webSearchQueries: ['example query'], groundingChunks: [{ web: { title: 'Example', uri: 'https://example.com/source' } }] } }] }; } }; } });
  const result = await adapters.chat({ id: 'gemini', provider: 'gemini', modelId: 'gemini-example' }, [{ role: 'system', content: 'IPA' }, { role: 'user', content: 'search this' }], { apiKey: 'test-key', useSearch: true });
  assert.equal(result.reply, 'verified answer');
  assert.equal(result.grounded, true);
  assert.equal(result.sources[0].url, 'https://example.com/source');
  assert.match(request.url, /generateContent$/);
  assert.equal(request.options.headers['x-goog-api-key'], 'test-key');
  assert.equal(JSON.parse(request.options.body).tools[0].googleSearch !== undefined, true);
});

test('IPA Core includes only relevant non-sensitive saved memory after per-message opt-in', async () => {
  let captured = [];
  let lists = 0;
  const core = createIpaCore({
    memoryStore: { async list() { lists += 1; return [
      { id: 'fact', key: 'Ollama model', value: 'Qwen3:4b runs on the phone' },
      { id: 'private', key: 'relationship', value: 'private detail', category: 'relationship', sensitive: true, protected: { data: 'ciphertext' } },
    ]; } },
    modelManager: { async chat(input) { captured.push(input); return { reply: 'ok', modelId: 'local' }; } },
  });
  await core.handleModel({ message: 'How is the Ollama model configured?', conversationId: 'no-memory' });
  assert.equal(lists, 0);
  assert.equal(captured[0].memoryContext, '');
  const optedIn = await core.handleModel({ message: 'How is the Ollama model configured?', conversationId: 'with-memory', includeMemory: true });
  assert.match(captured[1].memoryContext, /Qwen3:4b runs on the phone/);
  assert.doesNotMatch(captured[1].memoryContext, /private detail/);
  assert.equal(optedIn.includedMemory, true);
});

test('authenticated model chat is routed through IPA Core and keeps cloud consent explicit', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-model-api-'));
  const probe = net.createServer(); await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve)); const port = probe.address().port; await new Promise((resolve) => probe.close(resolve));
  const secretStore = inMemorySecrets();
  const modelAdapters = {
    async chat(model, messages) { return { reply: `${model.provider}:${messages.at(-1).content}`, model: model.modelId, provider: model.provider, grounded: false, sources: [] }; },
    async test() { return { ok: true, message: 'tested' }; }, async discover() { return []; },
  };
  const app = createApplication({ port, projectRoot: path.resolve(__dirname, '..'), dataRoot: directory, authPin: 'test-only-model-pin', modelAdapters, modelSecretStore: secretStore });
  try {
    await new Promise((resolve, reject) => app.server.listen(port, '127.0.0.1', (error) => error ? reject(error) : resolve()));
    const base = `http://127.0.0.1:${port}`;
    const login = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: 'test-only-model-pin' }) });
    const session = await login.json(); const cookie = login.headers.get('set-cookie').split(';', 1)[0];
    const headers = { Cookie: cookie, Origin: base, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' };
    const created = await fetch(`${base}/api/model-manager/models`, { method: 'POST', headers, body: JSON.stringify({ id: 'local-qwen', name: 'Qwen on Ollama', provider: 'ollama', modelId: 'qwen3:4b' }) });
    assert.equal(created.status, 201);
    const chat = await fetch(`${base}/api/model-manager/chat`, { method: 'POST', headers, body: JSON.stringify({ message: 'hello', modelId: 'local-qwen', conversationId: 'test-session' }) });
    assert.equal(chat.status, 200); assert.equal((await chat.json()).reply, 'ollama:hello');
    const cloud = await fetch(`${base}/api/model-manager/models`, { method: 'POST', headers, body: JSON.stringify({ id: 'cloud-model', name: 'OpenAI model', provider: 'openai', modelId: 'gpt-example', apiKey: 'private-test-key' }) });
    assert.equal(cloud.status, 201);
    const denied = await fetch(`${base}/api/model-manager/chat`, { method: 'POST', headers, body: JSON.stringify({ message: 'do not send', modelId: 'cloud-model', conversationId: 'test-session', allowRemote: false }) });
    assert.notEqual(denied.status, 200);
    assert.equal(JSON.stringify(await (await fetch(`${base}/api/model-manager/models`, { headers: { Cookie: cookie } })).json()).includes('private-test-key'), false);
  } finally { await new Promise((resolve) => app.server.close(resolve)); await fs.rm(directory, { recursive: true, force: true }); }
});
