'use strict';

const ITUNES_SEARCH_ENDPOINT = 'https://itunes.apple.com/search';
const DEFAULT_TIMEOUT_MS = 8000;

function normalizeText(value) {
  return String(value || '').trim();
}

function yearFromReleaseDate(value) {
  const text = normalizeText(value);
  if (!text) return '';
  const match = text.match(/^(\d{4})/);
  return match ? match[1] : '';
}

function artworkUrl(value) {
  const text = normalizeText(value);
  if (!text) return '';
  return text.replace(/\/(\d+)x(\d+)bb\./i, '/600x600bb.');
}

function normalizeMovie(result) {
  return {
    kind: 'movie',
    id: String(result.trackId || result.collectionId || result.artistId || ''),
    title: normalizeText(result.trackName || result.collectionName),
    creator: normalizeText(result.artistName || result.directorName),
    genre: normalizeText(result.primaryGenreName),
    year: yearFromReleaseDate(result.releaseDate),
    rating: normalizeText(result.contentAdvisoryRating),
    artwork: artworkUrl(result.artworkUrl100 || result.artworkUrl60),
    storeUrl: normalizeText(result.trackViewUrl || result.collectionViewUrl || result.artistViewUrl),
    price: normalizeText(result.trackPrice != null ? `${result.trackPrice} ${result.currency || ''}`.trim() : ''),
    description: normalizeText(result.longDescription || result.shortDescription),
  };
}

function normalizeMusic(result) {
  return {
    kind: 'music',
    id: String(result.trackId || result.collectionId || result.artistId || ''),
    title: normalizeText(result.trackName || result.collectionName),
    creator: normalizeText(result.artistName),
    genre: normalizeText(result.primaryGenreName),
    year: yearFromReleaseDate(result.releaseDate),
    rating: '',
    artwork: artworkUrl(result.artworkUrl100 || result.artworkUrl60),
    storeUrl: normalizeText(result.trackViewUrl || result.collectionViewUrl || result.artistViewUrl),
    price: normalizeText(result.trackPrice != null ? `${result.trackPrice} ${result.currency || ''}`.trim() : ''),
    album: normalizeText(result.collectionName),
  };
}

function buildSearchUrl(term, media, limit) {
  const params = new URLSearchParams({
    term,
    media,
    entity: media === 'movie' ? 'movie' : 'song',
    limit: String(limit),
    country: 'US',
  });
  return `${ITUNES_SEARCH_ENDPOINT}?${params.toString()}`;
}

async function fetchJson(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) {
      const error = new Error(`Entertainment search failed with HTTP ${response.status}.`);
      error.statusCode = response.status >= 400 && response.status < 500 ? 502 : 502;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function createEntertainmentService({ fetchImpl = (typeof fetch === 'function' ? fetch : null), timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required for entertainment search.');
  }

  async function searchOne(term, media, limit) {
    const url = buildSearchUrl(term, media, limit);
    const data = await fetchJson(fetchImpl, url, timeoutMs);
    const results = Array.isArray(data.results) ? data.results : [];
    const normalizer = media === 'movie' ? normalizeMovie : normalizeMusic;
    return results.map(normalizer).filter((item) => item.title);
  }

  async function search({ query, kind = 'all', limit = 12 } = {}) {
    const term = normalizeText(query);
    if (!term) {
      return { query: '', kind, results: [], source: 'itunes', offline: false };
    }
    const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 25);
    const kinds = kind === 'movie' ? ['movie'] : kind === 'music' ? ['music'] : ['movie', 'music'];
    const mediaMap = { movie: 'movie', music: 'music' };

    const settled = await Promise.allSettled(kinds.map((entry) => searchOne(term, mediaMap[entry], safeLimit)));
    const results = [];
    let failed = 0;
    settled.forEach((outcome) => {
      if (outcome.status === 'fulfilled') results.push(...outcome.value);
      else failed += 1;
    });

    if (results.length === 0 && failed === kinds.length) {
      const error = new Error('Entertainment search is unavailable. Check your network connection, or try again later.');
      error.statusCode = 503;
      throw error;
    }

    // De-duplicate by kind + id while preserving order.
    const seen = new Set();
    const unique = results.filter((item) => {
      const key = `${item.kind}:${item.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return {
      query: term,
      kind,
      results: unique.slice(0, safeLimit * kinds.length),
      source: 'itunes',
      offline: false,
    };
  }

  return { search, normalizeMovie, normalizeMusic };
}

module.exports = { createEntertainmentService, ITUNES_SEARCH_ENDPOINT };
