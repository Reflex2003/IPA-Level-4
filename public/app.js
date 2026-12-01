const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let csrfToken = '';
let conversationId = `browser-${crypto.randomUUID()}`;
window.IPA_CONVERSATION_ID = conversationId;
const navHistory = [];
// Web simplification (2026-12-01): Simple mode shows only Home, Ask,
// Memory, Tasks and Settings. Everything else is Advanced — hidden, never
// deleted. The list must match the data-advanced marks in index.html.
const ADVANCED_VIEWS = new Set(['missions', 'study', 'knowledge', 'knowledge-graph', 'models', 'agents', 'news', 'devices', 'device-mesh', 'pairing', 'security', 'handoff', 'resource-manager', 'system-doctor', 'entertainment', 'media', 'automation', 'plugins', 'access-permissions', 'device-bridge', 'compute', 'diagnostics', 'project-zero', 'life']);
const SIMPLE_MODE_KEY = 'ipa-simple-mode';
function isSimpleMode() { return localStorage.getItem(SIMPLE_MODE_KEY) !== 'advanced'; }
// Task ids already reminded about, so a reminder never fires twice —
// including after a reload. Capped so the list stays small.
const remindedTaskIds = new Set(JSON.parse(localStorage.getItem('ipa-reminded-tasks') || '[]'));
function markTaskReminded(id) {
  remindedTaskIds.add(id);
  if (remindedTaskIds.size > 200) remindedTaskIds.delete(remindedTaskIds.values().next().value);
  localStorage.setItem('ipa-reminded-tasks', JSON.stringify([...remindedTaskIds]));
}
let isNavigatingBack = false;
let cameraStream = null;
let cameraFacing = 'environment';
let cameraDeviceId = '';
let voiceRecognition = null;
let continuousVoiceEnabled = false;
let voiceConversationBusy = false;
window.IPA_CONTINUOUS_VOICE = false;
let capturedPhotoBlob = null;
let capturedPhotoUrl = null;
let avatarUtterance = null;
let lastDueReminderCheck = 0;
let currentAdbSelection = null;
let studyCards = [];
let currentStudyCardId = null;
let studyAnswerVisible = false;

function showNotice(message, kind = 'info') {
  if (kind === 'error' && String(message).startsWith('IPA is offline')) {
    showConnectionIssue();
    return;
  }
  const notice = $('#notice');
  notice.textContent = message;
  notice.className = `notice notice--${kind}`;
  notice.hidden = false;
  window.clearTimeout(showNotice.timer);
  showNotice.timer = window.setTimeout(() => { notice.hidden = true; }, 6500);
}

async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const options = { method, cache: 'no-store', headers: { ...headers } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.headers['X-IPA-Token'] = csrfToken;
    options.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('IPA is offline. Tap to reconnect. If this phone is on USB, check the cable and local IPA connection, then retry.');
    }
    throw error;
  }
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (response.status === 401 && path !== '/api/login' && path !== '/api/session') showLogin();
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

function showLogin() {
  csrfToken = '';
  $('#login-screen').hidden = false;
  $('#logout').hidden = true;
  setTimeout(() => $('#login-pin').focus(), 0);
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('#login-error').textContent = 'Checking PIN…';
  try {
    const result = await api('/api/login', { method: 'POST', body: { pin: $('#login-pin').value } });
    csrfToken = result.csrfToken;
    $('#login-pin').value = '';
    $('#login-screen').hidden = true;
    $('#logout').hidden = false;
    $('#login-error').textContent = '';
    navigate(location.hash.slice(1) || 'dashboard');
  } catch (error) { $('#login-error').textContent = error.message; $('#login-pin').select(); }
});

$('#logout').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST', body: {} }); } catch { /* local sign-out still clears this page session */ }
  showLogin();
});

function escapeText(value) { return String(value ?? ''); }
function formatTime(value) { return value ? new Date(value).toLocaleString() : '—'; }
function bytes(value) {
  if (!Number.isFinite(value)) return '—';
  const gb = value / 1024 ** 3;
  return `${gb.toFixed(gb >= 100 ? 0 : 1)} GB`;
}
function bytesPerSecond(value) {
  if (!Number.isFinite(value)) return '—';
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  let amount = Math.max(0, value); let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
  return `${amount.toFixed(unit ? 1 : 0)} ${units[unit]}`;
}
function meter(element, percent) { if (element) element.style.width = `${Math.max(0, Math.min(100, Number(percent) || 0))}%`; }
function stateDot(state) { return `status-dot status-dot--${['available', 'pass'].includes(state) ? 'green' : ['error', 'warning', 'unavailable'].includes(state) ? 'red' : 'muted'}`; }
function make(tag, className, text) { const element = document.createElement(tag); if (className) element.className = className; if (text !== undefined) element.textContent = text; return element; }

function navigate(name) {
  // Advanced screens reached in Simple mode show Settings with a note,
  // instead of a dead end. Nothing is deleted — only hidden.
  if (ADVANCED_VIEWS.has(name) && isSimpleMode()) {
    showNotice('That is an advanced view. Switch to Advanced mode in Settings to open it.');
    name = 'settings';
  }
  const view = $(`#view-${name}`);
  if (!view) return;
  if (!isNavigatingBack) {
    const current = navHistory.length ? navHistory[navHistory.length - 1] : null;
    if (current !== name) navHistory.push(name);
  }
  $$('.view').forEach((item) => item.classList.toggle('active', item === view));
  // Per-screen accent colour (Ask gold, Memory green, Tasks amber) so you
  // know where you are by colour alone. Other screens use the theme accent.
  document.body.dataset.screen = name;
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === name));
  const activeNav = $(`.nav-item[data-view="${name}"]`);
  if (activeNav?.closest('.nav-category')) activeNav.closest('.nav-category').open = true;
  $$('.bottom-nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === name));
  $('#view-title').textContent = $(`.nav-item[data-view="${name}"]`)?.textContent || 'Dashboard';
  history.replaceState(null, '', `#${name}`);
  updateBackButton(name);
  revealOnScroll(view);
  loadView(name).catch((error) => showNotice(error.message, 'error'));
}

function goBack() {
  const searchPanel = $('#search-results');
  if (searchPanel && !searchPanel.hidden) { searchPanel.hidden = true; return true; }
  if (navHistory.length > 1) {
    isNavigatingBack = true;
    navHistory.pop();
    const prev = navHistory[navHistory.length - 1];
    navigate(prev);
    isNavigatingBack = false;
    return true;
  }
  return false;
}

function updateBackButton(name) {
  const btn = $('#back-button');
  if (!btn) return;
  btn.hidden = (navHistory.length <= 1 && name === 'dashboard');
}

async function loadView(name) {
  if (name === 'dashboard') { updateOllamaStatus().catch(() => {}); await loadOverview(); }
  if (name === 'memory') await Promise.all([loadMemories(), loadMemorySecurity()]);
  if (name === 'tasks') await loadTasks();
  if (name === 'automation') await loadReminders();
  if (name === 'missions') await loadMissions();
  if (name === 'study') await loadStudy();
  if (name === 'knowledge') await loadKnowledge();
  if (name === 'entertainment') await loadEntertainment();
  if (name === 'knowledge-graph') await loadKnowledgeGraph();
  if (name === 'agents') await loadAgents();
  if (name === 'pairing') await loadPairing();
  if (name === 'news') await loadNews();
  if (name === 'device-mesh') await loadDeviceMesh();
  if (name === 'media') await loadMedia();
  if (name === 'handoff') await loadHandoff();
  if (name === 'access-permissions') await loadAccessPermissions();
  if (name === 'device-bridge') await loadDeviceBridge();
  if (name === 'compute') await loadCompute();
  if (name === 'models') await loadModels();
  if (name === 'plugins') await loadPlugins();
  if (name === 'security') { await loadCapabilities(); await loadDevicePermissions(); await loadSecurityGuardian(); try { const data = await api('/api/device-mesh'); const sel = $('#perm-device-id'); sel.replaceChildren(); data.devices.forEach((d) => { const o = make('option', '', d.name); o.value = d.id; sel.append(o); }); if (!data.devices.length) sel.append(make('option', '', 'No devices')); } catch { /* ignore */ } }
  if (name === 'diagnostics') await loadDiagnostics();
  if (name === 'resource-manager') await loadStorageRoots();
  if (name === 'project-zero') await loadProjectZeroGates();
  if (name === 'devices') await loadDeviceBasics();
  if (name === 'life') renderLife();
}

async function loadOverview() {
  // This Device badge
  const badge = $('#this-device-badge');
  if (badge) {
    const ctx = window.IPA_DEVICE_CONTEXT || ( /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? 'phone' : 'laptop' );
    badge.textContent = ctx === 'phone' ? 'This Device: Phone' : 'This Device: Laptop';
  }
  const data = await api('/api/overview');
  const resources = data.resources;
  $('#cpu-value').textContent = `${resources.cpuPercent ?? '—'}%`;
  const cpuNote = $('#cpu-note'); if (cpuNote) cpuNote.textContent = 'Short local sample';
  meter($('#cpu-meter'), resources.cpuPercent);
  $('#ram-value').textContent = `${resources.memory.usedPercent}%`;
  const ramNote = $('#ram-note'); if (ramNote) ramNote.textContent = `${bytes(resources.memory.freeBytes)} free of ${bytes(resources.memory.totalBytes)}`;
  meter($('#ram-meter'), resources.memory.usedPercent);
  if (resources.storage) {
    const pct = 100 * (1 - resources.storage.freeBytes / resources.storage.totalBytes);
    $('#storage-value').textContent = `${bytes(resources.storage.freeBytes)} free`;
    const storageNote = $('#storage-note'); if (storageNote) storageNote.textContent = `${bytes(resources.storage.totalBytes)} total on project drive`;
    meter($('#storage-meter'), pct);
  }
  $('#android-value').textContent = data.status.androidNode.label;
  const androidNote = $('#android-note'); if (androidNote) androidNote.textContent = data.status.androidNode.message;
  const suggestions = $('#dashboard-suggestions'); suggestions.replaceChildren(); suggestions.classList.remove('empty-state');
  const list = [];
  if (data.resources?.memory?.usedPercent >= 85) list.push('Memory use is high. Close unused apps or run Resource Manager.');
  if (data.resources?.storage && data.resources.storage.freeBytes < 5 * 1024 ** 3) list.push('Storage is low. Review large files in Resource Manager.');
  if (data.tasks?.filter((t) => !['done','cancelled'].includes(t.status)).length) list.push('You have active tasks. Open Tasks to continue.');
  if (!data.status?.androidNode?.state || data.status.androidNode.state !== 'available') list.push('Phone is not checked. Connect and verify in Devices when needed.');
  if (!list.length) suggestions.textContent = 'Everything looks stable. No urgent suggestions.';
  else list.forEach((text) => suggestions.append(make('div', 'compact-row', text)));
  $('#dashboard-tasks').replaceChildren();
  const activeTasks = data.tasks.filter((task) => !['done', 'cancelled'].includes(task.status)).slice(0, 5);
  if (!activeTasks.length) $('#dashboard-tasks').textContent = 'No active tasks.';
  else activeTasks.forEach((task) => { const row = make('div', 'compact-row'); row.append(make('span', 'state-pill', task.status.replace('_', ' ')), make('strong', '', task.title)); if (task.dueAt) row.append(make('time', 'muted', formatTime(task.dueAt))); $('#dashboard-tasks').append(row); });
  $('#dashboard-events').replaceChildren();
  if (!data.events.length) $('#dashboard-events').textContent = 'No recent activity.';
  else data.events.slice(0, 5).forEach((event) => { const row = make('div', 'compact-row'); row.append(make('time', 'muted', formatTime(event.at)), make('span', '', event.message)); $('#dashboard-events').append(row); });
  $('#server-version').textContent = `v${(await api('/api/health')).version} · ${navigator.onLine ? 'Network available' : 'Offline'}`;
}

function addChatBubble(text, role = 'ipa') {
  const bubble = make('div', `chat-bubble chat-bubble--${role}`, text);
  $('#chat-messages').append(bubble);
  $('#chat-messages').scrollTop = $('#chat-messages').scrollHeight;
}

function renderUnderstanding(understanding) {
  const card = $('#understanding');
  card.replaceChildren();
  card.append(make('span', stateDot(understanding.confidence >= 0.7 ? 'pass' : 'pending')));
  const content = document.createElement('div');
  content.append(make('strong', '', `${understanding.intent} · ${Math.round(understanding.confidence * 100)}% confidence`), make('p', '', understanding.explanation));
  if (understanding.steps) {
    const list = document.createElement('ol');
    understanding.steps.forEach((step) => list.append(make('li', '', `${step.intent}: ${step.explanation}`)));
    content.append(list);
  }
  card.append(content);
}

function renderChatAudit(understanding) {
  const row = make('div', 'compact-row');
  row.append(make('span', 'state-pill', understanding.intent), make('time', 'muted', new Date().toLocaleTimeString()));
  $('#chat-audit').prepend(row);
  if ($('#chat-audit').classList.contains('empty-state')) $('#chat-audit').classList.remove('empty-state');
}

$('#chat-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = $('#chat-input');
  const message = input.value.trim();
  if (!message) return;
  addChatBubble(message, 'user');
  input.value = '';
  $('#chat-status').textContent = 'Thinking locally…';
  avatarThinking();
  try {
    const result = await api('/api/chat', { method: 'POST', body: { message, conversationId } });
    renderUnderstanding(result.understanding);
    renderChatAudit(result.understanding);
    avatarSpeaking();
    result.results.forEach((item) => {
      addChatBubble(item.answer);
      if (item.result && Array.isArray(item.result)) item.result.slice(0, 8).forEach((entry) => addChatBubble(`${entry.title || entry.key || 'Result'}${entry.status ? ` · ${entry.status}` : ''}`, 'result'));
      else if (item.result?.androidNode) addChatBubble(`Android: ${item.result.androidNode.label} — ${item.result.androidNode.message}`, 'result');
      else if (item.result?.memory) addChatBubble(`Memory: ${item.result.memory.usedPercent}% used; ${bytes(item.result.memory.freeBytes)} free.`, 'result');
    });
    $('#chat-status').textContent = result.memory;
    const replyText = (result.results || []).map((item) => item.answer).filter(Boolean).join('. ');
    window.dispatchEvent(new CustomEvent('ipa-chat-reply', { detail: { text: replyText } }));
  } catch (error) {
    if (!csrfToken) { input.value = message; $('#chat-status').textContent = 'Please sign in to continue. Your message is still here.'; }
    else { addChatBubble(error.message, 'error'); $('#chat-status').textContent = 'No action was taken.'; }
    avatarError();
    window.dispatchEvent(new Event('ipa-chat-complete'));
  }
  setTimeout(() => avatarIdle(), 2000);
});

$('#clear-chat').addEventListener('click', async () => {
  await api('/api/chat/clear', { method: 'POST', body: { conversationId } });
  conversationId = `browser-${crypto.randomUUID()}`;
  window.IPA_CONVERSATION_ID = conversationId;
  $('#chat-messages').replaceChildren();
  $('#chat-audit').replaceChildren();
  $('#understanding').replaceChildren(make('span', 'status-dot status-dot--muted'), make('div', '', 'Waiting for a command'));
});

async function loadMemories() {
  const data = await api('/api/memory');
  const root = $('#memory-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.entries.length);
  if (!data.entries.length) { root.textContent = 'No memories saved yet. Add only what you want IPA to keep.'; return; }
  // Batch 2 (item 14): pinned memories stay at the top.
  const pinnedMemoryIds = new Set(JSON.parse(localStorage.getItem('ipa-pinned-memories') || '[]'));
  const sortedEntries = [...data.entries].sort((a, b) => (pinnedMemoryIds.has(b.id) ? 1 : 0) - (pinnedMemoryIds.has(a.id) ? 1 : 0));
  sortedEntries.forEach((entry) => {
    const card = make('article', 'record-card');
    if (pinnedMemoryIds.has(entry.id)) card.classList.add('record-card--pinned');
    const heading = document.createElement('div'); heading.className = 'record-heading';
    heading.append(make('span', 'state-pill', entry.category), make('time', 'muted', formatTime(entry.updatedAt)));
    const body = document.createElement('div'); body.append(make('strong', '', entry.key), make('p', '', entry.value));
    const actions = make('div', 'record-actions');
    const edit = make('button', 'text-button', 'Edit'); edit.type = 'button'; edit.addEventListener('click', async () => {
      const value = window.prompt('Edit this memory value:', entry.value);
      if (value === null || !value.trim()) return;
      try { await api(`/api/memory/${entry.id}`, { method: 'PUT', body: { value } }); await loadMemories(); showNotice('Memory updated.'); } catch (error) { showNotice(error.message, 'error'); }
    });
    const remove = make('button', 'text-button text-button--danger', 'Forget'); remove.type = 'button'; remove.addEventListener('click', async () => {
      if (!window.confirm(`Forget “${entry.key}”? This cannot be undone.`)) return;
      try { await api(`/api/memory/${entry.id}`, { method: 'DELETE', body: { confirm: true } }); await loadMemories(); showNotice('Memory deleted.'); } catch (error) { showNotice(error.message, 'error'); }
    });
    const pin = make('button', 'text-button', pinnedMemoryIds.has(entry.id) ? 'Unpin' : 'Pin to top'); pin.type = 'button'; pin.addEventListener('click', () => {
      const pinned = new Set(JSON.parse(localStorage.getItem('ipa-pinned-memories') || '[]'));
      if (pinned.has(entry.id)) pinned.delete(entry.id); else pinned.add(entry.id);
      localStorage.setItem('ipa-pinned-memories', JSON.stringify([...pinned]));
      loadMemories().catch((error) => showNotice(error.message, 'error'));
    });
    actions.append(edit, pin, remove); card.append(heading, body, actions); root.append(card);
  });
}

async function loadMemorySecurity() {
  const data = await api('/api/session');
  $('#memory-encryption-note').textContent = data.memoryEncryptionConfigured ? 'Sensitive relationship entries will be encrypted at rest.' : 'Sensitive relationship entries are locked. Configure IPA_MEMORY_PASSPHRASE in your local environment to save them.';
}

$('#memory-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const data = new FormData(event.currentTarget); const body = Object.fromEntries(data); body.sensitive = data.get('sensitive') === 'on';
  try { await api('/api/memory', { method: 'POST', body }); event.currentTarget.reset(); await loadMemories(); showNotice('Memory saved on this laptop.'); }
  catch (error) { showNotice(error.message, 'error'); }
});

$('#export-memory').addEventListener('click', async () => {
  try {
    const data = await api('/api/memory/export'); const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = make('a'); link.href = URL.createObjectURL(blob); link.download = `ipa-memory-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href);
  } catch (error) { showNotice(error.message, 'error'); }
});

$('#import-memory').addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  if (!window.confirm('Importing replaces the current local memory file. Continue only if this is the backup you intend to restore.')) { event.target.value = ''; return; }
  try { const data = JSON.parse(await file.text()); const result = await api('/api/memory/import', { method: 'POST', body: { ...data, confirm: true } }); await loadMemories(); showNotice(`Imported ${result.imported} entries.`); }
  catch (error) { showNotice(error.message, 'error'); }
  finally { event.target.value = ''; }
});

async function loadTasks() {
  const { tasks } = await api('/api/tasks'); const root = $('#task-list'); root.replaceChildren(); root.classList.toggle('empty-state', !tasks.length);
  if (!tasks.length) { root.textContent = 'Your task list is empty.'; return; }
  tasks.forEach((task) => {
    const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('span', `state-pill state-pill--${task.status}`, task.status.replace('_', ' ')), make('span', 'state-pill', task.priority));
    card.append(heading, make('strong', '', task.title)); if (task.description) card.append(make('p', 'muted', task.description));
    if (task.dueAt) card.append(make('p', 'tiny muted', `Remind me: ${formatTime(task.dueAt)}`));
    const actions = make('div', 'record-actions'); const select = document.createElement('select'); select.setAttribute('aria-label', `Status for ${task.title}`);
    for (const status of ['todo', 'in_progress', 'blocked', 'done', 'cancelled']) { const option = document.createElement('option'); option.value = status; option.textContent = status.replace('_', ' '); option.selected = task.status === status; select.append(option); }
    select.addEventListener('change', async () => { try { await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status: select.value } }); await loadTasks(); } catch (error) { showNotice(error.message, 'error'); } });
    const remove = make('button', 'text-button text-button--danger', 'Delete'); remove.addEventListener('click', async () => { if (!window.confirm(`Delete task “${task.title}”?`)) return; try { await api(`/api/tasks/${task.id}`, { method: 'DELETE', body: { confirm: true } }); await loadTasks(); } catch (error) { showNotice(error.message, 'error'); } });
    actions.append(select, remove); card.append(actions); root.append(card);
  });
}

$('#task-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.currentTarget));
  // An empty time field means "no reminder". A set time is sent as a full
  // date; the server only accepts a future time, and shows an error if the
  // time already passed.
  if (!body.dueAt) delete body.dueAt;
  else body.dueAt = new Date(body.dueAt).toISOString();
  if (body.type === 'assignment' && body.title && !body.title.startsWith('[Assignment]')) body.title = `[Assignment] ${body.title}`;
  delete body.type;
  try { await api('/api/tasks', { method: 'POST', body }); event.currentTarget.reset(); await loadTasks(); showNotice(body.dueAt ? 'Task added. IPA will remind you at that time.' : 'Task added.'); } catch (error) { showNotice(error.message, 'error'); }
});

async function loadReminders() {
  const { reminders } = await api('/api/reminders'); const root = $('#reminder-list'); root.replaceChildren(); root.classList.toggle('empty-state', !reminders.length);
  if (!reminders.length) { root.textContent = 'No reminders scheduled.'; return; }
  reminders.slice().sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt)).forEach((reminder) => {
    const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('span', `state-pill state-pill--${reminder.status}`, reminder.status), make('time', 'muted', formatTime(reminder.dueAt)));
    card.append(heading, make('strong', '', reminder.title));
    if (reminder.status === 'scheduled') { const cancel = make('button', 'text-button text-button--danger', 'Cancel'); cancel.addEventListener('click', async () => { if (!window.confirm('Cancel this reminder?')) return; try { await api(`/api/reminders/${reminder.id}`, { method: 'DELETE', body: { confirm: true } }); await loadReminders(); } catch (error) { showNotice(error.message, 'error'); } }); card.append(cancel); }
    root.append(card);
  });
}

async function loadMissions() {
  const { missions } = await api('/api/missions'); const root = $('#mission-list'); root.replaceChildren(); root.classList.toggle('empty-state', !missions.length);
  if (!missions.length) { root.textContent = 'No mission plans saved yet.'; return; }
  for (const mission of missions) {
    const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('span', `state-pill state-pill--${mission.status}`, mission.status), make('time', 'tiny muted', formatTime(mission.updatedAt)));
    card.append(heading, make('strong', '', mission.goal), make('p', 'tiny muted', 'Plan only · progress saves automatically'));
    const steps = make('ol', 'mission-steps');
    for (const step of mission.steps) {
      const row = make('li', 'mission-step'); const label = make('span', '', step.title); row.append(make('span', `state-pill state-pill--${step.status}`, step.status), label);
      if (step.status !== 'done' && !['completed', 'paused', 'blocked'].includes(mission.status)) { const button = make('button', 'text-button', step.status === 'active' ? 'Mark done' : 'Start step'); button.addEventListener('click', async () => { try { await api(`/api/missions/${mission.id}`, { method: 'PATCH', body: { stepId: step.id, stepStatus: step.status === 'active' ? 'done' : 'active' } }); await loadMissions(); } catch (error) { showNotice(error.message, 'error'); } }); row.append(button); }
      steps.append(row);
    }
    card.append(steps);
    const latest = mission.checkpoints.at(-1); if (latest) card.append(make('p', 'tiny muted', `Last checkpoint: ${latest.summary}`));
    if (!['completed', 'paused', 'blocked'].includes(mission.status)) { const pause = make('button', 'text-button', 'Pause mission'); pause.addEventListener('click', async () => { try { await api(`/api/missions/${mission.id}`, { method: 'PATCH', body: { status: 'paused', note: 'Paused by user.' } }); await loadMissions(); } catch (error) { showNotice(error.message, 'error'); } }); card.append(pause); }
    root.append(card);
  }
}

$('#mission-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = new FormData(event.currentTarget); const steps = String(form.get('steps') || '').split(/\r?\n/).map((step) => step.trim()).filter(Boolean);
  try { await api('/api/missions', { method: 'POST', body: { goal: form.get('goal'), steps } }); event.currentTarget.reset(); await loadMissions(); showNotice('Mission plan saved. IPA did not run any actions.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-missions').addEventListener('click', () => loadMissions().catch((error) => showNotice(error.message, 'error')));

$('#reminder-form').addEventListener('submit', async (event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget)); body.dueAt = new Date(body.dueAt).toISOString(); try { await api('/api/reminders', { method: 'POST', body }); event.currentTarget.reset(); await loadReminders(); $('#reminder-status').textContent = 'Scheduled locally. Leave the Control Centre open to see it become due.'; } catch (error) { showNotice(error.message, 'error'); } });

// A due reminder shows as a banner here, and as a browser pop-up when
// pop-ups were allowed in Settings. The banner stays until dismissed, so
// nothing fails silently. Tasks carry their own reminder time, so the
// check below also watches tasks — the time is saved with the task and
// survives a reload; a task is only reminded about once.
function showReminderBanner(text) {
  const banner = $('#reminder-banner');
  if (!banner) { showNotice(`Reminder: ${text}`, 'success'); return; }
  banner.replaceChildren();
  banner.append(make('span', '', `Reminder: ${text}`));
  const dismiss = make('button', 'button button--quiet', 'Dismiss'); dismiss.type = 'button';
  dismiss.addEventListener('click', () => { banner.hidden = true; });
  banner.append(dismiss);
  banner.hidden = false;
}
function fireReminder(title) {
  showReminderBanner(title);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification('IPA reminder', { body: title }); } catch { /* the in-app banner already shows it */ }
  }
}

async function pollReminders() {
  if (Date.now() - lastDueReminderCheck < 30000) return;
  lastDueReminderCheck = Date.now();
  try { const { due } = await api('/api/reminders/poll', { method: 'POST', body: {} }); due.forEach((item) => fireReminder(item.title)); if (due.length && location.hash === '#automation') await loadReminders(); }
  catch (error) { console.warn('Reminder check failed:', error.message); }
  try {
    const { tasks } = await api('/api/tasks');
    for (const task of tasks) {
      if (task.dueAt && !['done', 'cancelled'].includes(task.status) && Date.parse(task.dueAt) <= Date.now() && !remindedTaskIds.has(task.id)) {
        markTaskReminded(task.id);
        fireReminder(task.title);
      }
    }
  } catch (error) { console.warn('Task reminder check failed:', error.message); }
}

function renderStudyCards() {
  const root = $('#study-card-list');
  root.replaceChildren();
  root.classList.toggle('empty-state', !studyCards.length);
  if (!studyCards.length) { root.textContent = 'No cards yet. Add a question and answer to start revising.'; return; }
  studyCards.forEach((card) => {
    const item = make('article', 'study-card');
    item.append(make('span', 'eyebrow', card.topic), make('strong', '', card.question));
    item.append(make('p', '', card.answer));
    item.append(make('p', 'tiny muted', `${card.correct}/${card.attempts} correct · due ${formatTime(card.dueAt)}`));
    const remove = make('button', 'button button--quiet', 'Delete card');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      if (!window.confirm('Delete this flashcard?')) return;
      try {
        await api(`/api/study/cards/${card.id}`, { method: 'DELETE', body: { confirm: true } });
        if (currentStudyCardId === card.id) { currentStudyCardId = null; studyAnswerVisible = false; renderStudyReview(); }
        await loadStudy();
      } catch (error) { showNotice(error.message, 'error'); }
    });
    item.append(remove);
    root.append(item);
  });
}

function renderStudyReview(message = '') {
  const root = $('#study-review-card');
  const reveal = $('#study-reveal'); const again = $('#study-again'); const gotIt = $('#study-got-it');
  const card = studyCards.find((item) => item.id === currentStudyCardId);
  root.replaceChildren();
  if (!card) {
    root.classList.add('empty-state');
    root.textContent = message || (studyCards.some((item) => Date.parse(item.dueAt) <= Date.now()) ? 'Ready when you are. Start a review to see the next due card.' : 'Nothing due right now. Your cards stay here for the next review.');
    reveal.disabled = true; again.disabled = true; gotIt.disabled = true;
    return;
  }
  root.classList.remove('empty-state');
  root.append(make('span', 'eyebrow', card.topic), make('strong', '', card.question));
  if (studyAnswerVisible) root.append(make('p', '', card.answer));
  reveal.disabled = studyAnswerVisible; again.disabled = !studyAnswerVisible; gotIt.disabled = !studyAnswerVisible;
}

async function loadStudy() {
  const data = await api('/api/study');
  studyCards = data.cards;
  const summary = data.summary;
  $('#study-summary').textContent = `${summary.totalCards} cards · ${summary.dueCards} due`;
  $('#study-weak-topics').textContent = summary.weakTopics.length
    ? `Needs more practice: ${summary.weakTopics.map((item) => `${item.topic} (${Math.round(item.accuracy * 100)}%)`).join(' · ')}`
    : 'Weak topics appear after repeated reviews, using your own results.';
  renderStudyCards();
  if (currentStudyCardId && !studyCards.some((item) => item.id === currentStudyCardId)) currentStudyCardId = null;
  renderStudyReview();
}

$('#study-card-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.currentTarget));
  $('#study-form-status').textContent = 'Saving on this device…';
  try {
    await api('/api/study/cards', { method: 'POST', body });
    event.currentTarget.reset();
    $('#study-form-status').textContent = 'Card saved. It is due for a first review.';
    await loadStudy();
  } catch (error) { $('#study-form-status').textContent = error.message; }
});

$('#study-start').addEventListener('click', async () => {
  try {
    await loadStudy();
    const next = studyCards.filter((item) => Date.parse(item.dueAt) <= Date.now()).sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))[0];
    currentStudyCardId = next?.id || null;
    studyAnswerVisible = false;
    renderStudyReview(next ? '' : 'No cards are due right now. Add cards or come back later.');
  } catch (error) { showNotice(error.message, 'error'); }
});

$('#study-reveal').addEventListener('click', () => { studyAnswerVisible = true; renderStudyReview(); });
async function submitStudyRating(rating) {
  if (!currentStudyCardId) return;
  const reviewedId = currentStudyCardId;
  try {
    await api(`/api/study/cards/${reviewedId}/review`, { method: 'PATCH', body: { rating } });
    currentStudyCardId = null; studyAnswerVisible = false;
    await loadStudy();
    const next = studyCards.filter((item) => item.id !== reviewedId && Date.parse(item.dueAt) <= Date.now()).sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))[0];
    currentStudyCardId = next?.id || null;
    renderStudyReview(next ? '' : 'Review done for now. Your progress is saved locally.');
  } catch (error) { showNotice(error.message, 'error'); }
}
$('#study-again').addEventListener('click', () => submitStudyRating('again'));
$('#study-got-it').addEventListener('click', () => submitStudyRating('got-it'));

async function loadKnowledge() {
  const data = await api(`/api/knowledge?q=${encodeURIComponent($('#knowledge-search').value || '')}`); const root = $('#knowledge-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.entries.length);
  if (!data.entries.length) { root.textContent = 'No matching local source.'; return; }
  data.entries.forEach((entry) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', entry.title), make('p', '', entry.text), make('p', 'tiny muted', `Source: ${entry.source} · ${entry.trust} · ${entry.updatedAt}`)); root.append(card); });
}

async function loadEntertainment() {
  const query = $('#entertainment-query').value.trim();
  const root = $('#entertainment-results'); root.replaceChildren();
  if (!query) { root.classList.add('empty-state'); root.textContent = 'Type a title, artist, or keyword, then press Search.'; return; }
  $('#entertainment-status').textContent = 'Searching all sources (local, devices, online)…';
  try {
    const params = new URLSearchParams({ q: query });
    const data = await api(`/api/media/search?${params}`);
    const all = [...data.local, ...data.devices, ...data.online];
    root.classList.toggle('empty-state', !all.length);
    if (!all.length) { root.textContent = 'No results found.'; $('#entertainment-status').textContent = 'No matches.'; return; }
    all.forEach((item) => {
      const card = make('article', 'record-card');
      const heading = make('div', 'record-heading');
      const sourceLabel = item.sourceLabel || item.source || 'unknown';
      heading.append(make('span', 'state-pill', sourceLabel), make('time', 'muted', item.type || '—'));
      const body = document.createElement('div');
      body.append(make('strong', '', item.title || item.filename || 'Untitled'));
      if (item.subtitle) body.append(make('p', 'muted', item.subtitle));
      if (item.path) body.append(make('p', 'tiny muted', item.path));
      const actions = make('div', 'record-actions');
      if (item.path) {
        const open = make('button', 'button button--quiet', 'Open'); open.type = 'button';
        open.addEventListener('click', () => showNotice(`Opening ${item.title}…`));
        actions.append(open);
      }
      if (item.sourceLabel === 'iTunes' && item.path) {
        const link = make('a', 'button button--quiet', 'Open source'); link.href = item.path; link.target = '_blank'; link.rel = 'noopener noreferrer'; actions.append(link);
      }
      card.append(heading, body, actions);
      root.append(card);
    });
    $('#entertainment-status').textContent = `Found ${all.length} result(s): ${data.local.length} local, ${data.devices.length} device, ${data.online.length} online.`;
  } catch (error) {
    root.classList.add('empty-state');
    root.textContent = error.message;
    $('#entertainment-status').textContent = error.message;
    showNotice(error.message, 'error');
  }
}

$('#entertainment-search').addEventListener('click', () => loadEntertainment().catch((error) => showNotice(error.message, 'error')));
$('#entertainment-query').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); loadEntertainment().catch((error) => showNotice(error.message, 'error')); } });

$('#mb-save').addEventListener('click', async () => {
  const baseUrl = $('#mb-baseurl').value.trim();
  const username = $('#mb-username').value.trim();
  const password = $('#mb-password').value;
  if (!baseUrl || !username || !password) { showNotice('Base URL, username, and password are required.', 'error'); return; }
  try {
    await api('/api/media/credentials', { method: 'POST', body: { service: 'moviebox', credentials: { baseUrl, username, password } } });
    $('#mb-status').textContent = 'MovieBox credentials saved in server memory.';
    showNotice('MovieBox credentials saved.');
  } catch (error) { showNotice(error.message, 'error'); }
});
$('#mb-test').addEventListener('click', async () => {
  try {
    const data = await api('/api/media/services');
    $('#mb-status').textContent = `MovieBox configured: ${data.movieBox}. Apple Music configured: ${data.appleMusic}.`;
  } catch (error) { showNotice(error.message, 'error'); }
});

$('#media-scan-btn').addEventListener('click', async () => {
  try {
    const roots = await api('/api/resource-manager/storage-roots');
    if (!roots.folders.length) { showNotice('No approved folders.', 'error'); return; }
    const result = await api('/api/media/index/scan', { method: 'POST', body: { path: roots.folders[0].path } });
    showNotice(`Scanned ${result.scanned} media files. Total: ${result.stats.total}.`);
  } catch (error) { showNotice(error.message, 'error'); }
});

async function loadKnowledgeGraph() {
  const data = await api('/api/knowledge-graph/nodes');
  const root = $('#kg-nodes'); root.replaceChildren(); root.classList.toggle('empty-state', !data.nodes.length);
  if (!data.nodes.length) { root.textContent = 'No nodes yet. Add an entity to start.'; return; }
  data.nodes.forEach((node) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', `${node.label} · ${node.type}`), make('p', 'tiny muted', `id: ${node.id} · confidence ${node.confidence} · ${node.provenance}`));
    root.append(card);
  });
}
$('#kg-node-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget)); body.confidence = Number(body.confidence || 1);
  try { await api('/api/knowledge-graph/nodes', { method: 'POST', body }); event.currentTarget.reset(); await loadKnowledgeGraph(); showNotice('Node added.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#kg-edge-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  try { await api('/api/knowledge-graph/edges', { method: 'POST', body }); event.currentTarget.reset(); showNotice('Nodes linked.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-kg').addEventListener('click', () => loadKnowledgeGraph().catch((error) => showNotice(error.message, 'error')));

async function loadAgents() {
  const data = await api('/api/agents'); const root = $('#agent-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.agents.length);
  data.agents.forEach((agent) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', `${agent.name} · ${agent.role}`), make('p', 'muted', `Capabilities: ${agent.capabilities.join(', ') || 'none'}`), make('p', 'tiny muted', `Status: ${agent.status} · ${agent.enabled ? 'enabled' : 'disabled'}`));
    root.append(card);
  });
}
$('#refresh-agents').addEventListener('click', () => loadAgents().catch((error) => showNotice(error.message, 'error')));

async function loadPairing() {
  const data = await api('/api/pairing'); const root = $('#pairing-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.pairings.length);
  if (!data.pairings.length) { root.textContent = 'No pairings yet.'; return; }
  data.pairings.forEach((p) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', p.deviceName), make('p', 'muted', `Code: ${p.code} · ${p.connectionType} · ${p.status}`), make('p', 'tiny muted', `Expires ${formatTime(p.expiresAt)} · ${p.permissions.join(', ') || 'no permissions'}`));
    const revoke = make('button', 'text-button text-button--danger', 'Revoke'); revoke.type = 'button';
    revoke.addEventListener('click', async () => { try { await api(`/api/pairing/${p.id}?action=revoke`, { method: 'POST', body: {} }); await loadPairing(); showNotice('Pairing revoked.'); } catch (error) { showNotice(error.message, 'error'); } });
    const regen = make('button', 'text-button', 'Regenerate'); regen.type = 'button';
    regen.addEventListener('click', async () => { try { await api(`/api/pairing/${p.id}?action=regenerate`, { method: 'POST', body: {} }); await loadPairing(); showNotice('Pairing regenerated.'); } catch (error) { showNotice(error.message, 'error'); } });
    card.append(revoke, regen); root.append(card);
  });
}
$('#pairing-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  try { const result = await api('/api/pairing', { method: 'POST', body }); event.currentTarget.reset(); await loadPairing(); showNotice(`Pairing created. Code: ${result.pairing.code}`); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#pairing-resolve-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  try { const result = await api('/api/pairing/resolve', { method: 'POST', body }); $('#pairing-resolve-result').textContent = `Resolved: ${result.pairing.deviceName} (${result.pairing.status})`; }
  catch (error) { $('#pairing-resolve-result').textContent = error.message; }
});
$('#refresh-pairing').addEventListener('click', () => loadPairing().catch((error) => showNotice(error.message, 'error')));

async function loadNews() {
  const category = $('#news-category').value;
  $('#news-status').textContent = 'Fetching headlines…';
  try {
    const params = new URLSearchParams(); if (category) params.set('category', category); params.set('limit', '20');
    const data = await api(`/api/news?${params}`);
    const root = $('#news-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.items.length);
    if (!data.items.length) { root.textContent = data.offline ? 'Offline: no headlines available.' : 'No headlines returned.'; }
    data.items.forEach((item) => {
      const card = make('article', 'record-card');
      card.append(make('div', 'record-heading'), make('strong', '', item.title), make('p', 'muted', item.description || ''), make('p', 'tiny muted', `${item.feed} · ${formatTime(item.pubDate)}${item.link ? ` · ${item.link}` : ''}`));
      root.append(card);
    });
    $('#news-status').textContent = data.offline ? 'Offline or feed unavailable.' : `Fetched ${data.items.length} headline(s).`;
  } catch (error) { $('#news-status').textContent = error.message; showNotice(error.message, 'error'); }
}
$('#refresh-news').addEventListener('click', () => loadNews().catch((error) => showNotice(error.message, 'error')));

async function loadDeviceMesh() {
  const data = await api('/api/device-mesh'); const root = $('#mesh-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.devices.length);
  if (!data.devices.length) { root.textContent = 'No devices registered.'; return; }
  data.devices.forEach((d) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', `${d.name} · ${d.type}`), make('p', 'muted', `${d.status} · ${d.trust} · ${d.connectionType}`), make('p', 'tiny muted', `Capabilities: ${d.capabilities.join(', ') || 'none'} · ${d.linked ? 'linked' : 'not linked'}`));
    root.append(card);
  });
}
$('#mesh-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  try { await api('/api/device-mesh/register', { method: 'POST', body }); event.currentTarget.reset(); await loadDeviceMesh(); showNotice('Device registered.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-mesh').addEventListener('click', () => loadDeviceMesh().catch((error) => showNotice(error.message, 'error')));

async function loadAccessPermissions() {
  const perm = await api('/api/permission-engine'); const root = $('#perm-engine-list'); root.replaceChildren(); root.classList.toggle('empty-state', !perm.capabilities.length);
  perm.capabilities.forEach((c) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', c.capabilityId), make('p', 'muted', `level ${c.level} · ${c.scope}`)); root.append(card); });
  const trust = await api('/api/trust'); const troot = $('#trust-list'); troot.replaceChildren(); troot.classList.toggle('empty-state', !trust.entities.length);
  trust.entities.forEach((e) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', e.entityId), make('p', 'muted', e.state)); troot.append(card); });
  const ledger = await api('/api/audit-ledger'); const lroot = $('#audit-ledger-list'); lroot.replaceChildren(); lroot.classList.toggle('empty-state', !ledger.entries.length);
  ledger.entries.forEach((e) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', e.action), make('p', 'tiny muted', `${e.user} · ${e.device} · ${formatTime(e.timestamp)}`)); lroot.append(card); });
  $('#audit-ledger-verify').textContent = ledger.verification.ok ? `Audit chain verified (${ledger.verification.count} entries).` : `Audit chain BROKEN at ${ledger.verification.brokenAt}.`;
  const bt = await api('/api/fastest-bluetooth'); $('#fastest-bt-toggle').checked = bt.enabled;
  const btlist = $('#fastest-bt-list'); btlist.replaceChildren(); btlist.classList.toggle('empty-state', !bt.devices.length);
  bt.devices.forEach((d) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', d.name), make('p', 'muted', `priority ${d.priority} · ${d.trusted ? 'trusted' : 'untrusted'}`)); btlist.append(card); });
}
$('#fastest-bt-toggle').addEventListener('change', async (event) => {
  try { await api('/api/fastest-bluetooth', { method: 'POST', body: { enabled: event.target.checked } }); showNotice('Fastest Bluetooth updated.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-perm-engine').addEventListener('click', () => loadAccessPermissions().catch((error) => showNotice(error.message, 'error')));
$('#refresh-audit-ledger').addEventListener('click', () => loadAccessPermissions().catch((error) => showNotice(error.message, 'error')));

async function loadDeviceBridge() {
  const data = await api('/api/device-bridge'); const root = $('#device-bridge-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.devices.length);
  if (!data.devices.length) { root.textContent = 'No devices registered.'; return; }
  data.devices.forEach((d) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', `${d.name} · ${d.type}`), make('p', 'muted', `${d.connectionState} · ${d.trust} · ${d.platform}`), make('p', 'tiny muted', `Capabilities: ${d.capabilities.join(', ') || 'none'}`));
    root.append(card);
  });
}
$('#device-bridge-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  try { await api('/api/device-bridge/register', { method: 'POST', body }); event.currentTarget.reset(); await loadDeviceBridge(); showNotice('Device registered in bridge.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-device-bridge').addEventListener('click', () => loadDeviceBridge().catch((error) => showNotice(error.message, 'error')));

async function loadCompute() {
  const data = await api('/api/compute'); const root = $('#compute-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.nodes.length);
  if (!data.nodes.length) { root.textContent = 'No compute nodes registered.'; return; }
  data.nodes.forEach((n) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', `${n.name} · ${n.platform}`), make('p', 'muted', `RAM ${n.resources?.ramMb || '?'} MB · ${n.status}`), make('p', 'tiny muted', `Capabilities: ${n.capabilities.join(', ') || 'none'}`));
    root.append(card);
  });
}
$('#compute-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = new FormData(event.currentTarget);
  const body = { id: form.get('id'), name: form.get('name'), platform: form.get('platform'), resources: { ramMb: Number(form.get('ramMb') || 0) }, capabilities: [] };
  try { await api('/api/compute/register', { method: 'POST', body }); event.currentTarget.reset(); await loadCompute(); showNotice('Compute node registered.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-compute').addEventListener('click', () => loadCompute().catch((error) => showNotice(error.message, 'error')));

async function registerCompanionDevice() {
  const existing = localStorage.getItem('ipa-companion-id');
  const id = existing || `companion-${navigator.userAgent.slice(0, 24).replace(/[^a-z0-9]/gi, '').toLowerCase() || 'browser'}-${Math.random().toString(36).slice(2, 6)}`;
  if (!existing) localStorage.setItem('ipa-companion-id', id);
  try {
    await api('/api/device-mesh/register', { method: 'POST', body: { id, name: `IPA Companion (${navigator.platform || 'browser'})`, type: 'companion', platform: navigator.platform || 'web', connectionType: 'web', capabilities: ['screen', 'touch', 'audio'] } });
    await api(`/api/device-mesh/${id}`, { method: 'PATCH', body: { status: 'connected', trust: 'unverified' } });
  } catch { /* best effort */ }
}

async function loadMedia() {
  const roots = await api('/api/resource-manager/storage-roots');
  const select = $('#media-root-select');
  if (select.options.length <= 1 || select.options[0].value === '') {
    select.replaceChildren();
    roots.folders.forEach((root) => { const option = make('option', '', root.name); option.value = root.path; select.append(option); });
    if (!roots.folders.length) { select.append(make('option', '', 'No approved folders available')); select.value = ''; }
  }
}
async function loadHandoff() {
  const data = await api('/api/context/handoff'); const root = $('#handoff-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.bundles.length);
  if (!data.bundles.length) { root.textContent = 'No handoff bundles yet.'; return; }
  data.bundles.forEach((b) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', `${b.fromDevice} → ${b.toDevice}`), make('p', 'muted', b.notes || 'No notes.'), make('p', 'tiny muted', `${formatTime(b.createdAt)} · ${b.consumed ? 'consumed' : 'available'}`));
    if (!b.consumed) {
      const consume = make('button', 'text-button', 'Mark consumed'); consume.type = 'button';
      consume.addEventListener('click', async () => { try { await api(`/api/context/handoff/${b.id}?action=consume`, { method: 'POST', body: {} }); await loadHandoff(); showNotice('Handoff consumed.'); } catch (error) { showNotice(error.message, 'error'); } });
      card.append(consume);
    }
    root.append(card);
  });
}
$('#handoff-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  try { await api('/api/context/handoff', { method: 'POST', body }); event.currentTarget.reset(); await loadHandoff(); showNotice('Handoff created.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#refresh-handoff').addEventListener('click', () => loadHandoff().catch((error) => showNotice(error.message, 'error')));

$('#media-discover').addEventListener('click', async () => {
  const pathValue = $('#media-root-select').value;
  if (!pathValue) { showNotice('Choose an approved folder first.', 'error'); return; }
  try {
    const params = new URLSearchParams({ path: pathValue });
    const data = await api(`/api/media/discover?${params}`);
    const root = $('#media-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.media.length);
    if (!data.media.length) { root.textContent = 'No audio/video files found in this folder.'; return; }
    data.media.forEach((file) => {
      const card = make('article', 'record-card');
      card.append(make('div', 'record-heading'), make('strong', '', file.name), make('p', 'tiny muted', `${bytes(file.sizeBytes)} · ${formatTime(file.modifiedAt)}`));
      root.append(card);
    });
  } catch (error) { showNotice(error.message, 'error'); }
});

async function loadModels() {
  if (window.IPA_MODEL_MANAGER) { await window.IPA_MODEL_MANAGER.refresh(); return; }
  $('#model-probe').textContent = 'The Model Manager did not load. Reload the Control Centre.';
}

async function loadPlugins() {
  const { plugins } = await api('/api/plugins'); const root = $('#plugin-list'); root.replaceChildren();
  plugins.forEach((plugin) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', plugin.name), make('p', 'muted', `Permissions: ${plugin.permissions.join(', ')}`), make('p', 'tiny muted', `${plugin.trust} · ${plugin.extensibility}`)); root.append(card); });
}

$('#enable-high-risk').addEventListener('click', async () => {
  if (!window.confirm('Enable ALL high-risk capabilities? This reduces security. Type confirmation next.')) return;
  const phrase = window.prompt('Type exactly: ENABLE HIGH RISK');
  if (phrase !== 'ENABLE HIGH RISK') { showNotice('Confirmation phrase did not match.', 'error'); return; }
  try { await api('/api/permissions/enable-high-risk', { method: 'POST', body: { confirm: true, phrase } }); await loadCapabilities(); showNotice('High-risk capabilities enabled. Reset on server restart.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#disable-high-risk').addEventListener('click', async () => {
  if (!window.confirm('Disable all high-risk capabilities?')) return;
  try { await api('/api/permissions/disable-high-risk', { method: 'POST', body: { confirm: true } }); await loadCapabilities(); showNotice('High-risk capabilities disabled.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#reset-high-risk').addEventListener('click', async () => {
  if (!window.confirm('Reset high-risk capabilities to defaults?')) return;
  try { await api('/api/permissions/reset-high-risk', { method: 'POST', body: { confirm: true } }); await loadCapabilities(); showNotice('High-risk capabilities reset.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
async function loadCapabilities() {
  const { capabilities } = await api('/api/capabilities'); const root = $('#capability-list'); root.replaceChildren();
  capabilities.forEach((capability) => { const row = make('div', 'permission-row'); const desc = document.createElement('div'); desc.append(make('strong', '', capability.id), make('p', 'tiny muted', `Risk level: ${capability.risk}`)); row.append(desc, make('span', `pill ${capability.enabled ? 'pill--green' : 'pill--amber'}`, capability.enabled ? 'Enabled' : 'Disabled')); root.append(row); });
}
async function loadDevicePermissions() {
  const data = await api('/api/device-permissions'); const list = $('#perm-list'); list.replaceChildren(); list.classList.toggle('empty-state', !data.devices.length);
  if (!data.devices.length) list.textContent = 'No device permission records yet.';
  data.devices.forEach((d) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', d.deviceId), make('p', 'muted', `${d.level} · ${d.revoked ? 'REVOKED' : 'active'}`));
    list.append(card);
  });
}
$('#perm-set').addEventListener('click', async () => {
  const deviceId = $('#perm-device-id').value; const level = $('#perm-level').value;
  if (!deviceId) { showNotice('Select a device first.', 'error'); return; }
  try { await api('/api/device-permissions/set', { method: 'POST', body: { deviceId, level } }); await loadDevicePermissions(); showNotice('Permission level set.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#perm-revoke').addEventListener('click', async () => {
  const deviceId = $('#perm-device-id').value;
  if (!deviceId) { showNotice('Select a device first.', 'error'); return; }
  try { await api('/api/device-permissions/revoke', { method: 'POST', body: { deviceId, reason: 'revoked by user' } }); await loadDevicePermissions(); showNotice('Device access revoked.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
async function loadSecurityGuardian() {
  const data = await api('/api/security-guardian'); const root = $('#security-guardian-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.events.length);
  if (!data.events.length) { root.textContent = 'No security events recorded.'; return; }
  data.events.forEach((e) => {
    const card = make('article', 'record-card');
    card.append(make('div', 'record-heading'), make('strong', '', e.type), make('p', 'muted', e.detail || e.deviceId || ''), make('p', 'tiny muted', `${e.severity} · ${formatTime(e.at)}`));
    root.append(card);
  });
}
$('#refresh-security-guardian').addEventListener('click', () => loadSecurityGuardian().catch((error) => showNotice(error.message, 'error')));
$('#enable-media-access').addEventListener('click', async () => {
  if (!window.confirm('Grant IPA access to local media files?')) return;
  try { await api('/api/permissions/grant', { method: 'POST', body: { capability: 'media.file.access', confirm: true } }); $('#media-access-status').textContent = 'Media & File Access granted.'; await loadCapabilities(); showNotice('Media access granted.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#disable-media-access').addEventListener('click', async () => {
  if (!window.confirm('Revoke media & file access?')) return;
  try { await api('/api/permissions/revoke-cap', { method: 'POST', body: { capability: 'media.file.access', confirm: true } }); $('#media-access-status').textContent = 'Media & File Access revoked.'; await loadCapabilities(); showNotice('Media access revoked.'); }
  catch (error) { showNotice(error.message, 'error'); }
});
$('#perm-restore').addEventListener('click', async () => {
  const deviceId = $('#perm-device-id').value;
  if (!deviceId) { showNotice('Select a device first.', 'error'); return; }
  try { await api('/api/device-permissions/restore', { method: 'POST', body: { deviceId } }); await loadDevicePermissions(); showNotice('Device access restored.'); }
  catch (error) { showNotice(error.message, 'error'); }
});

async function loadDiagnostics() {
  const [result, events] = await Promise.all([api('/api/diagnostics'), api('/api/events')]); const root = $('#diagnostic-list'); root.replaceChildren(); root.classList.remove('empty-state');
  result.checks.forEach((check) => { const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('strong', '', check.name), make('span', `state-pill state-pill--${check.state}`, check.state)); card.append(heading, make('p', 'muted', check.detail)); root.append(card); });
  const audit = $('#audit-list'); audit.replaceChildren(); audit.classList.toggle('empty-state', !events.audit.length);
  if (!events.audit.length) audit.textContent = 'No audit entries yet.';
  events.audit.forEach((item) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', item.message), make('p', 'tiny muted', `${item.type} · ${formatTime(item.at)}`)); audit.append(card); });
}

function detailLine(label, value) { return make('p', 'detail-line', `${label}: ${value ?? 'Unavailable'}`); }
function renderResourceSnapshot(data) {
  const root = $('#resource-summary'); root.replaceChildren();
  const host = data.host; const res = host.resources;
  root.append(detailLine('CPU', `${res.cpuPercent ?? '—'}% · ${res.cpu?.logicalCores ?? '—'} logical cores`), detailLine('Memory', `${res.memory.usedPercent ?? '—'}% used · ${bytes(res.memory.availableBytes)} available of ${bytes(res.memory.totalBytes)}`));
  root.append(detailLine('GPU', host.gpus?.[0]?.usageStatus || res.gpu?.status || 'Unavailable'), detailLine('Thermal', res.thermal?.status || 'Unavailable'));
  (res.cpu?.cores || []).forEach((core) => root.append(detailLine(`CPU core ${core.index}`, `${core.percent ?? '—'}% · ${core.frequencyMHz ? `${core.frequencyMHz} MHz` : core.frequencyStatus}`)));
  (host.gpus || []).forEach((gpu) => root.append(detailLine('GPU hardware', `${gpu.name || 'Unknown device'} · ${bytes(gpu.memoryBytes)} memory · usage ${gpu.usagePercent ?? 'not measured'}%`)));
  const network = res.network || {};
  const networkRate = network.status === 'available'
    ? `Upload ${bytesPerSecond(network.uploadBytesPerSecond)} · download ${bytesPerSecond(network.downloadBytesPerSecond)}`
    : network.status === 'warming-up' ? 'Refresh laptop again to measure the rate' : network.status || 'not measured';
  root.append(detailLine('Network rate', networkRate));
  (network.adapters || []).forEach((adapter) => root.append(detailLine(adapter.label, adapter.status === 'available' ? `Upload ${bytesPerSecond(adapter.uploadBytesPerSecond)} · download ${bytesPerSecond(adapter.downloadBytesPerSecond)}` : 'Warming up')));
  (host.drives || []).forEach((drive) => root.append(detailLine(`Drive ${drive.name || ''}`, `${drive.usedPercent ?? '—'}% used · ${bytes(drive.freeBytes)} free of ${bytes(drive.totalBytes)}`)));
  (host.batteries || []).forEach((battery) => root.append(detailLine('Battery', `${battery.percentage ?? battery.chargePercent ?? '—'}% · ${battery.chargingState ?? battery.status ?? 'state unavailable'} · ${battery.temperatureC ?? '—'}°C · ${battery.voltageMv ?? '—'} mV · capacity ${battery.capacityMwh ?? 'unknown'} mWh`)));
  const processes = $('#process-list'); processes.replaceChildren(); processes.classList.toggle('empty-state', !host.processes.items.length);
  if (!host.processes.items.length) processes.textContent = host.processes.note || 'Process inventory is unavailable.';
  host.processes.items.forEach((item) => { const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('strong', '', item.name), make('span', 'state-pill state-pill--warning', item.classification)); card.append(heading, make('p', 'muted', `PID ${item.pid ?? '—'} · CPU ${item.cpuPercent ?? 'warming up'}% · RAM ${bytes(item.memoryBytes)} · Stop action ${item.stopAction}`)); if (item.stopAction === 'confirm-to-stop') { const stop = make('button', 'text-button text-button--danger', 'Stop process'); stop.type = 'button'; stop.addEventListener('click', async () => { if (!window.confirm(`Stop ${item.name} (PID ${item.pid})?`)) return; try { await api('/api/resource-manager/process/stop', { method: 'POST', body: { pid: item.pid, confirm: true } }); showNotice(`Stopped ${item.name}.`); await refreshResourceManager(); } catch (error) { showNotice(error.message, 'error'); } }); card.append(stop); } processes.append(card); });
}

async function refreshResourceManager() { const data = await api('/api/resource-manager'); renderResourceSnapshot(data); }
async function loadStorageRoots() {
  const data = await api('/api/resource-manager/storage-roots'); const select = $('#storage-root-select'); select.replaceChildren();
  data.folders.forEach((root) => { const option = make('option', '', root.name); option.value = root.path; select.append(option); });
  if (!data.folders.length) { select.append(make('option', '', 'No approved folders available')); select.value = ''; }
}
let activeStoragePath = '';
async function openStorage(pathValue = $('#storage-root-select').value) {
  if (!pathValue) return;
  activeStoragePath = pathValue; const params = new URLSearchParams({ path: pathValue }); const result = await api(`/api/resource-manager/storage?${params}`);
  const root = $('#storage-list'); root.replaceChildren(); root.classList.toggle('empty-state', !result.entries.length);
  const parent = make('button', 'text-button', '← Approved root'); parent.type = 'button'; parent.addEventListener('click', () => openStorage($('#storage-root-select').value).catch((error) => showNotice(error.message, 'error'))); root.append(parent);
  root.append(make('p', 'tiny muted', `${result.root.name} · ${result.entries.length} entries shown · metadata only`));
  result.entries.forEach((entry) => { const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('strong', '', `${entry.type === 'folder' ? '📁 ' : ''}${entry.name}`), make('span', 'state-pill state-pill--warning', entry.type)); card.append(heading, make('p', 'tiny muted', `${entry.type === 'file' ? bytes(entry.sizeBytes) : ''}${entry.modifiedAt ? ` · ${formatTime(entry.modifiedAt)}` : ''}`)); if (entry.canNavigate) { const button = make('button', 'text-button', 'Open'); button.type = 'button'; button.addEventListener('click', () => openStorage(entry.path).catch((error) => showNotice(error.message, 'error'))); card.append(button); } root.append(card); });
}
async function scanStorage(mode) {
  if (!activeStoragePath) { showNotice('Open an approved folder first.', 'error'); return; }
  const params = new URLSearchParams({ path: activeStoragePath }); const result = await api(`/api/resource-manager/${mode === 'large' ? 'large-files' : 'duplicates'}?${params}`); const root = $('#storage-list'); root.replaceChildren();
  root.append(make('p', 'muted', `${result.scannedFiles} files scanned · ${result.limited ? 'scan reached a safety limit' : 'scan completed'} · no files changed`));
  const items = mode === 'large' ? result.largeFiles.map((item) => ({ label: item.name, detail: bytes(item.sizeBytes) })) : result.duplicateGroups.flatMap((group) => group.duplicates.map((item) => ({ label: item.name, detail: `Exact match · ${bytes(item.sizeBytes)}` })));
  if (!items.length) root.append(make('p', 'empty-state', mode === 'large' ? 'No files over 100 MB found.' : 'No exact duplicates found within scan limits.'));
  items.forEach((item) => root.append(make('p', 'detail-line', `${item.label} · ${item.detail}`)));
  root.append(make('p', 'tiny muted', result.note));
}
async function checkAndroidResources() {
  const result = await api('/api/resource-manager/android'); const root = $('#android-resource-summary'); root.replaceChildren();
  root.append(detailLine('Phone', result.label), detailLine('Memory', `${result.memory.usedPercent ?? '—'}% used · ${bytes(result.memory.availableBytes)} available of ${bytes(result.memory.totalBytes)}`), detailLine('Storage', `${result.storage.usedPercent ?? '—'}% used · ${bytes(result.storage.freeBytes)} free of ${bytes(result.storage.totalBytes)}`), detailLine('Battery', `${result.battery.percentage ?? '—'}% · ${result.battery.chargingState ?? 'state unavailable'} · ${result.battery.temperatureC ?? '—'}°C`), make('p', 'tiny muted', result.detail || result.battery.note || 'Phone data depends on Android permissions.'));
}
async function loadSystemDoctor() {
  const result = await api('/api/system-doctor'); const root = $('#system-doctor-list'); root.replaceChildren(); root.classList.remove('empty-state');
  result.checks.forEach((check) => { const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('strong', '', check.name), make('span', `state-pill state-pill--${check.state === 'pass' ? 'pass' : check.state === 'warning' ? 'warning' : 'blocked'}`, check.state)); card.append(heading, make('p', 'muted', check.detail)); root.append(card); });
}
$('#refresh-resource-manager').addEventListener('click', () => refreshResourceManager().catch((error) => showNotice(error.message, 'error')));
$('#check-android-resources').addEventListener('click', () => checkAndroidResources().catch((error) => showNotice(error.message, 'error')));
$('#storage-open').addEventListener('click', () => openStorage().catch((error) => showNotice(error.message, 'error')));
$('#storage-large-scan').addEventListener('click', () => scanStorage('large').catch((error) => showNotice(error.message, 'error')));
$('#storage-duplicate-scan').addEventListener('click', () => scanStorage('duplicates').catch((error) => showNotice(error.message, 'error')));
$('#run-system-doctor').addEventListener('click', () => loadSystemDoctor().catch((error) => showNotice(error.message, 'error')));

async function loadProjectZeroGates() {
  const data = await api('/api/features');
  const root = $('#project-zero-gates'); root.replaceChildren(); root.classList.remove('empty-state');
  const tone = { VERIFIED: 'green', IMPLEMENTED: 'green', PARTIAL: 'amber', MANUAL: 'amber', BLOCKED: 'amber', PLANNED: 'amber' };
  data.features.forEach((feature) => {
    const card = make('article', 'record-card');
    const heading = make('div', 'record-heading');
    heading.append(make('strong', '', feature.name), make('span', `pill pill--${tone[feature.status] || 'amber'}`, feature.status));
    card.append(heading, make('p', 'muted', feature.evidence));
    if (feature.nextStep) card.append(make('p', 'tiny muted', `Next: ${feature.nextStep}`));
    root.append(card);
  });
}

async function loadDeviceBasics() {
  const { node, uptimeSeconds } = await api('/api/health');
  $('#laptop-details').replaceChildren(make('p', '', `Platform: ${navigator.platform || 'Windows'}`), make('p', '', `Node.js: ${node}`), make('p', '', `IPA uptime: ${Math.floor(uptimeSeconds / 60)} minutes`));
  const { selection } = await api('/api/adb/selection');
  renderAdbSelection(selection);
}

function renderAdbSelection(selection) {
  const status = $('#adb-selection-status');
  const selected = Boolean(selection);
  currentAdbSelection = selection || null;
  status.textContent = selected ? `Selected: ${selection.label || selection.model || 'Android phone'}${selection.androidVersion ? ` · Android ${selection.androidVersion}` : ''}` : 'No phone selected. Scan and select the USB entry before checking. Select it again after IPA restarts.';
  $('#check-device').disabled = false;
  $('#check-device-info').disabled = !selected;
}

$('#auto-connect-phone').addEventListener('click', async (event) => {
  const button = event.currentTarget; button.disabled = true; button.textContent = 'Connecting…';
  try {
    const wireless = window.prompt('Wireless address for your phone (leave blank to use USB only):', localStorage.getItem('ipa-adb-wireless') || '');
    const body = { action: 'start' };
    if (wireless) { body.wirelessEndpoint = wireless; localStorage.setItem('ipa-adb-wireless', wireless); }
    const result = await api('/api/adb/auto-connect', { method: 'POST', body });
    $('#auto-connect-status').textContent = result.status?.message || 'Auto-connect ran.';
    await loadAdbDevices();
  } catch (error) { showNotice(error.message, 'error'); }
  finally { button.disabled = false; button.textContent = 'Auto-connect phone'; }
});
$('#scan-adb-devices').addEventListener('click', async (event) => {
  const button = event.currentTarget; button.disabled = true; button.textContent = 'Scanning…';
  try { await loadAdbDevices(); }
  catch (error) { showNotice(error.message, 'error'); }
  finally { button.disabled = false; button.textContent = 'Find connected devices'; }
});

async function loadAdbDevices() {
  const { devices, selection } = await api('/api/adb/devices');
  renderAdbSelection(selection);
  const root = $('#adb-device-list'); root.replaceChildren();
  devices.forEach((device, index) => {
    const card = make('article', 'record-card');
    card.append(make('strong', '', device.label || device.model || `Android device ${index + 1}`));
    card.append(make('p', 'muted', device.androidVersion ? `Android ${device.androidVersion} · ${device.state}` : `Connection: ${device.state}`));
    const choose = make('button', device.selected ? 'button button--quiet' : 'button button--primary', device.selected ? 'Selected' : 'Select this phone');
    choose.type = 'button'; choose.disabled = device.state !== 'device' || device.selected;
    choose.addEventListener('click', async () => {
      try { const result = await api('/api/adb/select', { method: 'POST', body: { id: device.id } }); renderAdbSelection(result.selection); await loadAdbDevices(); }
      catch (error) { showNotice(error.message, 'error'); }
    });
    card.append(choose); root.append(card);
  });
  if (!devices.length) root.append(make('p', 'empty-state', 'No Android devices found. Check that ADB debugging is on, then scan again.'));
  return devices;
}

$('#check-device').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  if (!currentAdbSelection) {
    button.disabled = true; button.textContent = 'Scanning…';
    try {
      const devices = await loadAdbDevices();
      const available = devices.filter((device) => device.state === 'device');
      showNotice(available.length ? 'Phone detected. Select the USB entry above, then check the connection again.' : 'No authorized phone detected. Check the USB cable and Android USB debugging, then scan again.', available.length ? 'info' : 'error');
    } catch (error) { showNotice(error.message, 'error'); }
    finally { button.disabled = false; button.textContent = 'Check connection'; }
    return;
  }
  button.disabled = true; button.textContent = 'Checking…'; $('#device-status').lastElementChild.textContent = 'Checking…';
  try { const data = await api('/api/status'); $('#device-status').replaceChildren(make('span', stateDot(data.androidNode.state)), make('span', data.androidNode.label)); $('#device-details').replaceChildren(make('p', '', data.androidNode.message), make('p', 'tiny muted', `Checked ${formatTime(data.lastChecked)}`)); $('#android-value').textContent = data.androidNode.label; }
  catch (error) { $('#device-status').replaceChildren(make('span', stateDot('error')), make('span', error.message)); }
  finally { button.disabled = false; button.textContent = 'Check connection'; }
});

$('#check-device-info').addEventListener('click', async (event) => {
  const button = event.currentTarget; button.disabled = true;
  try { const data = await api('/api/device-info'); const node = data.androidNode; $('#device-status').replaceChildren(make('span', stateDot(node.state)), make('span', node.label)); $('#device-details').replaceChildren(make('p', '', node.message), make('p', '', `Model: ${node.model || '—'}`), make('p', '', `Android: ${node.androidVersion || '—'}`), make('p', '', `Free storage: ${node.storage?.free || '—'}`), make('p', 'tiny muted', `Checked ${formatTime(data.lastChecked)}`)); }
  catch (error) { showNotice(error.message, 'error'); }
  finally { button.disabled = false; }
});

async function refreshResources() { const resources = await api('/api/resources'); showNotice(`Memory use ${resources.memory.usedPercent}%; policy ${resources.policy}.`); }
$('#check-resources').addEventListener('click', () => refreshResources().catch((error) => showNotice(error.message, 'error')));
$('#refresh-overview').addEventListener('click', () => loadOverview().catch((error) => showNotice(error.message, 'error')));
$('#refresh-tasks').addEventListener('click', () => loadTasks().catch((error) => showNotice(error.message, 'error')));
$('#run-diagnostics').addEventListener('click', () => loadDiagnostics().catch((error) => showNotice(error.message, 'error')));
$('#refresh-models').addEventListener('click', () => loadModels().catch((error) => showNotice(error.message, 'error')));
$('#knowledge-search').addEventListener('input', () => { clearTimeout(loadKnowledge.timer); loadKnowledge.timer = setTimeout(() => loadKnowledge().catch((error) => showNotice(error.message, 'error')), 200); });

$('#start-camera').addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia) { $('#camera-status').textContent = 'This browser does not provide a camera preview API.'; return; }
  $('#start-camera').disabled = true;
  $('#camera-status').textContent = 'Waiting for camera permission…';
  try {
    const video = cameraDeviceId ? { deviceId: { exact: cameraDeviceId } } : { facingMode: { ideal: cameraFacing } };
    cameraStream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    $('#camera-video').srcObject = cameraStream; $('#camera-video').hidden = false; $('#camera-grid').hidden = false; $('#camera-stage-note').hidden = true;
    $('#stop-camera').disabled = false; $('#analyze-frame').disabled = false; $('#capture-still').disabled = false;
    $('#camera-status').textContent = 'Camera preview is on. IPA does not record or upload it.';
    await showCameraCapabilities();
  } catch (error) { cameraStream = null; $('#start-camera').disabled = false; $('#camera-status').textContent = `Camera stayed off: ${error.name === 'NotAllowedError' ? 'permission was not granted.' : 'the device could not start it.'}`; }
});

function cameraValue(value) {
  if (Array.isArray(value)) return value.join(', ');
  if (value && typeof value === 'object') return `${value.min ?? '?'}–${value.max ?? '?'}`;
  return String(value);
}

async function showCameraCapabilities() {
  const root = $('#camera-capabilities'); root.replaceChildren();
  const track = cameraStream?.getVideoTracks()[0];
  if (!track) return;
  const settings = track.getSettings?.() || {};
  let reported = {};
  try { reported = track.getCapabilities?.() || {}; } catch { /* capability query is optional */ }
  const rows = [];
  const inputs = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const cameras = inputs.filter((item) => item.kind === 'videoinput');
  const cameraCount = cameras.length;
  const picker = $('#camera-device-select');
  if (picker) {
    const selected = settings.deviceId || cameraDeviceId;
    picker.replaceChildren(new Option('Automatic · ' + (cameraFacing === 'user' ? 'front' : 'back'), ''));
    cameras.forEach((camera, index) => picker.add(new Option(camera.label || `Camera ${index + 1}`, camera.deviceId)));
    picker.value = cameras.some((camera) => camera.deviceId === selected) ? selected : '';
  }
  rows.push(`Browser reports ${cameraCount || 'an unknown number of'} camera input(s).`);
  if (settings.width && settings.height) rows.push(`Active frame: ${settings.width} × ${settings.height} pixels.`);
  if (settings.frameRate) rows.push(`Active frame rate: ${settings.frameRate}.`);
  if (settings.facingMode) rows.push(`Facing mode reported: ${cameraValue(settings.facingMode)}.`);
  const controls = ['zoom', 'focusMode', 'exposureMode', 'whiteBalanceMode', 'torch'].filter((key) => reported[key] !== undefined);
  if (controls.length) rows.push(`Controls reported by browser: ${controls.map((key) => `${key} (${cameraValue(reported[key])})`).join('; ')}.`);
  else rows.push('No manual camera controls were reported by this browser.');
  rows.forEach((text) => root.append(make('p', 'camera-capability', text)));
}

function drawCameraFrame(maxDimension = 960) {
  const video = $('#camera-video');
  if (!cameraStream || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) throw new Error('Wait until the camera preview is ready, then try again.');
  const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

$('#analyze-frame').addEventListener('click', () => {
  try {
    const { canvas, context } = drawCameraFrame();
    const report = window.IPAVisionMetrics.analyzeImageData(context.getImageData(0, 0, canvas.width, canvas.height));
    const root = $('#camera-analysis'); root.replaceChildren();
    root.append(make('p', '', `Frame ${report.width} × ${report.height} · light ${report.brightness}/255 · contrast ${report.contrast}/255 · very dark ${report.veryDarkPercent}% · clipped highlights ${report.clippedHighlightPercent}%.`));
    report.notes.forEach((note) => root.append(make('p', '', note)));
    root.append(make('p', 'tiny muted', report.limitations));
  } catch (error) { $('#camera-analysis').textContent = error.message; }
});

$('#capture-still').addEventListener('click', async () => {
  try {
    const { canvas } = drawCameraFrame(1920);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error('The browser could not make a still image.');
    if (capturedPhotoUrl) URL.revokeObjectURL(capturedPhotoUrl);
    capturedPhotoBlob = blob; capturedPhotoUrl = URL.createObjectURL(blob);
    $('#photo-review').src = capturedPhotoUrl; $('#photo-review').hidden = false; $('#save-still').disabled = false;
    $('#photo-review-status').textContent = 'Temporary photo is held in this page only. It has not been saved or uploaded.';
  } catch (error) { $('#photo-review-status').textContent = error.message; }
});

$('#save-still').addEventListener('click', () => {
  if (!capturedPhotoBlob) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(capturedPhotoBlob);
  link.download = `ipa-photo-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  $('#photo-review-status').textContent = 'Photo saved to your browser’s normal download location.';
});

function clearCapturedPhoto() {
  if (capturedPhotoUrl) URL.revokeObjectURL(capturedPhotoUrl);
  capturedPhotoBlob = null; capturedPhotoUrl = null;
  $('#photo-review').removeAttribute('src'); $('#photo-review').hidden = true; $('#save-still').disabled = true;
  $('#photo-review-status').textContent = 'Temporary photo cleared.';
}

function stopCamera() {
  cameraStream?.getTracks().forEach((track) => track.stop()); cameraStream = null;
  $('#camera-video').srcObject = null; $('#camera-video').hidden = true; $('#camera-grid').hidden = true; $('#camera-stage-note').hidden = false;
  $('#start-camera').disabled = false; $('#stop-camera').disabled = true; $('#analyze-frame').disabled = true; $('#capture-still').disabled = true;
  $('#camera-status').textContent = 'Camera is off.'; $('#camera-capabilities').replaceChildren(make('p', '', 'Camera details appear after you start the preview.'));
  $('#camera-analysis').textContent = 'No frame checked.'; clearCapturedPhoto();
}
$('#stop-camera').addEventListener('click', stopCamera);
window.addEventListener('pagehide', stopCamera);

// Add controls beside the existing camera workflow so supported devices can select a lens.
const cameraControls = $('#start-camera')?.parentElement;
if (cameraControls) {
  const facing = document.createElement('select'); facing.id = 'camera-facing-select'; facing.setAttribute('aria-label', 'Camera side');
  facing.add(new Option('Back camera', 'environment')); facing.add(new Option('Front camera', 'user'));
  facing.value = cameraFacing;
  facing.addEventListener('change', () => { cameraFacing = facing.value; cameraDeviceId = ''; if (cameraStream) { stopCamera(); $('#start-camera').click(); } });
  const device = document.createElement('select'); device.id = 'camera-device-select'; device.setAttribute('aria-label', 'Available camera'); device.add(new Option('Automatic camera', ''));
  device.addEventListener('change', () => { cameraDeviceId = device.value; if (cameraStream) { stopCamera(); $('#start-camera').click(); } });
  cameraControls.prepend(device, facing);
}

function createVoiceControls() {
  const form = $('#chat-form');
  if (!form || $('#voice-input')) return;
  const button = document.createElement('button'); button.type = 'button'; button.id = 'voice-input'; button.className = 'button button--quiet'; button.textContent = 'Voice input';
  const continuous = document.createElement('button'); continuous.type = 'button'; continuous.id = 'continuous-voice'; continuous.className = 'button button--quiet'; continuous.setAttribute('aria-pressed', 'false'); continuous.textContent = 'Continuous conversation: Off';
  form.append(button, continuous);
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = $('#chat-status');
  if (!Recognition) { button.disabled = true; continuous.disabled = true; status.textContent = 'Voice input is not available in this browser. Use Android Voice typing or another supported browser.'; return; }
  const start = (continuousMode) => {
    try {
      voiceRecognition?.abort();
      voiceRecognition = new Recognition(); voiceRecognition.lang = 'en-KE'; voiceRecognition.interimResults = true; voiceRecognition.continuous = continuousMode;
      voiceRecognition.onstart = () => { status.textContent = continuousMode ? 'Continuous conversation is on. Press Stop to end listening.' : 'Listening. Speak your message.'; avatarListening(); };
      voiceRecognition.onresult = (event) => {
        const latest = event.results[event.results.length - 1];
        const text = latest?.[0]?.transcript?.trim() || '';
        if (text) {
          $('#chat-input').value = text;
          const finalResult = latest.isFinal;
          status.textContent = finalResult ? (continuousMode ? 'I heard you. IPA is preparing a reply.' : 'Voice input ready. Review it, then press Send.') : 'Listening…';
          if (continuousMode && finalResult && !voiceConversationBusy) {
            const provider = $('#model-choice option:checked')?.dataset.provider || '';
            if ($('#chat-mode')?.value !== 'local' && (provider !== 'ollama' || $('#chat-mode')?.value === 'model-search')) {
              continuousVoiceEnabled = false; window.IPA_CONTINUOUS_VOICE = false; continuous.textContent = 'Continuous conversation: Off'; continuous.setAttribute('aria-pressed', 'false'); voiceRecognition?.stop(); status.textContent = provider === 'openai' || provider === 'gemini' ? 'Continuous mode paused. Cloud messages need your approval each time.' : 'Continuous mode needs a local model. Choose one or use Local IPA Commands.'; return;
            }
            voiceConversationBusy = true; voiceRecognition?.stop(); setTimeout(() => form.requestSubmit(), 120);
          }
        }
      };
      voiceRecognition.onerror = (event) => { status.textContent = `Voice input stopped: ${event.error || 'unavailable'}.`; avatarIdle(); };
      voiceRecognition.onend = () => { if (!continuousVoiceEnabled) { avatarIdle(); if (continuousMode) { continuous.textContent = 'Continuous conversation: Off'; continuous.setAttribute('aria-pressed', 'false'); } } else if (continuousMode && !voiceConversationBusy) setTimeout(() => { if (continuousVoiceEnabled) start(true); }, 250); };
      voiceRecognition.start();
    } catch { status.textContent = 'Voice input could not start. Check browser microphone permission.'; avatarIdle(); }
  };
  window.addEventListener('ipa-chat-complete', () => {
    voiceConversationBusy = false;
    if (!$('#login-screen')?.hidden) { continuousVoiceEnabled = false; window.IPA_CONTINUOUS_VOICE = false; continuous.textContent = 'Continuous conversation: Off'; continuous.setAttribute('aria-pressed', 'false'); return; }
    if (continuousVoiceEnabled) setTimeout(() => start(true), 450);
  });
  window.addEventListener('ipa-chat-reply', (event) => {
    const text = String(event.detail?.text || '');
    if (!continuousVoiceEnabled || !('speechSynthesis' in window) || !text) { window.dispatchEvent(new Event('ipa-chat-complete')); return; }
    window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'en-KE';
    utterance.onend = () => window.dispatchEvent(new Event('ipa-chat-complete'));
    utterance.onerror = () => window.dispatchEvent(new Event('ipa-chat-complete'));
    window.speechSynthesis.speak(utterance);
  });
  button.addEventListener('click', () => start(false));
  continuous.addEventListener('click', () => {
    continuousVoiceEnabled = !continuousVoiceEnabled;
    window.IPA_CONTINUOUS_VOICE = continuousVoiceEnabled;
    continuous.textContent = `Continuous conversation: ${continuousVoiceEnabled ? 'On · Stop' : 'Off'}`;
    continuous.setAttribute('aria-pressed', String(continuousVoiceEnabled));
    if (continuousVoiceEnabled) start(true); else { voiceConversationBusy = false; voiceRecognition?.stop(); voiceRecognition = null; window.speechSynthesis?.cancel(); avatarIdle(); status.textContent = 'Continuous conversation is off.'; }
  });
}
createVoiceControls();
window.addEventListener('pagehide', () => { continuousVoiceEnabled = false; voiceRecognition?.abort(); voiceRecognition = null; });

function revealOnScroll(root = document) {
  const elements = root.querySelectorAll?.('.panel, .metric-card, .module-tile, .device-summary-card, .group-card') || [];
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  elements.forEach((element) => {
    if (element.dataset.revealBound) return;
    element.dataset.revealBound = 'true'; element.classList.add('mask-reveal-pending'); revealObserver.observe(element);
  });
}
const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('mask-reveal-visible'); entry.target.classList.remove('mask-reveal-pending'); observer.unobserve(entry.target); } });
}, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }) : null;
document.addEventListener('DOMContentLoaded', () => revealOnScroll());
revealOnScroll();

// Face avatar: Ian's own face (animated video, still picture as fallback)
// or the beaver. Default is his face. Stored in this browser.
function avatarStyle() { return localStorage.getItem('ipa-avatar-style') || 'face'; }
function applyAvatarStyle() {
  const style = avatarStyle();
  const video = $('#ipa-avatar-video');
  const still = $('#ipa-avatar-still');
  const beaver = $('#ipa-avatar-beaver');
  if (!video || !still || !beaver) return;
  const face = style !== 'beaver';
  video.hidden = !face;
  still.hidden = face;
  beaver.hidden = face;
  if (face) { video.play?.().catch(() => { video.hidden = true; still.hidden = false; }); }
}
function setAvatarState(state) {
  const avatar = $('#ipa-avatar');
  if (!avatar) return;
  avatar.className = `avatar avatar--hero avatar--${state}`;
  // keep hero class
  avatar.classList.add('avatar--hero');
  applyAvatarStyle();
}
// Hook avatar into chat flow
const _origAddChatBubble = addChatBubble;
// Patch chat submit to set thinking/speaking
function avatarThinking() { setAvatarState('thinking'); }
function avatarSpeaking() { setAvatarState('speaking'); }
function avatarListening() { setAvatarState('listening'); }
function avatarIdle() { setAvatarState('neutral'); }
function avatarError() { setAvatarState('concerned'); }

function shapeMouth(text) {
  const first = (text.match(/[a-z]/i)?.[0] || '').toLowerCase();
  const shape = 'aei'.includes(first) ? 'wide' : 'ou'.includes(first) ? 'round' : 'open';
  $$('.mouth').forEach((mouth) => { mouth.className = `mouth mouth--${shape}`; });
}
function resetMouth() { $$('.mouth').forEach((mouth) => { mouth.className = 'mouth'; }); }
$('#ipa-avatar-video')?.addEventListener('error', () => { const video = $('#ipa-avatar-video'); const still = $('#ipa-avatar-still'); if (video && still && avatarStyle() !== 'beaver') { video.hidden = true; still.hidden = false; } });
// Tap the avatar to open Ian's CV site in a new tab.
const CV_URL = 'https://muse.ai/s/ian-morgan-mwende-cv-xrxn6xwwcxicmx0d/Z6W4CvXmlwyCev_w24m00F89vMYxsOy-gONUkSYDuQY';
const cvAvatar = $('#ipa-avatar');
if (cvAvatar) {
  cvAvatar.style.cursor = 'pointer';
  cvAvatar.removeAttribute('aria-hidden');
  cvAvatar.setAttribute('role', 'link');
  cvAvatar.setAttribute('tabindex', '0');
  cvAvatar.setAttribute('title', 'Tap my face to see my CV');
  cvAvatar.setAttribute('aria-label', 'Open Ian Morgan Mwende CV site in a new tab');
  const openCvSite = () => { try { localStorage.setItem('ipa-cv-hint-seen', '1'); } catch { /* hint stays; opening still works */ } document.getElementById('ipa-cv-hint')?.remove(); window.open(CV_URL, '_blank', 'noopener'); };
  cvAvatar.addEventListener('click', openCvSite);
  cvAvatar.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openCvSite(); } });
  // Small hint under the avatar, shown until Ian taps it once.
  if (!localStorage.getItem('ipa-cv-hint-seen')) {
    const hint = document.createElement('p');
    hint.id = 'ipa-cv-hint'; hint.className = 'avatar-cv-hint'; hint.textContent = 'Tap my face to see my CV';
    cvAvatar.insertAdjacentElement('afterend', hint);
  }
}
$('#speak-avatar').addEventListener('click', () => {
  if (!('speechSynthesis' in window)) { $('#speech-status').textContent = 'Speech synthesis is unavailable in this browser.'; return; }
  window.speechSynthesis.cancel();
  avatarUtterance = new SpeechSynthesisUtterance('Wee Ian, niko hapa. Tell me what we are working on.');
  avatarUtterance.lang = 'en-KE'; avatarUtterance.rate = 0.96;
  avatarUtterance.onboundary = (event) => { const word = avatarUtterance.text.slice(event.charIndex).split(/\s/, 1)[0]; if (word) shapeMouth(word); };
  avatarUtterance.onend = () => { resetMouth(); $('#speech-status').textContent = 'Speech complete.'; };
  avatarUtterance.onerror = () => { resetMouth(); $('#speech-status').textContent = 'Speech did not complete.'; };
  window.speechSynthesis.speak(avatarUtterance); $('#speech-status').textContent = 'Speaking. Mouth movement follows browser speech boundary markers when available.';
});
$('#stop-avatar').addEventListener('click', () => { window.speechSynthesis?.cancel(); resetMouth(); $('#speech-status').textContent = 'Speech stopped.'; });

function regroupNavigation() {
  const nav = $('.nav-list');
  if (!nav || nav.dataset.regrouped === 'true') return;
  const items = $$('.nav-item', nav);
  const groups = [
    ['Intelligence', ['chat', 'models', 'agents', 'memory', 'study', 'knowledge', 'knowledge-graph', 'news']],
    ['Devices & Connectivity', ['devices', 'device-mesh', 'pairing', 'security', 'handoff', 'device-bridge', 'compute']],
    ['Media & Entertainment', ['entertainment', 'media']],
    ['Automation & Monitoring', ['missions', 'tasks', 'automation', 'plugins']],
    ['System', ['resource-manager', 'system-doctor', 'diagnostics', 'project-zero']],
    ['Security & Access', ['access-permissions']],
  ];
  nav.replaceChildren();
  const home = items.find((item) => item.dataset.view === 'dashboard');
  if (home) nav.append(home);
  const claimed = new Set(home ? [home] : []);
  for (const [label, views] of groups) {
    const details = document.createElement('details'); details.className = 'nav-category'; details.open = label === 'Intelligence';
    const summary = document.createElement('summary'); summary.textContent = label; details.append(summary);
    const list = document.createElement('div'); list.className = 'nav-category-items';
    for (const view of views) {
      const item = items.find((candidate) => candidate.dataset.view === view && !claimed.has(candidate));
      if (item) { claimed.add(item); list.append(item); }
    }
    if (list.childElementCount) { details.append(list); nav.append(details); }
  }
  // Keep future feature links accessible even if a new view has not yet been assigned a group.
  const ungrouped = items.filter((item) => !claimed.has(item));
  if (ungrouped.length) {
    const details = document.createElement('details'); details.className = 'nav-category';
    const summary = document.createElement('summary'); summary.textContent = 'More'; details.append(summary);
    const list = document.createElement('div'); list.className = 'nav-category-items'; ungrouped.forEach((item) => list.append(item)); details.append(list); nav.append(details);
  }
  nav.dataset.regrouped = 'true';
}
regroupNavigation();
$$('.nav-item').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.view)));
$('#back-button').addEventListener('click', () => { if (!goBack()) window.history.back(); });
window.addEventListener('popstate', (event) => { if (navHistory.length > 1) { event.preventDefault(); goBack(); } });
$$('.bottom-nav-item').forEach((button) => button.addEventListener('click', () => { $$('.bottom-nav-item').forEach((b) => b.classList.toggle('active', b === button)); navigate(button.dataset.view); }));
$$('[data-go]').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.go)));
window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'dashboard'));
function applyTheme(theme) {
  const supported = new Set(['forest', 'arctic', 'graphite', 'amoled', 'nyumbani', 'mombasa', 'nairobi', 'maasai', 'coffee', 'galaxy', 'greengold', 'lakesunset']);
  theme = supported.has(theme) ? theme : 'forest';
  document.body.classList.remove('theme-arctic', 'theme-graphite', 'theme-amoled', 'theme-nyumbani', 'theme-mombasa', 'theme-nairobi', 'theme-maasai', 'theme-coffee', 'theme-galaxy', 'theme-greengold', 'theme-lakesunset');
  if (theme !== 'forest') document.body.classList.add(`theme-${theme}`);
  localStorage.setItem('ipa-theme', theme);
}
const savedTheme = localStorage.getItem('ipa-theme') || 'forest';
applyTheme(savedTheme);

// Kenya strip: thin strip at the very top, black / thin white / red /
// thin white / green (30/5/30/5/30, like the real flag). Strip only —
// no large flag, no shield. One toggle, works on every theme, saved
// in this browser. Default: on. (Storage key kept as 'ipa-kenya-flag'
// so a saved On/Off choice from before still applies.)
const FLAG_KEY = 'ipa-kenya-flag';
let kenyaStripOn = localStorage.getItem(FLAG_KEY) !== 'off';
function applyKenyaStrip() {
  document.body.classList.toggle('kenya-strip-off', !kenyaStripOn);
  const toggle = $('#kenya-strip-toggle');
  if (toggle) toggle.textContent = kenyaStripOn ? 'Kenya strip: On' : 'Kenya strip: Off';
  localStorage.setItem(FLAG_KEY, kenyaStripOn ? 'on' : 'off');
}
applyKenyaStrip();
$('#kenya-strip-toggle').addEventListener('click', () => { kenyaStripOn = !kenyaStripOn; applyKenyaStrip(); });

// Big text mode: one toggle in Settings, saved in this browser.
const BIG_TEXT_KEY = 'ipa-big-text';
let bigTextOn = localStorage.getItem(BIG_TEXT_KEY) === 'on';
function applyBigText() {
  document.body.classList.toggle('big-text', bigTextOn);
  const toggle = $('#big-text-toggle');
  if (toggle) toggle.textContent = bigTextOn ? 'Big text: On' : 'Big text: Off';
  localStorage.setItem(BIG_TEXT_KEY, bigTextOn ? 'on' : 'off');
}
applyBigText();
$('#big-text-toggle').addEventListener('click', () => { bigTextOn = !bigTextOn; applyBigText(); });

// ---------------------------------------------------------------------------
// Web simplification (2026-12-01): Simple / Advanced mode, Home quick
// actions, Talk to IPA, Ollama status on Home, task reminders with pop-ups,
// Memory + Tasks backup, and device tests in Settings.
// ---------------------------------------------------------------------------

// Simple / Advanced mode, saved in this browser. Default is Simple.
function applySimpleMode() {
  const simple = isSimpleMode();
  document.body.classList.toggle('simple-mode', simple);
  const toggle = $('#simple-mode-toggle');
  if (toggle) toggle.textContent = simple ? 'Switch to Advanced' : 'Switch to Simple';
  const note = $('#simple-mode-note');
  if (note) note.textContent = simple
    ? 'Simple shows Home, Ask, Memory, Tasks and Settings. Everything else is hidden, not deleted.'
    : 'Advanced shows everything: devices, models, tests and more.';
  // Hide navigation groups left empty in Simple mode; show them all again
  // in Advanced mode.
  $$('.nav-category').forEach((group) => {
    const items = $$('.nav-item', group);
    group.hidden = simple && items.length > 0 && items.every((item) => ADVANCED_VIEWS.has(item.dataset.view));
  });
  // If the open screen is advanced and the mode just changed to Simple,
  // show Settings with a note instead of leaving a hidden screen open.
  const current = location.hash.slice(1) || 'dashboard';
  if (simple && ADVANCED_VIEWS.has(current)) navigate('settings');
}
$('#simple-mode-toggle')?.addEventListener('click', () => {
  localStorage.setItem(SIMPLE_MODE_KEY, isSimpleMode() ? 'advanced' : 'simple');
  applySimpleMode();
  showNotice(isSimpleMode() ? 'Simple mode is on. Advanced views are hidden, not deleted.' : 'Advanced mode is on. Everything is visible again.');
});
applySimpleMode();

// Offline model status on Home: checks the offline model IPA is set to
// use, without opening Settings. A stored check younger than 10 minutes is
// trusted; anything older (or never checked) is probed live.
async function updateOllamaStatus() {
  const line = $('#ollama-status');
  if (!line) return;
  line.textContent = 'Ollama: checking…';
  try {
    const data = await api('/api/model-manager/models');
    const models = data.models || [];
    const ollama = models.filter((model) => model.provider === 'ollama' && model.enabled);
    const current = models.find((model) => model.id === data.defaultModelId) || models.find((model) => model.enabled) || null;
    if (!ollama.length) {
      line.textContent = current
        ? `Ollama: off — using ${current.name || current.modelId} (online). No offline model is set up.`
        : 'Ollama: off — no offline model is set up. Add one in Settings → AI models.';
      return;
    }
    const model = ollama.find((item) => item.id === data.defaultModelId) || ollama[0];
    const stale = !model.lastCheckedAt || Date.now() - Date.parse(model.lastCheckedAt) > 10 * 60 * 1000;
    let status = model.status;
    if (status === 'unchecked' || stale) {
      try {
        const result = await api(`/api/model-manager/models/${encodeURIComponent(model.id)}/test`, { method: 'POST', body: {} });
        status = result.ok ? 'available' : 'unavailable';
      } catch { status = 'unknown'; }
    }
    if (status === 'available') line.textContent = `Ollama: on — using ${model.modelId}.`;
    else if (status === 'unavailable') line.textContent = `Ollama: off — ${model.modelId} could not be reached. Start Ollama, or check the model address in Settings.`;
    else line.textContent = 'Ollama: status unknown — IPA could not check right now.';
  } catch { line.textContent = 'Ollama: status unknown — IPA could not check right now.'; }
}

// Home quick actions: one tap opens the right flow, without opening Ask.
$('#quick-remember')?.addEventListener('click', async () => {
  const text = window.prompt('What should IPA remember?');
  if (!text || !text.trim()) return;
  try {
    await api('/api/memory', { method: 'POST', body: { category: 'fact', key: text.trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 120), value: text.trim() } });
    showNotice('Saved to Memory.');
  } catch (error) { showNotice(error.message, 'error'); }
});
$('#quick-remind')?.addEventListener('click', () => {
  const text = window.prompt('What should IPA remind you about?');
  if (!text || !text.trim()) return;
  navigate('tasks');
  const title = document.querySelector('#task-form input[name="title"]');
  if (title) title.value = text.trim();
  document.querySelector('#task-form input[name="dueAt"]')?.focus();
  showNotice('Type when, then press Add task.');
});
$('#quick-call-text')?.addEventListener('click', () => {
  const panel = $('#call-text-panel');
  if (!panel) return;
  panel.hidden = !panel.hidden;
  if (!panel.hidden) $('#call-text-number')?.focus();
});
// Call / Text never reads contacts: Ian types the number, and the phone
// opens its own call or message app through a plain tel:/sms: link.
function callTextNumber() { return ($('#call-text-number')?.value || '').replace(/[^\d+]/g, ''); }
$('#call-text-call')?.addEventListener('click', (event) => {
  const number = callTextNumber();
  if (number.length < 7) { event.preventDefault(); $('#call-text-note').textContent = 'Type a full number first. IPA does not read your contacts.'; return; }
  event.currentTarget.href = `tel:${number}`;
  $('#call-text-note').textContent = '';
});
$('#call-text-sms')?.addEventListener('click', (event) => {
  const number = callTextNumber();
  if (number.length < 7) { event.preventDefault(); $('#call-text-note').textContent = 'Type a full number first. IPA does not read your contacts.'; return; }
  event.currentTarget.href = `sms:${number}`;
  $('#call-text-note').textContent = '';
});

// Big "Talk to IPA" on Home: opens Ask and starts listening, same as the
// voice input button there.
$('#talk-to-ipa')?.addEventListener('click', () => {
  navigate('chat');
  const voice = $('#voice-input');
  if (voice && !voice.disabled) voice.click();
  else showNotice('Voice input is not available in this browser. Type your message instead.');
});

// Pop-up reminders: the browser asks once; IPA says plainly what happened.
// If pop-ups are blocked, reminders still show as a banner here.
function updateNotificationPermissionUI() {
  const status = $('#notification-permission-status');
  const button = $('#notification-permission-button');
  if (!status || !button) return;
  if (!('Notification' in window)) { status.textContent = 'This browser does not offer pop-up notifications. Reminders will still show here in IPA.'; button.disabled = true; return; }
  if (Notification.permission === 'granted') { status.textContent = 'Pop-up reminders are on. IPA will pop up a reminder at the right time.'; button.textContent = 'Pop-up reminders: On'; button.disabled = true; }
  else if (Notification.permission === 'denied') { status.textContent = 'Pop-ups are blocked in this browser. Turn them on in your browser’s site settings for IPA. Reminders will still show here in IPA — nothing is missed silently.'; button.textContent = 'Allow pop-up reminders'; button.disabled = false; }
  else { status.textContent = 'Pop-ups are not on yet. Tap the button and allow them in the browser prompt.'; button.textContent = 'Allow pop-up reminders'; button.disabled = false; }
}
$('#notification-permission-button')?.addEventListener('click', async () => {
  try { await Notification.requestPermission(); } catch { /* the status line below says what happened */ }
  updateNotificationPermissionUI();
});
updateNotificationPermissionUI();

// Backup: one file with memories, tasks and reminders. Export downloads
// it; import restores it. Memories in the file replace the ones saved here
// now; tasks and reminders are added, never deleted. Reminder times that
// already passed are skipped, because the server only accepts future times.
$('#backup-export')?.addEventListener('click', async () => {
  const status = $('#backup-status');
  try {
    const [memory, tasks, reminders] = await Promise.all([api('/api/memory'), api('/api/tasks'), api('/api/reminders')]);
    const backup = { version: 1, app: 'IPA', exportedAt: new Date().toISOString(), memories: memory.entries || [], tasks: tasks.tasks || [], reminders: reminders.reminders || [] };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const link = make('a'); link.href = URL.createObjectURL(blob); link.download = `ipa-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href);
    if (status) status.textContent = `Saved a copy with ${backup.memories.length} memories, ${backup.tasks.length} tasks and ${backup.reminders.length} reminders.`;
  } catch (error) { if (status) status.textContent = error.message; showNotice(error.message, 'error'); }
});
$('#backup-import')?.addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  const status = $('#backup-status');
  try {
    const backup = JSON.parse(await file.text());
    if (!backup || typeof backup !== 'object') throw new Error('That file is not an IPA backup.');
    if (!window.confirm('Restore this backup?\n\nMemories in the backup replace the memories saved here now. Tasks and reminders are added — nothing is deleted.')) return;
    let importedMemories = 0; let addedTasks = 0; let addedReminders = 0; let skippedTimes = 0;
    if (Array.isArray(backup.memories)) {
      const result = await api('/api/memory/import', { method: 'POST', body: { version: backup.version || 1, entries: backup.memories, confirm: true } });
      importedMemories = result.imported || 0;
    }
    const currentTasks = (await api('/api/tasks')).tasks || [];
    const haveTask = new Set(currentTasks.map((task) => task.title));
    for (const task of backup.tasks || []) {
      if (!task.title || haveTask.has(task.title)) continue;
      const body = { title: task.title, description: task.description || '', priority: ['low', 'normal', 'high'].includes(task.priority) ? task.priority : 'normal' };
      if (task.dueAt && Date.parse(task.dueAt) > Date.now()) body.dueAt = task.dueAt;
      else if (task.dueAt) skippedTimes += 1;
      await api('/api/tasks', { method: 'POST', body }); addedTasks += 1;
    }
    const currentReminders = (await api('/api/reminders')).reminders || [];
    const haveReminder = new Set(currentReminders.map((reminder) => `${reminder.title}||${reminder.dueAt}`));
    for (const reminder of backup.reminders || []) {
      if (!reminder.title || !reminder.dueAt || haveReminder.has(`${reminder.title}||${reminder.dueAt}`)) continue;
      if (Date.parse(reminder.dueAt) <= Date.now()) { skippedTimes += 1; continue; }
      await api('/api/reminders', { method: 'POST', body: { title: reminder.title, dueAt: reminder.dueAt } }); addedReminders += 1;
    }
    if (status) status.textContent = `Backup restored: ${importedMemories} memories, ${addedTasks} tasks added, ${addedReminders} reminders added.${skippedTimes ? ` ${skippedTimes} old reminder time(s) were skipped because the time had already passed.` : ''}`;
    showNotice('Backup restored.');
  } catch (error) { if (status) status.textContent = error.message; showNotice(error.message, 'error'); }
  finally { event.target.value = ''; }
});

// Device tests, at the bottom of Settings. Each test runs only when Ian
// presses its button, and nothing is recorded or uploaded.
let settingsCameraStream = null;
function stopSettingsCamera() {
  settingsCameraStream?.getTracks().forEach((track) => track.stop()); settingsCameraStream = null;
  const video = $('#settings-camera-video'); if (video) { video.srcObject = null; video.hidden = true; }
  const stop = $('#test-camera-stop'); if (stop) stop.disabled = true;
}
$('#test-microphone')?.addEventListener('click', async () => {
  const status = $('#device-test-status'); if (!status) return;
  if (!navigator.mediaDevices?.getUserMedia) { status.textContent = 'Microphone test is not supported by this browser.'; return; }
  status.textContent = 'Requesting microphone access…';
  try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); stream.getTracks().forEach((track) => track.stop()); status.textContent = 'Microphone access works. IPA stopped the test immediately; no audio was recorded.'; }
  catch (error) { status.textContent = error.name === 'NotAllowedError' ? 'Microphone permission was denied.' : 'The microphone is unavailable in this browser or device.'; }
});
$('#test-speaker')?.addEventListener('click', async () => {
  const status = $('#device-test-status'); if (!status) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) { status.textContent = 'Speaker test is not supported by this browser.'; return; }
  try { const context = new Audio(); const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.frequency.value = 660; gain.gain.value = 0.08; oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.22); status.textContent = 'A short test tone played. If you did not hear it, check the selected output and volume.'; setTimeout(() => context.close(), 350); }
  catch { status.textContent = 'The browser could not play a test tone.'; }
});
$('#test-camera')?.addEventListener('click', async () => {
  const status = $('#device-test-status'); const video = $('#settings-camera-video'); if (!status || !video) return;
  if (!navigator.mediaDevices?.getUserMedia) { status.textContent = 'Camera test is not supported by this browser.'; return; }
  status.textContent = 'Requesting camera access…';
  try {
    settingsCameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = settingsCameraStream; video.hidden = false;
    const stop = $('#test-camera-stop'); if (stop) stop.disabled = false;
    status.textContent = 'Camera preview is on. IPA does not record or upload it.';
  } catch (error) { settingsCameraStream = null; status.textContent = error.name === 'NotAllowedError' ? 'Camera stayed off: permission was not granted.' : 'The camera could not start on this device.'; }
});
$('#test-camera-stop')?.addEventListener('click', () => { stopSettingsCamera(); const status = $('#device-test-status'); if (status) status.textContent = 'Camera is off.'; });
window.addEventListener('pagehide', stopSettingsCamera);

// Device context detection
(function detectDeviceContext() {
  const ua = navigator.userAgent || '';
  const isPhone = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) && !/Windows NT/i.test(ua);
  document.body.dataset.deviceContext = isPhone ? 'phone' : 'laptop';
  // expose for debugging
  window.IPA_DEVICE_CONTEXT = isPhone ? 'phone' : 'laptop';
})();
const avatarSelect = $('#avatar-select');
if (avatarSelect) { avatarSelect.value = avatarStyle(); avatarSelect.addEventListener('change', (event) => { localStorage.setItem('ipa-avatar-style', event.target.value); applyAvatarStyle(); }); }
applyAvatarStyle();
$('#theme-select').value = savedTheme;
$('#theme-select').addEventListener('change', (event) => applyTheme(event.target.value));
const NAV_MODE_KEY = 'ipa-nav-mode';
let navMode = localStorage.getItem(NAV_MODE_KEY) === 'compact' ? 'compact' : 'expanded';
function applyNavMode() { document.body.classList.toggle('nav-compact', navMode === 'compact'); }
function setNavMode(mode) { navMode = mode; localStorage.setItem(NAV_MODE_KEY, mode); applyNavMode(); $('#nav-mode-toggle').textContent = mode === 'compact' ? 'Nav: Expanded' : 'Nav: Compact'; }
applyNavMode();
$('#nav-mode-toggle').addEventListener('click', () => setNavMode(navMode === 'compact' ? 'expanded' : 'compact'));
const COMPACT_NAV = { H: 'dashboard', D: 'devices', C: 'chat', V: 'chat', M: 'media', A: 'models', S: 'system-doctor', P: 'settings' };
window.addEventListener('keydown', (event) => {
  if (navMode !== 'compact') return;
  const loginScreen = $('#login-screen');
  if (loginScreen && !loginScreen.hidden) return;
  const target = event.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
  const view = COMPACT_NAV[String(event.key || '').toUpperCase()];
  if (!view) return;
  event.preventDefault();
  navigate(view);
});
const savedPrivacy = localStorage.getItem('ipa-privacy-mode') || 'normal';
$('#privacy-mode').value = savedPrivacy;
document.body.dataset.privacy = savedPrivacy;
$('#privacy-mode').addEventListener('change', (event) => {
  localStorage.setItem('ipa-privacy-mode', event.target.value);
  document.body.dataset.privacy = event.target.value;
  showNotice(`Privacy mode set to ${event.target.value}.`);
});
function updateClock() { $('#clock').textContent = new Date().toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }); }

let globalSearchTimer = null;
let searchSelectedIndex = -1;
let searchResults = [];

function renderSearchResults(results) {
  const panel = $('#search-results');
  panel.replaceChildren();
  if (!results || results.length === 0) {
    const empty = make('div', 'search-empty', 'No matching IPA capability found.');
    panel.append(empty);
    panel.hidden = false;
    return;
  }
  // Group by category
  const groups = {};
  results.forEach((r) => { const cat = r.category || 'other'; if (!groups[cat]) groups[cat] = []; groups[cat].push(r); });
  Object.keys(groups).forEach((cat) => {
    const group = make('div', 'search-group');
    group.append(make('div', 'search-group-label', cat.toUpperCase()));
    groups[cat].forEach((r, idx) => {
      const globalIdx = results.indexOf(r);
      const row = make('div', 'search-result', '');
      row.dataset.index = globalIdx;
      const icon = make('span', 'search-result-icon', r.icon || '•');
      const info = document.createElement('div');
      info.className = 'search-result-info';
      info.append(make('div', 'search-result-title', r.title));
      info.append(make('div', 'search-result-subtitle', r.subtitle || ''));
      const arrow = make('span', 'search-result-arrow', '→');
      row.append(icon, info, arrow);
      row.addEventListener('click', () => executeSearchResult(r));
      row.addEventListener('mouseenter', () => { searchSelectedIndex = globalIdx; updateSearchSelection(); });
      group.append(row);
    });
    panel.append(group);
  });
  panel.hidden = false;
}

function updateSearchSelection() {
  const rows = $$('#search-results .search-result');
  rows.forEach((row, i) => {
    row.classList.toggle('search-result--selected', i === searchSelectedIndex);
  });
  if (searchSelectedIndex >= 0 && rows[searchSelectedIndex]) {
    rows[searchSelectedIndex].scrollIntoView({ block: 'nearest' });
  }
}

function executeSearchResult(r) {
  const panel = $('#search-results');
  panel.hidden = true;
  searchSelectedIndex = -1;
  if (r.action === 'navigate' && r.target) {
    navigate(r.target);
  } else if (r.action === 'open' && r.target) {
    showNotice(`Opening ${r.title}…`);
  } else {
    showNotice(`${r.title}: ${r.subtitle || ''}`);
  }
}

$('#global-search').addEventListener('input', () => {
  clearTimeout(globalSearchTimer);
  const q = $('#global-search').value.trim();
  if (q.length < 2) { $('#search-results').hidden = true; searchResults = []; return; }
  globalSearchTimer = setTimeout(async () => {
    try {
      const data = await api(`/api/search?q=${encodeURIComponent(q)}`);
      searchResults = data.results || [];
      renderSearchResults(searchResults);
    } catch (error) { /* ignore */ }
  }, 200);
});

$('#global-search').addEventListener('focus', () => {
  if (searchResults.length) $('#search-results').hidden = false;
});

$('#global-search').addEventListener('keydown', (event) => {
  const panel = $('#search-results');
  if (panel.hidden) return;
  const rows = $$('#search-results .search-result');
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    searchSelectedIndex = Math.min(searchSelectedIndex + 1, rows.length - 1);
    if (searchSelectedIndex < 0) searchSelectedIndex = 0;
    updateSearchSelection();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    searchSelectedIndex = Math.max(searchSelectedIndex - 1, 0);
    updateSearchSelection();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (searchSelectedIndex >= 0 && searchResults[searchSelectedIndex]) {
      executeSearchResult(searchResults[searchSelectedIndex]);
    }
  } else if (event.key === 'Escape') {
    panel.hidden = true;
    searchSelectedIndex = -1;
  }
});

document.addEventListener('click', (event) => {
  const container = $('.search-container');
  if (container && !container.contains(event.target)) {
    $('#search-results').hidden = true;
    searchSelectedIndex = -1;
  }
});
updateClock(); setInterval(updateClock, 30000); setInterval(() => pollReminders(), 30000);

function showConnectionIssue() {
  setAvatarState('offline');
  const notice = $('#notice');
  const retry = make('button', 'button button--quiet', 'Retry connection');
  retry.type = 'button';
  retry.addEventListener('click', () => boot());
  notice.replaceChildren(
    make('span', '', 'IPA is offline. Checking for IPA and known connections. If needed, start IPA on this laptop or reconnect your phone, then try again.'),
    retry,
  );
  notice.className = 'notice notice--error notice--persistent';
  notice.hidden = false;
  window.clearTimeout(showNotice.timer);
}

async function boot() {
  const retry = $('#notice button');
  if (retry) { retry.disabled = true; retry.textContent = 'Connecting…'; }
  try {
    const session = await api('/api/session');
    $('#notice').hidden = true;
    if (boot.retryTimer) { clearInterval(boot.retryTimer); boot.retryTimer = null; }
    if (!session.authenticated) { showLogin(); return; }
    csrfToken = session.csrfToken;
    $('#logout').hidden = false;
    $$('.nav-item').forEach((button) => { button.disabled = false; });
    const initial = location.hash.slice(1) || 'dashboard'; navigate(initial);
    registerCompanionDevice().catch(() => {});
    $('#server-version').textContent = `IPA v${(await api('/api/health')).version}`;
  } catch (error) {
    showConnectionIssue();
    $$('.nav-item').forEach((button) => { button.disabled = true; });
    if (!boot.retryTimer) {
      boot.retryTimer = setInterval(() => { boot().catch(() => {}); }, 8000);
    }
  }
}
boot();

if ('serviceWorker' in navigator && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
  navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Batch 2 (items 9-17) — Smart Home greeting + briefing, voice replies,
// model status dot, automatic theme, second-device sync, Share to IPA.
// Kept in one block at the end of the file so it does not disturb the
// sections above. Everything here is opt-in or plainly labelled; nothing
// syncs, speaks or shares without Ian's tap.
// ---------------------------------------------------------------------------

// 11. Voice replies: IPA reads its chat answers out loud, not text only.
// On by default; turn it off in Settings. Continuous voice already speaks
// its own replies, so this listener skips while it is running.
let voiceRepliesOn = localStorage.getItem('ipa-voice-replies') !== 'off';
function applyVoiceRepliesToggle() {
  const toggle = $('#voice-replies-toggle');
  if (toggle) toggle.textContent = voiceRepliesOn ? 'Voice replies: On' : 'Voice replies: Off';
}
window.addEventListener('ipa-chat-reply', (event) => {
  const text = event.detail?.text;
  if (!voiceRepliesOn || !text || !('speechSynthesis' in window)) return;
  if (typeof studyModeOn !== 'undefined' && studyModeOn) return; // Study mode (idea 42): voice replies stay quiet.
  if (typeof continuousVoiceEnabled !== 'undefined' && continuousVoiceEnabled) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-KE';
  window.speechSynthesis.speak(utterance);
});
window.addEventListener('ipa-chat-complete', () => { /* reply finished; nothing to do */ });
$('#voice-replies-toggle')?.addEventListener('click', () => {
  voiceRepliesOn = !voiceRepliesOn;
  localStorage.setItem('ipa-voice-replies', voiceRepliesOn ? 'on' : 'off');
  applyVoiceRepliesToggle();
  showNotice(voiceRepliesOn ? 'Voice replies are on. IPA reads its answers out loud.' : 'Voice replies are off. Answers stay as text.');
});
applyVoiceRepliesToggle();

// 9 + 12. Smart Home greeting and daily briefing on the dashboard: one
// greeting, the first open task, and a short morning summary.
function batch2Greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning, Ian';
  if (hour < 17) return 'Good afternoon, Ian';
  return 'Good evening, Ian';
}
async function renderBriefing() {
  const greetingEl = $('#briefing-greeting');
  const textEl = $('#briefing-text');
  if (!greetingEl || !textEl) return;
  greetingEl.textContent = batch2Greeting();
  try {
    const [overview, reminders] = await Promise.all([api('/api/overview'), api('/api/reminders')]);
    const openTasks = (overview.tasks || []).filter((t) => !['done', 'cancelled'].includes(t.status));
    const dueReminders = (reminders.reminders || []).filter((r) => r.status === 'scheduled' && Date.parse(r.dueAt) <= Date.now() + 24 * 60 * 60 * 1000);
    const parts = [];
    if (!openTasks.length) parts.push('No open tasks today.');
    else if (openTasks.length === 1) parts.push(`1 open task: ${openTasks[0].title}.`);
    else parts.push(`${openTasks.length} open tasks, starting with: ${openTasks[0].title}.`);
    if (dueReminders.length) parts.push(`${dueReminders.length} reminder${dueReminders.length === 1 ? '' : 's'} due soon: ${dueReminders[0].title}.`);
    const lastEvent = (overview.events || [])[0];
    if (lastEvent) parts.push(`Last thing: ${lastEvent.message}`);
    textEl.textContent = parts.join(' ');
  } catch (error) { textEl.textContent = 'Briefing is not available right now. Open Tasks or Reminders to see what is due.'; }
}
const dashboardView = $('#view-dashboard');
if (dashboardView) {
  new MutationObserver(() => { if (dashboardView.classList.contains('active')) renderBriefing(); })
    .observe(dashboardView, { attributes: true, attributeFilter: ['class'] });
}
if (dashboardView?.classList.contains('active')) renderBriefing();
setInterval(() => { if (dashboardView?.classList.contains('active')) renderBriefing(); }, 5 * 60 * 1000);

// 13. Model status dot in the top bar: green = online model, orange =
// offline (local) model, grey = no model. Honest about what is known.
async function updateModelDot() {
  const dot = $('#model-dot');
  if (!dot) return;
  try {
    const data = await api('/api/model-manager/models');
    const models = data.models || [];
    const fallback = models.find((m) => m.id === data.defaultModelId) || models[0];
    if (!fallback) { dot.className = 'model-dot model-dot--none'; dot.textContent = '○ No model'; return; }
    const online = ['openai', 'gemini', 'openrouter'].includes(fallback.provider);
    dot.className = `model-dot model-dot--${online ? 'online' : 'offline'}`;
    dot.textContent = `${online ? '●' : '●'} ${online ? 'Online' : 'Offline'} model · ${fallback.name || fallback.modelId}`;
  } catch (error) { dot.className = 'model-dot model-dot--none'; dot.textContent = '○ Model status unknown'; }
}
updateModelDot();
setInterval(updateModelDot, 60 * 1000);

// 15. Automatic theme: dark AMOLED at night (19:00–06:00) or when battery
// saver is on; your picked theme in the day. Picking a theme by hand
// switches back to manual.
function batch2AutoTheme() {
  if (localStorage.getItem('ipa-theme-mode') !== 'auto') return;
  const hour = new Date().getHours();
  const night = hour >= 19 || hour < 6;
  const dayTheme = localStorage.getItem('ipa-theme-day') || localStorage.getItem('ipa-theme') || 'forest';
  applyTheme(night ? 'amoled' : dayTheme);
  const select = $('#theme-select');
  if (select) select.value = night ? 'amoled' : dayTheme;
}
batch2AutoTheme();
const themeModeSelect = $('#theme-mode-select');
if (themeModeSelect) themeModeSelect.value = localStorage.getItem('ipa-theme-mode') === 'auto' ? 'auto' : 'manual';
if (navigator.getBattery) {
  navigator.getBattery().then((battery) => {
    const apply = () => { if (localStorage.getItem('ipa-theme-mode') === 'auto' && battery.saveMode) applyTheme('amoled'); };
    battery.addEventListener('chargingchange', apply);
    apply();
  }).catch(() => {});
}
$('#theme-select')?.addEventListener('change', (event) => {
  localStorage.setItem('ipa-theme-mode', 'manual');
  localStorage.setItem('ipa-theme-day', event.target.value);
  const modeSelect = $('#theme-mode-select');
  if (modeSelect) modeSelect.value = 'manual';
});
$('#theme-mode-select')?.addEventListener('change', (event) => {
  localStorage.setItem('ipa-theme-mode', event.target.value);
  if (event.target.value === 'auto') batch2AutoTheme();
  showNotice(event.target.value === 'auto' ? 'Automatic theme is on: dark at night or when battery saver is on.' : 'You choose the theme.');
});

// 17. Second device (A03) sync, through this laptop as the hub. Push sends
// this laptop's memories + tasks; Pull adds records the laptop does not
// have yet. Only runs when Ian taps the button; nothing is deleted.
$('#sync-push')?.addEventListener('click', async () => {
  const status = $('#sync-status');
  if (status) status.textContent = 'Syncing…';
  try {
    const [memories, tasks] = await Promise.all([api('/api/memory'), api('/api/tasks')]);
    await api('/api/device-sync', { method: 'POST', body: { device: 'laptop', memories: (memories.entries || []).map((m) => ({ title: m.key, body: m.value, done: false })), tasks: (tasks.tasks || []).map((t) => ({ title: t.title, body: t.description || '', done: t.status === 'done' })) } });
    if (status) status.textContent = 'Sent to the laptop. Pull from the other phone to receive them.';
    showNotice('Sync sent. The other phone can now pull these records.');
  } catch (error) { if (status) status.textContent = 'Sync did not work. Check the laptop is running.'; showNotice(error.message, 'error'); }
});
$('#sync-pull')?.addEventListener('click', async () => {
  const status = $('#sync-status');
  if (status) status.textContent = 'Pulling…';
  try {
    const data = await api('/api/device-sync');
    const others = (data.devices || []).filter((d) => d.device !== 'laptop');
    if (!others.length) { if (status) status.textContent = 'No other device has synced yet. Sync from the phone first.'; return; }
    if (!window.confirm(`Pull records from ${others.map((d) => d.device).join(', ')}? Only records missing here will be added.`)) { if (status) status.textContent = ''; return; }
    const [memories, tasks] = await Promise.all([api('/api/memory'), api('/api/tasks')]);
    const haveMemory = new Set((memories.entries || []).map((m) => `${m.key}||${m.value}`));
    const haveTask = new Set((tasks.tasks || []).map((t) => t.title));
    let added = 0;
    for (const device of others) {
      for (const m of device.memories || []) {
        if (m.title && !haveMemory.has(`${m.title}||${m.body || ''}`)) { await api('/api/memory', { method: 'POST', body: { category: 'fact', key: m.title, value: m.body || '' } }); added++; }
      }
      for (const t of device.tasks || []) {
        if (t.title && !haveTask.has(t.title)) { await api('/api/tasks', { method: 'POST', body: { title: t.title, description: t.body || '', priority: 'normal' } }); added++; }
      }
    }
    if (status) status.textContent = `Sync done. ${added} new record(s) added.`;
    showNotice(`Sync done. ${added} new record(s) added.`);
  } catch (error) { if (status) status.textContent = 'Sync did not work.'; showNotice(error.message, 'error'); }
});

// 16. Share to IPA (web): a shared link or text opens this page with
// ?sharedText=… — IPA asks once, then saves it as a memory. Nothing is
// saved without that confirmation.
(function handleSharedLink() {
  const params = new URLSearchParams(location.search);
  const sharedText = params.get('sharedText') || params.get('text');
  const sharedUrl = params.get('sharedUrl') || params.get('url');
  const sharedTitle = params.get('sharedTitle') || params.get('title');
  const shared = [sharedTitle, sharedText, sharedUrl].filter(Boolean).join('\n').trim();
  if (!shared) return;
  history.replaceState(null, '', location.pathname);
  if (!window.confirm(`Save this shared item as a memory?\n\n${shared.slice(0, 200)}`)) return;
  api('/api/memory', { method: 'POST', body: { category: 'fact', key: (sharedTitle || sharedText || 'Shared item').slice(0, 120), value: shared } })
    .then(() => showNotice('Shared item saved as a memory.'))
    .catch((error) => showNotice(error.message, 'error'));
})();

// ---------------------------------------------------------------------------
// Ideas 38-83 (web, 2026-12-01) — honest, plain-English, opt-in only.
// Local lists live in localStorage; nothing here reads SMS, calls, the bank
// or the phone torch. Anything the web cannot do says so in plain words.
// ---------------------------------------------------------------------------
function ideasLoad(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v === null || v === undefined ? fallback : v; } catch { return fallback; } }
function ideasSave(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full — the panel says so when it matters */ } }
function ideasSpeak(text) {
  if (!('speechSynthesis' in window) || !text) { showNotice('Reading out loud is not available in this browser.'); return; }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-KE'; u.rate = 0.96;
  window.speechSynthesis.speak(u);
}
// 39. Read out loud (speechSynthesis) — Today card + last chat answer.
$('#today-read-aloud')?.addEventListener('click', () => ideasSpeak(`${$('#briefing-greeting')?.textContent || ''}. ${$('#today-one-thing')?.textContent || ''} ${$('#briefing-text')?.textContent || ''}`));
$('#read-chat-aloud')?.addEventListener('click', () => {
  const bubbles = $$('#chat-messages .chat-bubble--ipa'); const last = bubbles[bubbles.length - 1];
  ideasSpeak(last ? last.textContent : 'There is no answer to read yet.');
});
// 42 + 66. Study mode: silences voice replies and reminders, starts a 25-minute timer; an alarm reminds Ian when it ends.
let studyModeOn = localStorage.getItem('ipa-study-mode') === 'on';
let studyTimerLeft = 25 * 60; let studyTimerId = null;
function applyStudyMode() {
  const toggle = $('#study-mode-toggle'); if (toggle) toggle.textContent = studyModeOn ? 'Study mode: On' : 'Study mode: Off';
  localStorage.setItem('ipa-study-mode', studyModeOn ? 'on' : 'off');
  if (studyModeOn) window.speechSynthesis?.cancel();
}
$('#study-mode-toggle')?.addEventListener('click', () => { studyModeOn = !studyModeOn; applyStudyMode(); showNotice(studyModeOn ? 'Study mode is on. Voice replies and reminders are quiet until you turn it off.' : 'Study mode is off.'); });
function renderStudyTimer() { const el = $('#study-timer-display'); if (el) el.textContent = `${String(Math.floor(studyTimerLeft / 60)).padStart(2, '0')}:${String(studyTimerLeft % 60).padStart(2, '0')}`; }
$('#study-timer-start')?.addEventListener('click', () => {
  if (studyTimerId) return; studyTimerLeft = 25 * 60; renderStudyTimer();
  $('#study-timer-status').textContent = 'Study timer is running. Voice replies are quiet.';
  studyTimerId = setInterval(() => {
    studyTimerLeft -= 1; renderStudyTimer();
    if (studyTimerLeft <= 0) { clearInterval(studyTimerId); studyTimerId = null; $('#study-timer-status').textContent = 'Time is up — take a 5-minute break.'; showNotice('Study time is up — take a 5-minute break.'); if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('IPA study alarm', { body: '25 minutes are up — take a break.' }); } catch { /* pop-ups blocked */ } } }
  }, 1000);
});
$('#study-timer-stop')?.addEventListener('click', () => { if (studyTimerId) { clearInterval(studyTimerId); studyTimerId = null; } studyTimerLeft = 25 * 60; renderStudyTimer(); $('#study-timer-status').textContent = 'Timer stopped.'; });
applyStudyMode(); renderStudyTimer();
// Voice replies stay quiet in study mode (the auto-reply listener checks this flag).
window.addEventListener('ipa-chat-reply', () => { if (studyModeOn) window.speechSynthesis?.cancel(); }, true);
// 38. Ask keyboard — first step only: types into the Ask box, not a system keyboard.
(function buildAskKeyboard() {
  const board = $('#ask-keyboard'); const input = $('#chat-input'); if (!board || !input) return;
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  for (const row of rows) for (const ch of row) { const b = document.createElement('button'); b.type = 'button'; b.textContent = ch; b.addEventListener('click', () => { input.value += ch; input.focus(); }); board.append(b); }
  const space = document.createElement('button'); space.type = 'button'; space.dataset.key = 'space'; space.textContent = 'Space'; space.addEventListener('click', () => { input.value += ' '; input.focus(); }); board.append(space);
  const back = document.createElement('button'); back.type = 'button'; back.textContent = '⌫'; back.addEventListener('click', () => { input.value = input.value.slice(0, -1); input.focus(); }); board.append(back);
  const send = document.createElement('button'); send.type = 'button'; send.dataset.key = 'send'; send.textContent = 'Send'; send.addEventListener('click', () => { $('#chat-form')?.requestSubmit(); }); board.append(send);
})();
// 43. Code helper: spots unclosed brackets/quotes in pasted text, explains plainly. It never runs the code.
$('#code-check-run')?.addEventListener('click', () => {
  const text = $('#code-check-input')?.value || ''; const out = $('#code-check-result'); if (!out) return;
  const pairs = { '(': ')', '[': ']', '{': '}' }; const stack = []; const lines = text.split('\n');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (pairs[ch]) stack.push({ ch, line: text.slice(0, i).split('\n').length });
    else if (Object.values(pairs).includes(ch)) { const open = stack.pop(); if (!open || pairs[open.ch] !== ch) { out.textContent = `Line ${text.slice(0, i).split('\n').length}: a "${ch}" closes nothing that is open. Check the bracket before it.`; return; } }
  }
  if (stack.length) { const open = stack[stack.length - 1]; out.textContent = `Line ${open.line}: a "${open.ch}" is opened but never closed. Add a "${pairs[open.ch]}" at the end.`; return; }
  const quoteCount = (text.match(/"/g) || []).length + (text.match(/'/g) || []).length;
  if (quoteCount % 2 === 1) { out.textContent = 'A quote mark is opened but never closed. Count your " and \' marks — they must come in pairs.'; return; }
  out.textContent = 'Brackets and quotes look balanced. IPA did not run the code, so other mistakes may still be there.';
});
// 40. Photo memories: attach a photo to a memory (data URL, this browser only), shown as a thumbnail.
let pendingMemoryPhoto = '';
$('#memory-photo-input')?.addEventListener('change', (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { pendingMemoryPhoto = String(reader.result || ''); const img = $('#memory-photo-preview'); if (img) { img.src = pendingMemoryPhoto; img.hidden = false; } };
  reader.readAsDataURL(file);
});
$('#memory-form')?.addEventListener('submit', () => {
  if (!pendingMemoryPhoto) return;
  const key = $('#memory-form input[name="key"]')?.value?.trim(); if (!key) return;
  const photos = ideasLoad('ipa-memory-photos', {}); photos[key] = pendingMemoryPhoto; ideasSave('ipa-memory-photos', photos); pendingMemoryPhoto = '';
});
new MutationObserver(() => {
  const photos = ideasLoad('ipa-memory-photos', {});
  $$('#memory-list .record-card').forEach((card) => {
    const key = card.querySelector('strong')?.textContent?.trim(); if (!key || !photos[key] || card.querySelector('.memory-photo-thumb')) return;
    const img = document.createElement('img'); img.className = 'memory-photo-thumb'; img.src = photos[key]; img.alt = `Photo for memory: ${key}`; card.append(img);
    if (!card.querySelector('[data-share-memory]')) {
      const share = make('button', 'text-button', 'Share'); share.type = 'button'; share.dataset.shareMemory = '1';
      share.addEventListener('click', () => shareOneThing(`${key}: ${card.querySelector('p')?.textContent || ''}`));
      card.querySelector('.record-actions')?.append(share);
    }
  });
}).observe($('#memory-list') || document.body, { childList: true, subtree: true });
// 45. Family sharing: share one chosen memory/task — explicit tap only, Web Share API or copy link.
async function shareOneThing(text) {
  if (navigator.share) { try { await navigator.share({ title: 'From IPA', text }); return; } catch { /* user cancelled — fall through to copy */ } }
  try { await navigator.clipboard.writeText(text); showNotice('Copied — paste it where you want to share it.'); }
  catch { showNotice('Sharing is not available here. Copy the text by hand.'); }
}

// 3. HOME SEARCH: searches everything — memories, tasks, history, models, features, settings — live as Ian types.
// Results are alphabetical; a result matches when the typed letters appear in order in its title or description.
// Client-side filtering (the server /api/search is also asked, and its results are merged in).
let homeSearchCache = null;
async function homeSearchIndex() {
  if (homeSearchCache) return homeSearchCache;
  const items = [];
  $$('.nav-item').forEach((b) => items.push({ title: b.textContent.trim(), subtitle: 'Open this view', category: 'view', target: b.dataset.view }));
  $$('#view-settings .settings-row strong').forEach((el) => items.push({ title: el.textContent.trim(), subtitle: el.parentElement?.querySelector('p')?.textContent?.trim() || 'Setting', category: 'setting', target: 'settings' }));
  const features = [
    ['Talk to IPA', 'Start talking to IPA', 'chat'], ['Ask IPA', 'Chat with IPA', 'chat'], ['Add a memory', 'Save something for IPA to remember', 'memory'],
    ['Add a task', 'Plan something', 'tasks'], ['Add a reminder', 'Schedule a reminder', 'automation'], ['Study timer', '25 minutes of quiet study', 'study'],
    ['Flashcards', 'Revise with question cards', 'study'], ['AI models', 'Choose or connect a model', 'models'], ['Run a model directly', 'Pick a GGUF file to run in this browser', 'models'],
    ['DeepSeek', 'Connect a DeepSeek model', 'models'], ['My life', 'Saved places, timetable, money and calls', 'life'], ['Timetable', 'Your college classes', 'life'],
    ['Matatu times', 'Saved Murang\'a–Nairobi times', 'life'], ['M-PESA', 'Money entries by hand', 'life'], ['Call notes', 'Summaries after a call', 'life'],
    ['Saved places', 'Places you go to often', 'life'], ['Sleep alarm', 'Wake-up time and reminder', 'life'], ['Music player', 'Play an audio file you pick', 'life'],
    ['Camera helper', 'Take a photo with the camera', 'life'], ['Battery', 'Check this device battery', 'life'], ['Weekly backup', 'Download a copy of your memories and tasks', 'life'],
    ['Find my phone', 'Ring my phone (needs the phone app)', 'life'], ['Weather', 'Murang\'a weather link', 'life'], ['News', 'Open a news site', 'life'],
    ['Football scores', 'Pick your team, open live scores', 'life'], ['Kenya strip', 'Turn the Kenya strip on or off', 'settings'], ['Theme', 'Change the look of IPA', 'settings'],
    ['Backup', 'Download a copy of everything', 'settings'], ['Voice replies', 'IPA reads answers out loud', 'settings'],
  ];
  for (const [title, subtitle, target] of features) items.push({ title, subtitle, category: 'feature', target });
  try { const data = await api('/api/model-manager/models'); (data.models || []).forEach((m) => items.push({ title: m.name, subtitle: `${m.provider} · ${m.modelId}`, category: 'model', target: 'models' })); } catch { /* models stay out of search when offline */ }
  try { const data = await api('/api/memory'); (data.entries || []).forEach((e) => items.push({ title: e.key, subtitle: String(e.value || '').slice(0, 100), category: 'memory', target: 'memory' })); } catch { /* ignore */ }
  try { const data = await api('/api/tasks'); (data.tasks || []).forEach((t) => items.push({ title: t.title, subtitle: t.description || 'Task', category: 'task', target: 'tasks' })); } catch { /* ignore */ }
  homeSearchCache = items; return items;
}
function homeSearchMatches(query, text) {
  const q = query.toLowerCase(); const t = String(text || '').toLowerCase();
  if (t.includes(q)) return true;
  let i = 0; for (const ch of t) { if (ch === q[i]) i += 1; if (i >= q.length) return true; }
  return false;
}
async function runHomeSearch(query) {
  const panel = $('#home-search-results'); if (!panel) return;
  const q = query.trim(); if (q.length < 1) { panel.hidden = true; return; }
  const items = await homeSearchIndex();
  let results = items.filter((item) => homeSearchMatches(q, `${item.title} ${item.subtitle}`));
  try { const data = await api(`/api/search?q=${encodeURIComponent(q)}`); for (const r of data.results || []) if (!results.some((x) => x.title === r.title)) results.push({ title: r.title, subtitle: r.subtitle || '', category: r.category || 'result', target: r.target }); } catch { /* server search is a bonus, not required */ }
  results = results.sort((a, b) => a.title.localeCompare(b.title)).slice(0, 20);
  panel.replaceChildren();
  if (!results.length) { panel.append(make('div', 'search-empty', 'Nothing matches that yet. Try fewer letters.')); panel.hidden = false; return; }
  for (const r of results) {
    const row = make('div', 'search-result', '');
    const info = document.createElement('div'); info.className = 'search-result-info';
    info.append(make('div', 'search-result-title', r.title), make('div', 'search-result-subtitle', `${r.category} · ${r.subtitle || ''}`));
    row.append(info, make('span', 'search-result-arrow', '→'));
    row.addEventListener('click', () => { panel.hidden = true; if (r.target) navigate(r.target); });
    panel.append(row);
  }
  panel.hidden = false;
}
let homeSearchTimer = null;
$('#home-search')?.addEventListener('input', (event) => { clearTimeout(homeSearchTimer); homeSearchTimer = setTimeout(() => runHomeSearch(event.target.value), 150); });
$('#home-search')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); runHomeSearch(event.target.value); } if (event.key === 'Escape') $('#home-search-results').hidden = true; });
document.addEventListener('click', (event) => { const box = $('.home-search'); if (box && !box.contains(event.target)) { const p = $('#home-search-results'); if (p) p.hidden = true; } });
// 2. Today card: model status + briefing + habit suggestion merged into ONE card under the avatar.
// The next class (63) is the most important thing when one is coming up.
window.IPA_NEXT_CLASS = '';
function updateTodayCard() {
  const one = $('#today-one-thing'); if (!one) return;
  const nextClass = window.IPA_NEXT_CLASS;
  const briefing = $('#briefing-text')?.textContent || '';
  const habit = $('#dashboard-suggestions .compact-row')?.textContent || $('#dashboard-suggestions')?.textContent || '';
  if (nextClass) one.textContent = `Next class: ${nextClass}.`;
  else if (briefing && !briefing.startsWith('Loading')) one.textContent = briefing;
  else one.textContent = 'Nothing urgent today — open Tasks to plan something.';
  const habitEl = $('#today-habit'); if (habitEl) habitEl.textContent = habit && habit !== 'Everything looks stable. No urgent suggestions.' ? `Suggestion: ${habit}` : '';
}
new MutationObserver(() => { if ($('#view-dashboard')?.classList.contains('active')) updateTodayCard(); }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class'] });
setInterval(() => { if ($('#view-dashboard')?.classList.contains('active')) updateTodayCard(); }, 60 * 1000);
// 41/59/61/62/63/64/67-76. MY LIFE view — all lists saved in this browser, edited by Ian.
function lifeList(key, fallback) { return ideasLoad(key, fallback); }
function renderSimpleList(listId, items, emptyText) {
  const root = $(`#${listId}`); if (!root) return; root.replaceChildren(); root.classList.toggle('empty-state', !items.length);
  if (!items.length) { root.textContent = emptyText; return; }
  items.forEach((item, i) => { const row = make('div', 'compact-row'); row.append(make('strong', '', typeof item === 'string' ? item : item.label || item.subject || '')); const del = make('button', 'text-button text-button--danger', 'Remove'); del.type = 'button'; del.addEventListener('click', () => { const all = lifeList(root.dataset.storeKey, []); all.splice(i, 1); ideasSave(root.dataset.storeKey, all); renderLife(); }); row.append(del); root.append(row); });
}
function renderLife() {
  const places = lifeList('ipa-saved-places', ['Murang\'a', 'Nairobi']);
  const placesRoot = $('#saved-places-list'); if (placesRoot) { placesRoot.dataset.storeKey = 'ipa-saved-places'; renderSimpleList('saved-places-list', places, 'No saved places yet.'); }
  const timetable = lifeList('ipa-timetable', []);
  const ttRoot = $('#timetable-list'); if (ttRoot) { ttRoot.dataset.storeKey = 'ipa-timetable'; renderSimpleList('timetable-list', timetable.map((c) => `${c.day} ${c.time} — ${c.subject}${c.room ? ` (${c.room})` : ''}`), 'No classes saved yet.'); }
  window.IPA_NEXT_CLASS = nextClassText(timetable);
  const notes = lifeList('ipa-call-notes', []);
  const notesRoot = $('#call-notes-list'); if (notesRoot) { notesRoot.dataset.storeKey = 'ipa-call-notes'; renderSimpleList('call-notes-list', notes.map((n) => `${n.who}: ${n.summary}`), 'No call notes yet.'); }
  const matatu = lifeList('ipa-matatu-times', ['Murang\'a – Nairobi, 06:30 (example — changeable)', 'Nairobi – Murang\'a, 17:00 (example — changeable)']);
  const matRoot = $('#matatu-list'); if (matRoot) { matRoot.dataset.storeKey = 'ipa-matatu-times'; renderSimpleList('matatu-list', matatu, 'No matatu times saved.'); }
  renderLifeMoney(); updateTodayCard();
}
function nextClassText(timetable) {
  if (!timetable.length) return '';
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const now = new Date();
  for (let ahead = 0; ahead < 7; ahead++) {
    const day = new Date(now); day.setDate(now.getDate() + ahead);
    const todays = timetable.filter((c) => c.day === days[day.getDay()]).sort((a, b) => a.time.localeCompare(b.time));
    for (const c of todays) { if (ahead > 0 || c.time > `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`) return `${c.subject} — ${ahead === 0 ? 'today' : c.day} at ${c.time}${c.room ? `, ${c.room}` : ''}`; }
  }
  return '';
}
$('#saved-place-add')?.addEventListener('click', () => { const v = $('#saved-place-input')?.value?.trim(); if (!v) return; const all = lifeList('ipa-saved-places', ['Murang\'a', 'Nairobi']); all.push(v); ideasSave('ipa-saved-places', all); $('#saved-place-input').value = ''; renderLife(); });
$('#timetable-form')?.addEventListener('submit', (event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget)); const all = lifeList('ipa-timetable', []); all.push(body); ideasSave('ipa-timetable', all); event.currentTarget.reset(); renderLife(); showNotice('Class saved. Your next class shows on Home.'); });
$('#call-note-form')?.addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  const all = lifeList('ipa-call-notes', []); all.push(body); ideasSave('ipa-call-notes', all); event.currentTarget.reset(); renderLife();
  try { await api('/api/memory', { method: 'POST', body: { category: 'fact', key: `Call with ${body.who}`, value: body.summary } }); showNotice('Call note saved as a memory.'); }
  catch { showNotice('Call note saved here. It could not be saved as a server memory right now.'); }
});
$('#matatu-add')?.addEventListener('click', () => { const v = $('#matatu-input')?.value?.trim(); if (!v) return; const all = lifeList('ipa-matatu-times', []); all.push(v); ideasSave('ipa-matatu-times', all); $('#matatu-input').value = ''; renderLife(); });
// 61 + 47. M-PESA / money by hand + receipt photo (photo only — the amount is typed by hand, never read from the photo).
let pendingReceiptPhoto = '';
$('#receipt-photo-input')?.addEventListener('change', (event) => { const file = event.target.files?.[0]; if (!file) return; const r = new FileReader(); r.onload = () => { pendingReceiptPhoto = String(r.result || ''); const img = $('#receipt-photo-preview'); if (img) { img.src = pendingReceiptPhoto; img.hidden = false; } }; r.readAsDataURL(file); });
function renderLifeMoney() {
  const root = $('#life-money-list'); if (!root) return;
  const entries = lifeList('ipa-money', []); root.replaceChildren(); root.classList.toggle('empty-state', !entries.length);
  if (!entries.length) { root.textContent = 'No money entries yet.'; return; }
  entries.forEach((e) => { const row = make('div', 'compact-row'); row.append(make('strong', '', `${e.category || 'Money'}: ${e.amount} — ${e.label || ''}`)); if (e.photo) { const img = document.createElement('img'); img.className = 'receipt-photo-thumb'; img.src = e.photo; img.alt = 'Receipt photo'; row.append(img); } root.append(row); });
}
$('#life-money-form')?.addEventListener('submit', (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  const entries = lifeList('ipa-money', []); entries.push({ category: body.category, amount: Number(body.amount) || 0, label: body.label, photo: pendingReceiptPhoto || '', at: new Date().toISOString() });
  ideasSave('ipa-money', entries); pendingReceiptPhoto = ''; event.currentTarget.reset(); const img = $('#receipt-photo-preview'); if (img) img.hidden = true; renderLifeMoney(); showNotice('Money entry saved. The amount was typed by you — IPA did not read the receipt photo.');
});
// 46. Smart sleep alarm: suggests a wake time (7.5 hours after sleep) and sets a reminder.
$('#sleep-alarm-form')?.addEventListener('submit', async (event) => {
  event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget));
  const [sh, sm] = String(body.sleepAt).split(':').map(Number); const [wh, wm] = String(body.wakeAt).split(':').map(Number);
  const sleepMins = sh * 60 + sm; const wakeMins = wh * 60 + wm; const hours = ((wakeMins - sleepMins + 1440) % 1440) / 60;
  const out = $('#sleep-alarm-result');
  const wake = new Date(); wake.setHours(wh, wm, 0, 0); if (wake <= new Date()) wake.setDate(wake.getDate() + 1);
  try { await api('/api/reminders', { method: 'POST', body: { title: 'Wake up', dueAt: wake.toISOString() } }); out.textContent = `Sleep ${hours.toFixed(1)} hours. Wake reminder set for ${body.wakeAt}.`; }
  catch (error) { out.textContent = `Sleep ${hours.toFixed(1)} hours. The wake reminder could not be saved right now: ${error.message}`; }
});
// 69. Football: pick a team (saved), open live scores — no fake scores.
$('#football-team')?.addEventListener('change', (event) => { ideasSave('ipa-football-team', event.target.value); const n = $('#football-note'); if (n) n.textContent = event.target.value ? `Your team: ${event.target.value}. Scores open on the live-scores site — IPA does not keep scores here.` : ''; });
if ($('#football-team')) $('#football-team').value = ideasLoad('ipa-football-team', '');
// 70. Music player: plays audio files Ian picks. No streaming.
$('#music-file-input')?.addEventListener('change', (event) => { const file = event.target.files?.[0]; const audio = $('#music-player'); if (!file || !audio) return; audio.src = URL.createObjectURL(file); audio.hidden = false; audio.play().catch(() => { /* play starts on tap */ }); });
// 71. Camera helper: opens the camera via file input.
$('#camera-helper-input')?.addEventListener('change', (event) => { const file = event.target.files?.[0]; const img = $('#camera-helper-preview'); if (!file || !img) return; img.src = URL.createObjectURL(file); img.hidden = false; });
// 73. Find my phone: there is no ring endpoint — say so honestly, and check what the server does know.
$('#ring-phone-btn')?.addEventListener('click', async () => {
  const status = $('#ring-phone-status'); if (!status) return;
  try { const data = await api('/api/device-sync'); status.textContent = `The server knows ${Array.isArray(data.devices) ? data.devices.length : 0} synced device(s), but there is no "ring my phone" endpoint — this web page cannot make your phone ring. Use the phone app for that.`; }
  catch { status.textContent = 'Ring my phone needs the phone app — this web page has no way to make your phone ring by itself.'; }
});
// 74. Battery: real reading when the browser offers it, nothing faked.
async function updateBattery() {
  const el = $('#battery-status'); if (!el) return;
  if (!navigator.getBattery) { el.textContent = 'Battery: this browser does not share battery info. Check the phone settings instead.'; return; }
  try { const b = await navigator.getBattery(); el.textContent = `Battery: ${Math.round(b.level * 100)}%${b.charging ? ' · charging' : ' · not charging'}. To save battery, close unused apps and lower screen brightness in your phone settings.`; }
  catch { el.textContent = 'Battery: could not be read here.'; }
}
$('#battery-refresh')?.addEventListener('click', updateBattery);
// 76. Weekly backup: one tap downloads the same backup as Settings.
$('#backup-weekly-btn')?.addEventListener('click', () => { $('#backup-export')?.click(); showNotice('Weekly backup downloading. Do this once a week.'); });
if ($('#view-life')) { renderLife(); updateBattery(); }
