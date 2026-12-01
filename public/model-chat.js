(() => {
  const $ = (selector) => document.querySelector(selector);
  let history = [];
  let models = [];
  let csrfToken = '';

  const make = (tag, text, className) => { const node = document.createElement(tag); node.textContent = text || ''; if (className) node.className = className; return node; };
  async function getCsrf(force = false) {
    if (csrfToken && !force) return csrfToken;
    const response = await fetch('/api/session', { cache: 'no-store' }); const session = await response.json().catch(() => ({}));
    if (!response.ok || !session.authenticated || !session.csrfToken) { $('#login-screen').hidden = false; throw new Error('Sign in to the local Control Centre first.'); }
    csrfToken = session.csrfToken; return csrfToken;
  }
  async function post(url, payload, retry = true) {
    const response = await fetch(url, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-IPA-Token': await getCsrf() }, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (response.status === 403 && retry) { csrfToken = ''; return post(url, payload, false); }
    if (response.status === 401) $('#login-screen').hidden = false;
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  }
  async function refreshModels() {
    try {
      const response = await fetch('/api/model-manager/models', { cache: 'no-store' }); if (!response.ok) return;
      const data = await response.json(); models = data.models;
      const picker = $('#model-choice'); if (!picker) return;
      const selected = picker.value || data.defaultModelId || '';
      picker.replaceChildren();
      for (const model of models.filter((item) => item.enabled)) { const option = make('option', `${model.name} · ${model.provider}`); option.value = model.id; option.dataset.provider = model.provider; picker.append(option); }
      picker.value = models.some((model) => model.id === selected && model.enabled) ? selected : (data.defaultModelId || '');
      const badge = $('#model-chat-badge'); if (badge) { badge.className = `pill ${models.some((model) => model.enabled) ? 'pill--green' : 'pill--amber'}`; badge.textContent = models.some((model) => model.enabled) ? `${models.filter((model) => model.enabled).length} MODEL(S) READY` : 'ADD A MODEL'; }
    } catch { /* Network recovery is handled by the main interface. */ }
  }
  function appendBubble(value, role) { const list = $('#chat-messages'); if (!list) return; list.append(make('div', value, `chat-bubble chat-bubble--${role}`)); list.scrollTop = list.scrollHeight; }
  function appendSources(sources = []) {
    if (!sources.length) return;
    const bubble = make('div', '', 'chat-bubble chat-bubble--result'); bubble.append(make('strong', 'Web sources'));
    const list = document.createElement('ul');
    for (const item of sources.slice(0, 8)) { try { const url = new URL(item.url); if (!['http:', 'https:'].includes(url.protocol)) continue; const link = document.createElement('a'); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = item.title || url.hostname; const li = document.createElement('li'); li.append(link); list.append(li); } catch { /* Skip malformed provider citation. */ } }
    if (list.children.length) { bubble.append(list); $('#chat-messages').append(bubble); }
  }
  function init() {
    const form = $('#chat-form'); const input = $('#chat-input'); const mode = $('#chat-mode'); const selector = $('#model-choice');
    if (!form || !input || !mode || !selector) return;
    mode.addEventListener('change', () => { input.placeholder = mode.value === 'local' ? 'Message IPA (local commands)…' : mode.value === 'model-search' ? 'Ask your selected model; Search works with Gemini…' : 'Ask your selected model…'; });
    $('#clear-chat')?.addEventListener('click', () => { history = []; });
    $('#login-form')?.addEventListener('submit', () => { setTimeout(() => { csrfToken = ''; refreshModels(); }, 600); });
    window.addEventListener('hashchange', () => { if (location.hash === '#chat') refreshModels(); });
    form.addEventListener('submit', async (event) => {
      if (mode.value === 'local') return;
      event.preventDefault(); event.stopImmediatePropagation();
      const message = input.value.trim(); if (!message) return;
      const model = models.find((item) => item.id === selector.value && item.enabled);
      if (!model) { appendBubble('Add or enable a model in Intelligence → Models first.', 'error'); return; }
      const useSearch = mode.value === 'model-search';
      if (useSearch && model.provider !== 'gemini') { appendBubble('Google Search grounding is currently available only for Gemini models.', 'error'); return; }
      const allowRemote = ['openai', 'gemini', 'openrouter', 'deepseek'].includes(model.provider) && $('#allow-remote-model')?.checked === true;
      if (['openai', 'gemini', 'openrouter', 'deepseek'].includes(model.provider) && !allowRemote) { appendBubble('Check the cloud consent box to send this message to the selected provider.', 'error'); return; }
      if ($('#allow-remote-model')) $('#allow-remote-model').checked = false;
      appendBubble(message, 'user'); input.value = ''; $('#chat-status').textContent = model.provider === 'ollama' ? `Asking local Ollama model ${model.name}…` : `Sending this conversation to ${model.provider}…`;
      window.setAvatarState?.('thinking');
      try {
        const result = await post('/api/model-manager/chat', { message, history, conversationId: window.IPA_CONVERSATION_ID, modelId: model.id, task: 'general', allowRemote, useSearch, fallback: false, includeMemory: document.querySelector('#include-memory-context')?.checked === true });
        appendBubble(result.reply, 'ipa'); appendSources(result.sources);
        const understanding = $('#understanding'); understanding.replaceChildren(make('span', '', 'status-dot status-dot--pass'));
        const details = make('div', ''); details.append(make('strong', `${result.provider} · ${result.model}`), make('p', result.grounded ? `Google Search grounding used · ${result.sources.length} source(s).` : model.provider === 'ollama' ? 'Processed by the selected local Ollama model.' : 'Processed by the selected model.'));
        understanding.append(details);
        const audit = $('#chat-audit'); audit.classList.remove('empty-state'); audit.prepend(make('div', `${result.provider} · ${new Date().toLocaleTimeString()}`, 'compact-row'));
        history = history.concat([{ role: 'user', text: message }, { role: 'assistant', text: result.reply }]).slice(-12);
        $('#chat-status').textContent = result.grounded ? `Response ready · ${result.sources.length} web source(s).` : 'Response ready.';
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        window.setAvatarState?.('speaking');
        window.dispatchEvent(new CustomEvent('ipa-chat-reply', { detail: { text: result.reply } }));
      } catch (error) {
        if (/sign in|session/i.test(error.message)) { input.value = message; $('#chat-status').textContent = 'Please sign in to continue. Your message is still here.'; }
        else { appendBubble(error.message, 'error'); $('#chat-status').textContent = 'No model response was completed.'; }
        window.setAvatarState?.('error');
        window.dispatchEvent(new Event('ipa-chat-complete'));
      }
      setTimeout(() => window.setAvatarState?.('idle'), 1600);
    }, true);
    refreshModels();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
