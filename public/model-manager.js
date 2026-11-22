(() => {
  const page = document.querySelector('#view-models');
  if (!page) return;
  const nav = document.querySelector('.nav-list');
  if (nav) {
    const buttons = [...nav.querySelectorAll('.nav-item')];
    const groups = [
      ['Intelligence', ['chat', 'memory', 'study', 'knowledge', 'knowledge-graph', 'models', 'agents', 'news']],
      ['Devices', ['devices', 'device-mesh', 'pairing', 'handoff', 'device-bridge', 'compute']],
      ['Media', ['entertainment', 'media']],
      ['Automation', ['missions', 'tasks', 'automation']],
      ['System', ['resource-manager', 'system-doctor', 'plugins', 'project-zero', 'diagnostics']],
      ['Security', ['security', 'access-permissions', 'settings']],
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
    <div class="section-intro"><p class="eyebrow">INTELLIGENCE · MODEL MANAGER</p><h2>Models</h2><p>One registry for local Ollama models and approved API providers. Secrets are protected for this Windows user and never returned to the browser.</p></div>
    <div class="panel"><div class="panel-heading"><div><p class="eyebrow">AVAILABLE BRAINS</p><h2>Configured models</h2></div><button id="refresh-models" class="button button--quiet">Refresh</button></div><p id="model-probe" class="form-note">Availability checks run only when you choose Test connection.</p><div id="model-list" class="record-list empty-state">No models configured.</div></div>
    <div class="panel"><div class="panel-heading"><div><p class="eyebrow">PHONE MODEL · USB</p><h2>Connect Ollama on your phone</h2></div></div><p>Start Ollama on the phone with its API listening on device port 11434, connect USB, and approve Android’s debugging prompt. IPA forwards it only through this laptop’s localhost.</p><div class="record-actions"><button id="ollama-usb-link" class="button button--quiet" type="button">Connect phone Ollama over USB</button><button id="ollama-usb-unlink" class="button button--quiet" type="button">Disconnect phone Ollama</button></div><p id="ollama-usb-status" class="form-note" aria-live="polite"></p></div>
    <div class="panel"><div class="panel-heading"><div><p class="eyebrow">ADD MODEL</p><h2>Connect a model</h2></div><button id="discover-models" class="button button--quiet" type="button">Discover provider models</button></div>
      <form id="model-form" class="stack-form"><label>Provider<select name="provider" id="model-provider"><option value="ollama">Ollama · local</option><option value="openai">OpenAI API</option><option value="gemini">Google Gemini API</option></select></label>
        <label>Display name<input name="name" required maxlength="100" placeholder="Qwen3:4b on Spark 50"></label><label>IPA model ID<input name="id" required maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" placeholder="qwen3-spark"></label><label>Provider model ID<input name="modelId" id="provider-model-id" required maxlength="160" list="discovered-model-ids" placeholder="qwen3:4b"></label><datalist id="discovered-model-ids"></datalist>
        <label>Endpoint / base URL<input name="endpoint" id="model-endpoint" type="url" placeholder="Ollama defaults to this device; API providers use secure defaults"></label><label>API key<input name="apiKey" id="model-api-key" type="password" autocomplete="new-password" placeholder="Saved securely; leave blank to keep current key"></label>
        <label>Model type<select name="modelType"><option value="chat">Chat</option><option value="vision">Vision</option><option value="multimodal">Multimodal</option><option value="embedding">Embeddings</option></select></label><label>Context length<input name="contextLength" type="number" min="0" max="2000000" value="0"></label>
        <label>Task route<select name="task"><option value="general">General</option><option value="coding">Coding</option><option value="research">Research</option><option value="reasoning">Reasoning</option><option value="vision">Vision</option><option value="device">Device help</option><option value="automation">Automation</option><option value="lightweight">Lightweight</option></select></label>
        <div class="checkbox-grid"><label class="checkbox-label"><input name="reasoning" type="checkbox"> Reasoning metadata</label><label class="checkbox-label"><input name="vision" type="checkbox"> Vision metadata (image input not available)</label><label class="checkbox-label"><input name="toolCalling" type="checkbox"> Tool calling metadata</label><label class="checkbox-label"><input name="streaming" type="checkbox"> Streaming metadata</label><label class="checkbox-label"><input name="enabled" type="checkbox" checked> Enabled</label><label class="checkbox-label"><input name="isDefault" type="checkbox"> Make default</label><label class="checkbox-label" id="ollama-lan-row"><input name="allowInsecureLan" type="checkbox"> Trust this private-LAN Ollama endpoint over HTTP</label></div>
        <p class="tiny muted">Cloud chat sends your message and recent context to the selected provider. Local commands remain local. Ollama over Wi-Fi uses unencrypted HTTP; configure it only on a trusted private network. Vision, streaming, embeddings, and tool calling are recorded as provider metadata but are not implemented by the current chat adapters.</p><button class="button button--primary">Save model</button><p id="model-form-status" class="form-note"></p>
      </form>
    </div><div class="panel"><div class="panel-heading"><div><p class="eyebrow">TASK ROUTING</p><h2>Preferred models</h2></div></div><div id="model-routes" class="record-list empty-state">No task routes set.</div></div>`;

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
  if (themeSelect) themeSelect.innerHTML = '<option value="forest">Forest · default</option><option value="arctic">Arctic</option><option value="graphite">Graphite</option><option value="amoled">AMOLED</option>';

  const csrf = async () => {
    const response = await fetch('/api/session', { cache: 'no-store' }); const data = await response.json();
    if (!response.ok || !data.authenticated || !data.csrfToken) throw new Error('Sign in to manage models.');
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
      status.textContent = `${result.message} Endpoint added to the model form. Save it, then test the connection.`;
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
  async function refresh() {
    const data = await request('/api/model-manager/models'); models = data.models;
    const root = document.querySelector('#model-list'); root.replaceChildren(); root.classList.toggle('empty-state', !models.length);
    if (!models.length) root.textContent = 'No models yet. Add Ollama, OpenAI, or Gemini above.';
    for (const model of models) {
      const card = text('article', '', 'record-card');
      const head = text('div', '', 'record-heading'); head.append(text('strong', model.name), text('span', model.status, 'state-pill'));
      card.append(head, text('p', `${model.provider} · ${model.modelId} · ${model.enabled ? 'enabled' : 'disabled'}${data.defaultModelId === model.id ? ' · default' : ''}`, 'muted'), text('p', `Context ${model.contextLength || 'unknown'} · ${model.capabilities.join(', ')} · API key ${model.secretConfigured ? 'saved' : 'not set'}`, 'tiny muted'));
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
    form.dataset.editId = model.id; document.querySelector('#model-form-status').textContent = 'Editing model. Leave API key blank to keep the current key.'; form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.querySelector('#model-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget; const raw = new FormData(form);
    const body = Object.fromEntries(raw.entries()); for (const key of ['reasoning', 'vision', 'toolCalling', 'streaming', 'enabled', 'isDefault', 'allowInsecureLan']) body[key] = form.elements.namedItem(key).checked;
    body.contextLength = Number(body.contextLength); const editId = form.dataset.editId; const key = editId ? 'PATCH' : 'POST'; const path = editId ? `/api/model-manager/models/${encodeURIComponent(editId)}` : '/api/model-manager/models';
    try { const { model } = await request(path, { method: key, body }); if (body.task) await request('/api/model-manager/task-route', { method: 'POST', body: { task: body.task, modelId: model.id } }); form.reset(); delete form.dataset.editId; document.querySelector('#model-form-status').textContent = 'Model configuration saved.'; await refresh(); }
    catch (error) { document.querySelector('#model-form-status').textContent = error.message; }
  });
  document.querySelector('#discover-models').addEventListener('click', async () => {
    const form = document.querySelector('#model-form'); const body = { provider: form.elements.provider.value, endpoint: form.elements.endpoint.value, apiKey: form.elements.apiKey.value };
    try { const result = await request('/api/model-manager/discover', { method: 'POST', body }); const list = document.querySelector('#discovered-model-ids'); list.replaceChildren(); result.models.forEach((model) => { const option = document.createElement('option'); option.value = model.id; option.label = model.name; list.append(option); }); document.querySelector('#model-form-status').textContent = `${result.models.length} provider model(s) found.`; }
    catch (error) { document.querySelector('#model-form-status').textContent = error.message; }
  });
  document.querySelector('#model-provider').addEventListener('change', (event) => { const local = event.target.value === 'ollama'; document.querySelector('#ollama-lan-row').hidden = !local; document.querySelector('#model-api-key').required = false; });
  document.querySelector('#model-provider').dispatchEvent(new Event('change'));
  document.querySelector('#refresh-models').addEventListener('click', () => refresh().catch((error) => { document.querySelector('#model-probe').textContent = error.message; }));
  refresh().catch((error) => { document.querySelector('#model-probe').textContent = error.message; });
  window.IPA_MODEL_MANAGER = { refresh, request };
})();
