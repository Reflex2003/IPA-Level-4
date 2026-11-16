'use strict';

function createMovieBoxAdapter({ credentials = null, fetchImpl = (typeof fetch === 'function' ? fetch : null) } = {}) {
  const name = 'MovieBox';
  let creds = credentials;
  let baseUrl = (creds && creds.baseUrl) || null;

  function setCredentials(c) { creds = c; if (c && c.baseUrl) baseUrl = c.baseUrl; }
  function hasCredentials() { return Boolean(creds && creds.username); }
  function getStatus() { return { configured: hasCredentials(), baseUrl: baseUrl || null }; }

  async function authenticate() {
    if (!creds || !creds.username || !creds.password) throw new Error('MovieBox username and password are required.');
    if (!baseUrl) throw new Error('MovieBox base URL is required.');
    if (typeof fetchImpl !== 'function') throw new Error('fetch implementation required.');
    // Attempt a login request; MovieBox's actual endpoint is service-specific.
    const response = await fetchImpl(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: creds.username, password: creds.password }),
    });
    if (!response.ok) throw new Error(`MovieBox authentication failed: HTTP ${response.status}`);
    const data = await response.json().catch(() => ({}));
    if (data.token) creds.token = data.token;
    return { ok: true, token: creds.token || null };
  }

  async function search(query) {
    if (!hasCredentials()) throw new Error('MovieBox credentials are not configured. Provide them securely.');
    if (!baseUrl) throw new Error('MovieBox base URL is required.');
    if (typeof fetchImpl !== 'function') throw new Error('fetch implementation required.');
    const headers = { 'Content-Type': 'application/json' };
    if (creds.token) headers.Authorization = `Bearer ${creds.token}`;
    const response = await fetchImpl(`${baseUrl}/api/search?q=${encodeURIComponent(query)}`, { headers });
    if (!response.ok) throw new Error(`MovieBox search failed: HTTP ${response.status}`);
    const data = await response.json().catch(() => ({}));
    const results = Array.isArray(data.results) ? data.results : Array.isArray(data) ? data : [];
    return results.map((r) => ({
      title: r.title || r.name || 'Untitled',
      source: name,
      year: r.year || r.releaseDate || '',
      genre: r.genre || '',
      url: r.url || r.link || '',
      note: 'MovieBox result',
    }));
  }

  return { name, search, setCredentials, hasCredentials, getStatus, authenticate };
}

module.exports = { createMovieBoxAdapter };

