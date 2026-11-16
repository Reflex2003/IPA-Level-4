'use strict';

function createAppleMusicAdapter({ credentials = null } = {}) {
  const name = 'Apple Music';
  let creds = credentials;

  function setCredentials(c) { creds = c; }
  function hasCredentials() { return Boolean(creds); }

  async function search(query) {
    if (!creds) throw new Error('Apple Music credentials are not configured.');
    // Placeholder: real implementation would call Apple Music API
    return [{ title: `Apple Music search: ${query}`, source: name, note: 'Adapter stub — implement with real API.' }];
  }

  return { name, search, setCredentials, hasCredentials };
}

module.exports = { createAppleMusicAdapter };
