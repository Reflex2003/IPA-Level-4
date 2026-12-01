(() => {
  const page = document.querySelector('#view-models');
  if (!page) return;
  const nav = document.querySelector('.nav-list');
  if (nav) {
    const buttons = [...nav.querySelectorAll('.nav-item')];
    const groups = [
      ['Intelligence', ['chat', 'memory', 'study', 'knowledge', 'knowledge-graph', 'models', 'agents', 'news']],
      ['Devices & Connectivity', ['devices', 'device-mesh', 'pairing', 'security', 'handoff', 'device-bridge', 'compute']],
      ['Media & Entertainment', ['entertainment', 'media']],
      ['Automation & Monitoring', ['missions', 'tasks', 'automation', 'plugins']],
      ['System', ['resource-manager', 'system-doctor', 'project-zero', 'diagnostics']],
      ['Security & Access', ['access-permissions', 'settings']],
    ];
    const byView = new Map(buttons.map((button) => [button.dataset.view, button])); nav.replaceChildren();
    if (byView.has('dashboard')) nav.append(byView.get('dashboard'));
    for (const [name, views] of groups) {
      const details = document.createElement('details'); details.className = 'nav-category';
      if (name === 'Intelligence') details.open = true;
      const summary = document.createElement('summary'); summary.textContent = name; details.append(summary);
      const items = document.createElement('div'); items.className = 'nav-category-items';
      for (const view of views) if (byView.has(view)) items.append(byView.get(view));
      details.append(items); if (items.children.length) nav.append(details);
    }
  }
  page.innerHTML = `
    <div class="section-intro"><p class="eyebrow">INTELLIGENCE</p><h2>AI models</h2><p>Connect a local model or an AI service. IPA keeps your key private and never displays it again.</p></div>
    <div class="panel"><div class="panel-heading"><div><p class="eyebrow">CONNECTED MODELS</p><h2>Your models</h2></div><button id="refresh-models" class="button button--quiet">Refresh</button></div><p id="model-probe" class="form-note">Choose Test connection to check a model.</p><div id="model-list" class="record-list empty-state">No models configured.</div></div>
    <div class="panel"><div class="panel-heading"><div><p class="eyebrow">PHONE MODEL · USB</p><h2>Use phone Qwen on laptop</h2></div></div><p>Start Ollama on the phone, connect USB, and approve Android’s debugging prompt. IPA uses a private USB relay.</p><div class="record-actions"><button id="ollama-usb-link" class="button button--quiet" type="button">Connect phone model</button><button id="ollama-usb-unlink" class="button button--quiet" type="button">Disconnect</button></div><p id="ollama-usb-status" class="form-note" aria-live="polite"></p></div>
    <div class="panel"><div class="panel-heading"><div><p class="eyebrow">ADD A MODEL</p><h2>Connect AI</h2></div><button id="discover-models" class="button button--quiet" type="button">Find models</button></div>
      <form id="model-form" class="stack-form"><label>Connection method<select name="provider" id="model-provider"><option value="ollama">Ollama · phone or laptop</option><option value="openrouter">OpenRouter · 7 popular models</option><option value="openai">OpenAI API</option><option value="gemini">Google Gemini API</option><option value="deepseek">DeepSeek API</option></select></label>
        <label>Model<select id="provider-model-choice" aria-label="Choose a model"><option value="">Auto-connect or find models</option></select><input name="modelId" id="provider-model-id" maxlength="160" list="discovered-model-ids" placeholder="Optional · choose or type a model"></label><datalist id="discovered-model-ids"></datalist>
        <label id="model-api-key-row">Secret key <span class="required-mark">· required for this connection</span><input name="apiKey" id="model-api-key" type="password" autocomplete="new-password" placeholder="Paste your secret key"></label>
        <details class="advanced-options"><summary>Connection details</summary><label>Display name<input name="name" maxlength="100" placeholder="Optional · IPA will name it automatically"></label><input type="hidden" name="id"><label>Model address<input name="endpoint" id="model-endpoint" type="url" placeholder="Optional · use provider default"></label></details>
        <details class="advanced-options"><summary>More options</summary><label>Use this model for<select name="task"><option value="general">General questions</option><option value="coding">Coding</option><option value="research">Research</option><option value="reasoning">Reasoning</option><option value="device">Device help</option><option value="automation">Automation</option><option value="lightweight">Quick tasks</option></select></label><label>Model type<select name="modelType"><option value="chat">Chat</option><option value="vision">Vision model</option><option value="multimodal">Multimodal</option><option value="embedding">Embeddings</option></select></label><label>Context length<input name="contextLength" type="number" min="0" max="2000000" value="0"></label><div class="checkbox-grid"><label class="checkbox-label"><input name="enabled" type="checkbox" checked> Enabled</label><label class="checkbox-label"><input name="isDefault" type="checkbox"> Use by default</label><label class="checkbox-label" id="ollama-lan-row"><input name="allowInsecureLan" type="checkbox"> Allow unencrypted private Wi-Fi</label></div></details>
        <p class="tiny muted">Cloud providers receive a message only when you choose them and allow it. Never share a secret key with anyone.</p><button class="button button--primary">Save model</button><p id="model-form-status" class="form-note"></p>
      </form>
    </div><div class="panel"><div class="panel-heading"><div><p class="eyebrow">PHASE 6 · RUN DIRECTLY (FILE-PICK)</p><h2>Run a model directly in this browser</h2></div></div><p class="muted">Pick a .gguf file from this laptop (for example Qwen3-1.7B Q4_K_M). The file is kept in this browser's IndexedDB so it survives reloads, and loaded with wllama (llama.cpp WASM) in a worker — no Ollama needed, and the model never leaves this browser. <strong>UNVERIFIED:</strong> this loading code has not been tested in a live browser here, so it may fail; on any failure IPA falls back to laptop Ollama with a plain message. There is no download-to-browser option — file-pick only, as Ian chose.</p><label class="button button--quiet file-button">Pick a .gguf file<input id="direct-gguf-file" type="file" accept=".gguf" hidden></label><div class="button-row"><button id="direct-gguf-load" class="button button--primary" type="button">Load picked model</button><button id="direct-gguf-forget" class="button button--quiet" type="button">Forget saved model</button></div><p id="direct-gguf-status" class="form-note">No GGUF file picked yet. Small models only (1–2B) — a big model may be too slow or fail in this browser.</p></div><div class="panel"><div class="panel-heading"><div><p class="eyebrow">TASK ROUTING</p><h2>Preferred models</h2></div></div><div id="model-routes" class="record-list empty-state">No task routes set.</div></div>`;

  const chatMode = document.querySelector('#chat-mode');
  if (chatMode) {
    chatMode.innerHTML = '<option value="model-search">Selected model + Search (Gemini only)</option><option value="model-chat">Selected model · no Search</option><option value="local">Local IPA Commands</option>';
    const picker = document.createElement('select'); picker.id = 'model-choice'; picker.setAttribute('aria-label', 'Selected model');
    const label = document.createElement('label'); label.className = 'tiny muted'; label.htmlFor = 'model-choice'; label.textContent = 'Model';
    const consentLabel = document.createElement('label'); consentLabel.className = 'checkbox-label'; consentLabel.htmlFor = 'allow-remote-model'; consentLabel.textContent = 'Allow this message to be sent to a cloud model';
    const consent = document.createElement('input'); consent.type = 'checkbox'; consent.id = 'allow-remote-model'; consentLabel.prepend(consent);
    const memoryLabel = document.createElement('label'); memoryLabel.className = 'checkbox-label'; memoryLabel.htmlFor = 'include-memory-context'; memoryLabel.textContent = 'Include relevant saved memory for this message';
    const memory = document.createElement('input'); memory.type = 'checkbox'; memory.id = 'include-memory-context'; memoryLabel.prepend(memory);
    chatMode.parentElement.append(label, picker, consentLabel, memoryLabel);
    chatMode.value = 'local';
    picker.addEventListener('change', () => { consent.checked = false; });
  }
  const themeSelect = document.querySelector('#theme-select');
  if (themeSelect) themeSelect.innerHTML = '<option value="forest">Forest · default</option><option value="arctic">Arctic</option><option value="graphite">Graphite</option><option value="amoled">AMOLED</option><option value="nyumbani">Nyumbani · Safari</option><option value="mombasa">Mombasa · Coast</option><option value="nairobi">Nairobi Night</option><option value="maasai">Maasai Red</option><option value="coffee">Coffee</option><option value="galaxy">Midnight Galaxy</option><option value="greengold">Green &amp; Gold</option><option value="lakesunset">Lake Sunset</option>';

  const csrf = async () => {
    const response = await fetch('/api/session', { cache: 'no-store' }); const data = await response.json();
    if (!response.ok || !data.authenticated || !data.csrfToken) { const login = document.querySelector('#login-screen'); if (login) login.hidden = false; throw new Error('Sign in to continue. Your current work is still here.'); }
    return data.csrfToken;
  };
  async function request(url, options = {}) {
    const headers = { ...(options.body ? { 'Content-Type': 'application/json', 'X-IPA-Token': await csrf() } : {}), ...(options.headers || {}) };
    const response = await fetch(url, { ...options, headers, ...(options.body ? { body: JSON.stringify(options.body) } : {}) });
    const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`); return data;
  }
  document.querySelector('#ollama-usb-link').addEventListener('click', async () => {
    const status = document.querySelector('#ollama-usb-status'); status.textContent = 'Connecting over the approved USB debugging link…';
    try {
      const result = await request('/api/adb/ollama/link', { method: 'POST', body: {} });
      const form = document.querySelector('#model-form'); form.elements.provider.value = 'ollama'; form.elements.endpoint.value = result.endpoint;
      if (!form.elements.modelId.value) form.elements.modelId.value = 'qwen3:4b';
      if (!form.elements.name.value) form.elements.name.value = 'Qwen3:4b on phone';
      document.querySelector('#model-provider').dispatchEvent(new Event('change'));
      status.textContent = `${result.message} Address added to the model form. Save it, then test the connection.`;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) { status.textContent = error.message; }
  });
  document.querySelector('#ollama-usb-unlink').addEventListener('click', async () => {
    const status = document.querySelector('#ollama-usb-status'); status.textContent = 'Disconnecting…';
    try { const result = await request('/api/adb/ollama/unlink', { method: 'POST', body: {} }); status.textContent = result.message; }
    catch (error) { status.textContent = error.message; }
  });
  const text = (tag, value, className) => { const el = document.createElement(tag); if (className) el.className = className; el.textContent = value || ''; return el; };
  let models = [];
  const providerChoices = document.querySelector('#provider-model-choice');
  providerChoices?.addEventListener('change', () => { if (providerChoices.value) document.querySelector('#provider-model-id').value = providerChoices.value; });
  async function refresh() {
    const data = await request('/api/model-manager/models'); models = data.models;
    const root = document.querySelector('#model-list'); root.replaceChildren(); root.classList.toggle('empty-state', !models.length);
    if (!models.length) root.textContent = 'No models yet. Add Ollama, OpenAI, or Gemini above.';
    for (const model of models) {
      const card = text('article', '', 'record-card');
      const head = text('div', '', 'record-heading'); head.append(text('strong', model.name), text('span', model.status, 'state-pill'));
      card.append(head, text('p', `${model.provider} · ${model.modelId} · ${model.enabled ? 'enabled' : 'disabled'}${data.defaultModelId === model.id ? ' · default' : ''}`, 'muted'), text('p', `Context ${model.contextLength || 'unknown'} · ${model.capabilities.join(', ')} · secret key ${model.secretConfigured ? 'saved' : 'not set'}`, 'tiny muted'));
      const actions = text('div', '', 'record-actions');
      const action = (label, run, kind = 'button--quiet') => { const button = text('button', label, `button ${kind}`); button.type = 'button'; button.addEventListener('click', async () => { try { await run(model); await refresh(); } catch (error) { alert(error.message); } }); actions.append(button); };
      action('Test connection', async () => { const result = await request(`/api/model-manager/models/${encodeURIComponent(model.id)}/test`, { method: 'POST', body: {} }); alert(result.message); });
      action('Make default', () => request(`/api/model-manager/models/${encodeURIComponent(model.id)}/default`, { method: 'POST', body: {} }));
      action(model.enabled ? 'Disable' : 'Enable', () => request(`/api/model-manager/models/${encodeURIComponent(model.id)}`, { method: 'PATCH', body: { enabled: !model.enabled } }));
      action('Edit', () => edit(model));
      action('Remove', async () => { if (confirm(`Remove ${model.name}?`)) await request(`/api/model-manager/models/${encodeURIComponent(model.id)}`, { method: 'DELETE', body: {} }); }, 'button--danger');
      card.append(actions); root.append(card);
    }
    const picker = document.querySelector('#model-choice'); if (picker) {
      const previous = picker.value; picker.replaceChildren(); picker.append(text('option', models.length ? 'Choose a model' : 'Add a model first')); picker.firstChild.value = '';
      for (const model of models.filter((item) => item.enabled)) { const option = text('option', `${model.name} · ${model.provider}`); option.value = model.id; picker.append(option); }
      picker.value = models.some((item) => item.id === previous && item.enabled) ? previous : (data.defaultModelId || '');
    }
    const routes = document.querySelector('#model-routes'); routes.replaceChildren(); routes.classList.toggle('empty-state', !Object.keys(data.taskRoutes).length);
    for (const [task, modelId] of Object.entries(data.taskRoutes)) routes.append(text('p', `${task}: ${models.find((item) => item.id === modelId)?.name || modelId}`));
  }
  function edit(model) {
    const form = document.querySelector('#model-form'); for (const [key, value] of Object.entries(model)) { const input = form.elements.namedItem(key); if (!input || key === 'apiKey') continue; if (input.type === 'checkbox') input.checked = Boolean(value); else if (typeof value === 'string' || typeof value === 'number') input.value = value; }
    form.dataset.editId = model.id; document.querySelector('#model-form-status').textContent = 'Editing model. Leave the secret key blank to keep the current key.'; form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.querySelector('#model-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget; const raw = new FormData(form);
    const body = Object.fromEntries(raw.entries());
    for (const key of ['reasoning', 'vision', 'toolCalling', 'streaming', 'enabled', 'isDefault', 'allowInsecureLan']) { const control = form.elements.namedItem(key); if (control?.type === 'checkbox') body[key] = control.checked; }
    if (body.provider === 'deepseek' && !body.modelId) { body.modelId = 'deepseek-chat'; body.name = body.name || 'DeepSeek · deepseek-chat'; document.querySelector('#provider-model-id').value = body.modelId; }
    if (!body.id) body.id = `${body.provider}-${body.modelId}`.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
    body.contextLength = Number(body.contextLength); const editId = form.dataset.editId; const key = editId ? 'PATCH' : 'POST'; const path = editId ? `/api/model-manager/models/${encodeURIComponent(editId)}` : '/api/model-manager/models';
    try {
      const needsKey = body.provider !== 'ollama';
      if (needsKey && !body.apiKey && !form.dataset.editId) throw new Error('Add the secret key marked as required for this provider.');
      if (!body.modelId) {
        document.querySelector('#model-form-status').textContent = needsKey ? 'Finding the best available model for this secret key…' : 'Checking models installed in Ollama…';
        const found = await request('/api/model-manager/discover', { method: 'POST', body: { provider: body.provider, endpoint: body.endpoint, apiKey: body.apiKey } });
        const candidates = found.models || [];
        const selected = body.provider === 'openrouter' ? candidates[0] : candidates.find((item) => /^(gpt-|gemini-)/i.test(item.id) && !/(image|audio|transcrib|embedding|realtime)/i.test(item.id)) || candidates[0];
        if (!selected) throw new Error('No chat model was found. Choose a model from the list or type its exact model ID.');
        body.modelId = selected.id; body.name = body.name || selected.name || `${body.provider} · ${selected.id}`;
        document.querySelector('#provider-model-id').value = body.modelId;
      }
      body.name = body.name || `${body.provider} · ${body.modelId}`;
      const { model } = await request(path, { method: key, body });
      if (body.task) await request('/api/model-manager/task-route', { method: 'POST', body: { task: body.task, modelId: model.id } });
      document.querySelector('#model-form-status').textContent = 'Saved. Connecting and checking the model…';
      await request(`/api/model-manager/models/${encodeURIComponent(model.id)}/test`, { method: 'POST', body: {} });
      form.reset(); delete form.dataset.editId; document.querySelector('#model-form-status').textContent = 'Connected. Ask IPA can use this model now.'; await refresh();
    }
    catch (error) { document.querySelector('#model-form-status').textContent = error.message; }
  });
  document.querySelector('#discover-models').addEventListener('click', async () => {
    const form = document.querySelector('#model-form'); const body = { provider: form.elements.provider.value, endpoint: form.elements.endpoint.value, apiKey: form.elements.apiKey.value };
    try { const result = await request('/api/model-manager/discover', { method: 'POST', body }); const list = document.querySelector('#discovered-model-ids'); list.replaceChildren(); providerChoices?.replaceChildren(new Option('Choose a found model', '')); result.models.forEach((model) => { const option = document.createElement('option'); option.value = model.id; option.label = model.name; list.append(option); providerChoices?.add(new Option(model.name || model.id, model.id)); }); document.querySelector('#model-form-status').textContent = `${result.models.length} models found. Choose one or type its name.`; }
    catch (error) { document.querySelector('#model-form-status').textContent = error.message; }
  });
  document.querySelector('#model-provider').addEventListener('change', (event) => { const local = event.target.value === 'ollama'; const key = document.querySelector('#model-api-key'); document.querySelector('#ollama-lan-row').hidden = !local; document.querySelector('#model-api-key-row').hidden = local; key.required = !local; document.querySelector('#model-endpoint').placeholder = local ? 'Ollama address · default is this device' : 'Leave blank to use the provider default'; key.placeholder = local ? 'Not needed for Ollama' : 'Required · paste your secret key'; document.querySelector('#provider-model-id').required = false; });
  document.querySelector('#model-provider').dispatchEvent(new Event('change'));
  document.querySelector('#refresh-models').addEventListener('click', () => refresh().catch((error) => { document.querySelector('#model-probe').textContent = error.message; }));
  refresh().catch((error) => { document.querySelector('#model-probe').textContent = error.message; });

  // Phase 6 web (UNVERIFIED — no live browser test here, CDN may be blocked
  // in this sandbox): file-pick ONLY, cached in IndexedDB, loaded via wllama
  // (llama.cpp WASM) in a worker. Any failure falls back to laptop Ollama
  // with a plain message. There is no download-to-browser option.
  const DIRECT_DB = 'ipa-direct-gguf'; const DIRECT_STORE = 'models'; let directFile = null; let directWllama = null;
  function directDb() { return new Promise((resolve, reject) => { const req = indexedDB.open(DIRECT_DB, 1); req.onupgradeneeded = () => req.result.createObjectStore(DIRECT_STORE); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); }); }
  async function directDbPut(record) { const db = await directDb(); return new Promise((resolve, reject) => { const tx = db.transaction(DIRECT_STORE, 'readwrite'); tx.objectStore(DIRECT_STORE).put(record, 'picked'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); }
  async function directDbGet() { const db = await directDb(); return new Promise((resolve, reject) => { const req = db.transaction(DIRECT_STORE).objectStore(DIRECT_STORE).get('picked'); req.onsuccess = () => resolve(req.result || null); req.onerror = () => reject(req.error); }); }
  async function directDbClear() { const db = await directDb(); return new Promise((resolve, reject) => { const tx = db.transaction(DIRECT_STORE, 'readwrite'); tx.objectStore(DIRECT_STORE).delete('picked'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); }
  function directStatus(text) { const el = document.querySelector('#direct-gguf-status'); if (el) el.textContent = text; }
  document.querySelector('#direct-gguf-file')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!/\.gguf$/i.test(file.name)) { directStatus('That is not a .gguf file. Pick a GGUF model file.'); return; }
    try { await directDbPut({ name: file.name, size: file.size, blob: file, savedAt: new Date().toISOString() }); directFile = file; directStatus(`Saved ${file.name} (${(file.size / 1024 / 1024).toFixed(0)} MB) in this browser. Tap "Load picked model" to run it — UNVERIFIED, it may fail and fall back to Ollama.`); }
    catch (error) { directStatus(`Could not save that file in this browser: ${error.message}`); }
  });
  document.querySelector('#direct-gguf-load')?.addEventListener('click', async () => {
    directStatus('Loading the picked model… (UNVERIFIED — not tested in a live browser here.)');
    try {
      let record = directFile ? { name: directFile.name, size: directFile.size, blob: directFile } : await directDbGet();
      if (!record?.blob) { directStatus('No GGUF file picked yet. Pick a .gguf file first.'); return; }
      if (record.size > 3 * 1024 ** 3) { directStatus('That file is over 3 GB — too big for this browser. Pick a 1–2B model instead, and use laptop Ollama for now.'); return; }
      const mod = await import('https://cdn.jsdelivr.net/npm/@wllama/wllama/+esm');
      const Wllama = mod.Wllama || mod.default;
      if (typeof Wllama !== 'function') throw new Error('wllama did not load from the CDN.');
      directWllama = new Wllama({ 'single-thread': true });
      const file = record.blob instanceof File ? record.blob : new File([record.blob], record.name || 'model.gguf');
      if (typeof directWllama.loadModel === 'function') await directWllama.loadModel([file]);
      else if (typeof directWllama.loadModelFromUrl === 'function') await directWllama.loadModelFromUrl(URL.createObjectURL(file));
      else throw new Error('This wllama version has no file-load method IPA knows how to call.');
      window.IPA_DIRECT_MODEL = { name: record.name, engine: directWllama, note: 'UNVERIFIED direct load — not tested in a live browser here.' };
      directStatus(`Loaded ${record.name} directly in this browser (UNVERIFIED). Ask IPA can use it from the Models view; if it fails, IPA falls back to laptop Ollama.`);
    } catch (error) { directWllama = null; window.IPA_DIRECT_MODEL = null; directStatus(`That model could not open in this browser — using laptop Ollama instead. (${error.message || 'wllama failed to load.'})`); }
  });
  document.querySelector('#direct-gguf-forget')?.addEventListener('click', async () => { directFile = null; directWllama = null; window.IPA_DIRECT_MODEL = null; try { await directDbClear(); } catch { /* nothing saved */ } directStatus('Saved model forgotten. Pick a .gguf file again to run one directly.'); });
  directDbGet().then((record) => { if (record?.name) directStatus(`Saved model: ${record.name} (${(record.size / 1024 / 1024).toFixed(0)} MB). Tap "Load picked model" to run it — UNVERIFIED.`); }).catch(() => { /* IndexedDB unavailable — file-pick still works for one session */ });
  window.IPA_MODEL_MANAGER = { refresh, request };
})();
