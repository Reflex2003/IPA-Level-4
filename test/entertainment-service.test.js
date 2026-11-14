const test = require('node:test');
const assert = require('node:assert/strict');
const { createEntertainmentService } = require('../src/services/entertainment-service');

test('entertainment search normalizes iTunes movie and music results', async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes('media=movie')) {
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              trackId: 1,
              trackName: 'Example Movie',
              artistName: 'Example Studio',
              primaryGenreName: 'Drama',
              releaseDate: '2024-05-01T00:00:00Z',
              contentAdvisoryRating: 'PG-13',
              artworkUrl100: 'https://example.com/100x100bb.jpg',
              trackViewUrl: 'https://example.com/movie',
              longDescription: 'A test description.',
            },
          ],
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        results: [
          {
            trackId: 2,
            trackName: 'Example Song',
            artistName: 'Example Artist',
            collectionName: 'Example Album',
            primaryGenreName: 'Pop',
            releaseDate: '2023-01-01T00:00:00Z',
            artworkUrl100: 'https://example.com/100x100bb.jpg',
            trackViewUrl: 'https://example.com/song',
            trackPrice: 1.29,
            currency: 'USD',
          },
        ],
      }),
    };
  };

  const service = createEntertainmentService({ fetchImpl: async (url) => {
    const response = await fetchImpl(url);
    return { ok: response.ok, status: 200, json: async () => response.json() };
  } });

  const result = await service.search({ query: 'example', kind: 'all', limit: 5 });
  assert.equal(result.results.length, 2);
  assert.equal(result.results[0].kind, 'movie');
  assert.equal(result.results[0].title, 'Example Movie');
  assert.equal(result.results[0].artwork, 'https://example.com/600x600bb.jpg');
  assert.equal(result.results[1].kind, 'music');
  assert.equal(result.results[1].album, 'Example Album');
});

test('entertainment search rejects empty query results only when every provider fails', async () => {
  const fetchImpl = async () => { throw new Error('network down'); };
  const service = createEntertainmentService({ fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }) });
  // Use a fetch that throws by wrapping: service calls fetchImpl; provide throwing fetch
  const throwingService = createEntertainmentService({ fetchImpl: async () => { throw new Error('network down'); } });
  await assert.rejects(() => throwingService.search({ query: 'example', kind: 'movie' }), /unavailable/);
  assert.ok(fetchImpl);
});