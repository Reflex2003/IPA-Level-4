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

test('entertainment search endpoint returns normalized results', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-ent-'));
  const port = await freePort();
  const fetchImpl = async (url) => {
    const isMovie = String(url).includes('media=movie');
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: isMovie ? [
          { trackId: 9, trackName: 'Test Title', artistName: 'Test Artist', primaryGenreName: 'Rock', releaseDate: '2022-02-02T00:00:00Z', artworkUrl100: 'https://example.com/100x100bb.jpg', trackViewUrl: 'https://example.com/title' },
        ] : [],
      }),
    };
  };
  const app = createApplication({ port, projectRoot: path.resolve(__dirname, '..'), dataRoot: directory, authPin: 'test-only-pin-1234', fetchImpl });
  const server = app.server;
  await new Promise((resolve, reject) => server.listen(port, '127.0.0.1', (err) => err ? reject(err) : resolve()));
  const base = `http://127.0.0.1:${port}`;
  try {
    const signIn = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: 'test-only-pin-1234' }) });
    const session = await signIn.json();
    const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
    const response = await fetch(`${base}/api/entertainment/search?q=test&kind=all`, { headers: { Cookie: cookie, 'X-IPA-Token': session.csrfToken } });
    // GET request does not require CSRF token but include anyway
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.results.length, 1);
    assert.equal(data.results[0].title, 'Test Title');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});