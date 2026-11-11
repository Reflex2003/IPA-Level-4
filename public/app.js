const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let csrfToken = '';
let conversationId = `browser-${crypto.randomUUID()}`;
let cameraStream = null;
let capturedPhotoBlob = null;
let capturedPhotoUrl = null;
let avatarUtterance = null;
let lastDueReminderCheck = 0;

function showNotice(message, kind = 'info') {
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
  const response = await fetch(path, options);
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
function meter(element, percent) { if (element) element.style.width = `${Math.max(0, Math.min(100, Number(percent) || 0))}%`; }
function stateDot(state) { return `status-dot status-dot--${['available', 'pass'].includes(state) ? 'green' : ['error', 'warning', 'unavailable'].includes(state) ? 'red' : 'muted'}`; }
function make(tag, className, text) { const element = document.createElement(tag); if (className) element.className = className; if (text !== undefined) element.textContent = text; return element; }

function navigate(name) {
  const view = $(`#view-${name}`);
  if (!view) return;
  $$('.view').forEach((item) => item.classList.toggle('active', item === view));
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === name));
  $('#view-title').textContent = $(`.nav-item[data-view="${name}"]`)?.textContent || 'Dashboard';
  history.replaceState(null, '', `#${name}`);
  loadView(name).catch((error) => showNotice(error.message, 'error'));
}

async function loadView(name) {
  if (name === 'dashboard') await loadOverview();
  if (name === 'memory') await Promise.all([loadMemories(), loadMemorySecurity()]);
  if (name === 'tasks') await loadTasks();
  if (name === 'automation') await loadReminders();
  if (name === 'missions') await loadMissions();
  if (name === 'knowledge') await loadKnowledge();
  if (name === 'models') await loadModels();
  if (name === 'plugins') await loadPlugins();
  if (name === 'security') await loadCapabilities();
  if (name === 'diagnostics') await loadDiagnostics();
  if (name === 'resource-manager') await loadStorageRoots();
  if (name === 'project-zero') await loadProjectZeroGates();
  if (name === 'devices') await loadDeviceBasics();
}

async function loadOverview() {
  const data = await api('/api/overview');
  const resources = data.resources;
  $('#cpu-value').textContent = `${resources.cpuPercent ?? '—'}%`;
  $('#cpu-note').textContent = 'Short local sample';
  meter($('#cpu-meter'), resources.cpuPercent);
  $('#ram-value').textContent = `${resources.memory.usedPercent}%`;
  $('#ram-note').textContent = `${bytes(resources.memory.freeBytes)} free of ${bytes(resources.memory.totalBytes)}`;
  meter($('#ram-meter'), resources.memory.usedPercent);
  if (resources.storage) {
    const pct = 100 * (1 - resources.storage.freeBytes / resources.storage.totalBytes);
    $('#storage-value').textContent = `${bytes(resources.storage.freeBytes)} free`;
    $('#storage-note').textContent = `${bytes(resources.storage.totalBytes)} total on project drive`;
    meter($('#storage-meter'), pct);
  }
  $('#android-value').textContent = data.status.androidNode.label;
  $('#android-note').textContent = data.status.androidNode.message;
  $('#dashboard-tasks').replaceChildren();
  const activeTasks = data.tasks.filter((task) => !['done', 'cancelled'].includes(task.status)).slice(0, 5);
  if (!activeTasks.length) $('#dashboard-tasks').textContent = 'No active tasks.';
  else activeTasks.forEach((task) => { const row = make('div', 'compact-row'); row.append(make('span', 'state-pill', task.status.replace('_', ' ')), make('strong', '', task.title)); $('#dashboard-tasks').append(row); });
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
  try {
    const result = await api('/api/chat', { method: 'POST', body: { message, conversationId } });
    renderUnderstanding(result.understanding);
    renderChatAudit(result.understanding);
    result.results.forEach((item) => {
      addChatBubble(item.answer);
      if (item.result && Array.isArray(item.result)) item.result.slice(0, 8).forEach((entry) => addChatBubble(`${entry.title || entry.key || 'Result'}${entry.status ? ` · ${entry.status}` : ''}`, 'result'));
      else if (item.result?.androidNode) addChatBubble(`Android: ${item.result.androidNode.label} — ${item.result.androidNode.message}`, 'result');
      else if (item.result?.memory) addChatBubble(`Memory: ${item.result.memory.usedPercent}% used; ${bytes(item.result.memory.freeBytes)} free.`, 'result');
    });
    $('#chat-status').textContent = result.memory;
  } catch (error) { addChatBubble(error.message, 'error'); $('#chat-status').textContent = 'No action was taken.'; }
});

$('#clear-chat').addEventListener('click', async () => {
  await api('/api/chat/clear', { method: 'POST', body: { conversationId } });
  conversationId = `browser-${crypto.randomUUID()}`;
  $('#chat-messages').replaceChildren();
  $('#chat-audit').replaceChildren();
  $('#understanding').replaceChildren(make('span', 'status-dot status-dot--muted'), make('div', '', 'Waiting for a command'));
});

async function loadMemories() {
  const data = await api('/api/memory');
  const root = $('#memory-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.entries.length);
  if (!data.entries.length) { root.textContent = 'No memories saved yet. Add only what you want IPA to keep.'; return; }
  data.entries.forEach((entry) => {
    const card = make('article', 'record-card');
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
    actions.append(edit, remove); card.append(heading, body, actions); root.append(card);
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
    const actions = make('div', 'record-actions'); const select = document.createElement('select'); select.setAttribute('aria-label', `Status for ${task.title}`);
    for (const status of ['todo', 'in_progress', 'blocked', 'done', 'cancelled']) { const option = document.createElement('option'); option.value = status; option.textContent = status.replace('_', ' '); option.selected = task.status === status; select.append(option); }
    select.addEventListener('change', async () => { try { await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status: select.value } }); await loadTasks(); } catch (error) { showNotice(error.message, 'error'); } });
    const remove = make('button', 'text-button text-button--danger', 'Delete'); remove.addEventListener('click', async () => { if (!window.confirm(`Delete task “${task.title}”?`)) return; try { await api(`/api/tasks/${task.id}`, { method: 'DELETE', body: { confirm: true } }); await loadTasks(); } catch (error) { showNotice(error.message, 'error'); } });
    actions.append(select, remove); card.append(actions); root.append(card);
  });
}

$('#task-form').addEventListener('submit', async (event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget)); try { await api('/api/tasks', { method: 'POST', body }); event.currentTarget.reset(); await loadTasks(); showNotice('Task added.'); } catch (error) { showNotice(error.message, 'error'); } });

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

async function pollReminders() {
  if (Date.now() - lastDueReminderCheck < 30000 || document.hidden) return;
  lastDueReminderCheck = Date.now();
  try { const { due } = await api('/api/reminders/poll', { method: 'POST', body: {} }); due.forEach((item) => showNotice(`Reminder: ${item.title}`, 'success')); if (due.length && location.hash === '#automation') await loadReminders(); }
  catch (error) { console.warn('Reminder check failed:', error.message); }
}

async function loadKnowledge() {
  const data = await api(`/api/knowledge?q=${encodeURIComponent($('#knowledge-search').value || '')}`); const root = $('#knowledge-list'); root.replaceChildren(); root.classList.toggle('empty-state', !data.entries.length);
  if (!data.entries.length) { root.textContent = 'No matching local source.'; return; }
  data.entries.forEach((entry) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', entry.title), make('p', '', entry.text), make('p', 'tiny muted', `Source: ${entry.source} · ${entry.trust} · ${entry.updatedAt}`)); root.append(card); });
}

async function loadModels() {
  const data = await api('/api/models'); $('#model-probe').textContent = data.localEndpoint.message;
  const root = $('#model-list'); root.replaceChildren();
  if (!data.models.length) root.append(make('p', 'empty-state', 'No models configured. Generative responses need a manually installed local model or an approved provider.'));
  data.models.forEach((model) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', model.name), make('p', 'muted', `${model.provider} · ${model.enabled ? 'enabled' : 'disabled'} · ${model.tasks.join(', ') || 'general'}`)); root.append(card); });
}

async function loadPlugins() {
  const { plugins } = await api('/api/plugins'); const root = $('#plugin-list'); root.replaceChildren();
  plugins.forEach((plugin) => { const card = make('article', 'record-card'); card.append(make('div', 'record-heading'), make('strong', '', plugin.name), make('p', 'muted', `Permissions: ${plugin.permissions.join(', ')}`), make('p', 'tiny muted', `${plugin.trust} · ${plugin.extensibility}`)); root.append(card); });
}

async function loadCapabilities() {
  const { capabilities } = await api('/api/capabilities'); const root = $('#capability-list'); root.replaceChildren();
  capabilities.forEach((capability) => { const row = make('div', 'permission-row'); const desc = document.createElement('div'); desc.append(make('strong', '', capability.id), make('p', 'tiny muted', `Risk level: ${capability.risk}`)); row.append(desc, make('span', `pill ${capability.enabled ? 'pill--green' : 'pill--amber'}`, capability.enabled ? 'Enabled' : 'Disabled')); root.append(row); });
}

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
  root.append(detailLine('Network rate', res.network?.status || 'not measured'));
  (host.drives || []).forEach((drive) => root.append(detailLine(`Drive ${drive.name || ''}`, `${drive.usedPercent ?? '—'}% used · ${bytes(drive.freeBytes)} free of ${bytes(drive.totalBytes)}`)));
  (host.batteries || []).forEach((battery) => root.append(detailLine('Battery', `${battery.percentage ?? battery.chargePercent ?? '—'}% · ${battery.chargingState ?? battery.status ?? 'state unavailable'} · ${battery.temperatureC ?? '—'}°C · ${battery.voltageMv ?? '—'} mV · capacity ${battery.capacityMwh ?? 'unknown'} mWh`)));
  const processes = $('#process-list'); processes.replaceChildren(); processes.classList.toggle('empty-state', !host.processes.items.length);
  if (!host.processes.items.length) processes.textContent = host.processes.note || 'Process inventory is unavailable.';
  host.processes.items.forEach((item) => { const card = make('article', 'record-card'); const heading = make('div', 'record-heading'); heading.append(make('strong', '', item.name), make('span', 'state-pill state-pill--warning', item.classification)); card.append(heading, make('p', 'muted', `PID ${item.pid ?? '—'} · CPU ${item.cpuPercent ?? 'warming up'}% · RAM ${bytes(item.memoryBytes)} · Stop action ${item.stopAction}`)); processes.append(card); });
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
  status.textContent = selected ? `Selected: ${selection.label || selection.model || 'Android phone'}${selection.androidVersion ? ` · Android ${selection.androidVersion}` : ''}` : 'No phone selected yet.';
  $('#check-device').disabled = !selected;
  $('#check-device-info').disabled = !selected;
}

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
}

$('#check-device').addEventListener('click', async (event) => {
  const button = event.currentTarget; button.disabled = true; $('#device-status').lastElementChild.textContent = 'Checking…';
  try { const data = await api('/api/status'); $('#device-status').replaceChildren(make('span', stateDot(data.androidNode.state)), make('span', data.androidNode.label)); $('#device-details').replaceChildren(make('p', '', data.androidNode.message), make('p', 'tiny muted', `Checked ${formatTime(data.lastChecked)}`)); $('#android-value').textContent = data.androidNode.label; }
  catch (error) { $('#device-status').replaceChildren(make('span', stateDot('error')), make('span', error.message)); }
  finally { button.disabled = false; }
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
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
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
  const cameraCount = inputs.filter((item) => item.kind === 'videoinput').length;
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

function shapeMouth(text) {
  const first = (text.match(/[a-z]/i)?.[0] || '').toLowerCase();
  const shape = 'aei'.includes(first) ? 'wide' : 'ou'.includes(first) ? 'round' : 'open';
  $$('.mouth').forEach((mouth) => { mouth.className = `mouth mouth--${shape}`; });
}
function resetMouth() { $$('.mouth').forEach((mouth) => { mouth.className = 'mouth'; }); }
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

$$('.nav-item').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.view)));
$$('[data-go]').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.go)));
window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'dashboard'));
function updateClock() { $('#clock').textContent = new Date().toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }); }
updateClock(); setInterval(updateClock, 30000); setInterval(() => pollReminders(), 30000);

(async function boot() {
  try {
    const session = await api('/api/session');
    if (!session.authenticated) { showLogin(); return; }
    csrfToken = session.csrfToken;
    $('#logout').hidden = false;
    const initial = location.hash.slice(1) || 'dashboard'; navigate(initial);
    $('#server-version').textContent = `IPA v${(await api('/api/health')).version}`;
  } catch (error) {
    showNotice(`Cannot connect to the local IPA server: ${error.message}`, 'error');
    $$('.nav-item').forEach((button) => { button.disabled = true; });
  }
})();

if ('serviceWorker' in navigator && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
  navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' }).catch(() => {});
}
