const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { createApplication } = require('../src/server');

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function listen(application, port) {
  await new Promise((resolve, reject) => application.server.once('error', reject).listen(port, '127.0.0.1', resolve));
}

async function close(application) {
  if (!application?.server.listening) return;
  await new Promise((resolve) => application.server.close(resolve));
}

async function signIn(base) {
  const response = await fetch(`${base}/api/login`, {
    method: 'POST',
    headers: { Origin: base, Connection: 'close', 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: 'restart-test-pin-2026' }),
  });
  assert.equal(response.status, 200);
  const session = await response.json();
  return { cookie: response.headers.get('set-cookie').split(';', 1)[0], csrfToken: session.csrfToken };
}

async function api(base, session, pathname, method = 'GET', body) {
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers: {
      Origin: base,
      Cookie: session.cookie,
      Connection: 'close',
      ...(method !== 'GET' ? { 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, data: await response.json() };
}

test('tasks, memory, and reminders survive a server restart while old sessions expire', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-restart-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const options = {
    port,
    projectRoot: path.resolve(__dirname, '..'),
    dataRoot: directory,
    authPin: 'restart-test-pin-2026',
    memoryPassphrase: 'restart-test-memory-key',
  };
  let first;
  let second;

  t.after(async () => {
    await close(first);
    await close(second);
    await fs.rm(directory, { recursive: true, force: true });
  });

  first = createApplication(options);
  await listen(first, port);
  const firstSession = await signIn(base);

  const task = await api(base, firstSession, '/api/tasks', 'POST', { title: 'Persistent test task' });
  const memory = await api(base, firstSession, '/api/memory', 'POST', { category: 'fact', key: 'restart test', value: 'persists' });
  const reminder = await api(base, firstSession, '/api/reminders', 'POST', {
    title: 'Persistent test reminder',
    dueAt: new Date(Date.now() + 60_000).toISOString(),
  });
  assert.equal(task.status, 201);
  assert.equal(memory.status, 201);
  assert.equal(reminder.status, 201);

  await close(first);
  second = createApplication(options);
  await listen(second, port);

  const expiredSession = await fetch(`${base}/api/tasks`, { headers: { Cookie: firstSession.cookie, Connection: 'close' } });
  assert.equal(expiredSession.status, 401, 'in-memory sessions do not survive restart');

  const secondSession = await signIn(base);
  const tasks = await api(base, secondSession, '/api/tasks');
  const memories = await api(base, secondSession, '/api/memory');
  const reminders = await api(base, secondSession, '/api/reminders');
  assert.equal(tasks.status, 200);
  assert.equal(memories.status, 200);
  assert.equal(reminders.status, 200);
  assert.equal(tasks.data.tasks.some((item) => item.title === 'Persistent test task'), true);
  assert.equal(memories.data.entries.some((item) => item.key === 'restart test' && item.value === 'persists'), true);
  assert.equal(reminders.data.reminders.some((item) => item.title === 'Persistent test reminder'), true);
});
