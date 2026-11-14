'use strict';

const DEFAULT_FEEDS = [
  { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world' },
];

function stripTags(value) { return String(value || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim(); }

function parseRss(xml) {
  const items = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const get = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? stripTags(m[1]) : '';
    };
    items.push({
      title: get('title'),
      link: get('link'),
      description: get('description'),
      pubDate: get('pubDate'),
      source: get('source'),
    });
  }
  return items;
}

function createNewsService({ fetchImpl = (typeof fetch === 'function' ? fetch : null), feeds = DEFAULT_FEEDS, timeoutMs = 8000 } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch implementation required');

  async function fetchFeed(feed) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(feed.url, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const items = parseRss(text).map((item) => ({ ...item, feed: feed.name, category: feed.category }));
      return { feed: feed.name, ok: true, items };
    } catch (error) {
      return { feed: feed.name, ok: false, error: error.message, items: [] };
    } finally {
      clearTimeout(timer);
    }
  }

  async function headlines({ category, limit = 20 } = {}) {
    const selected = category ? feeds.filter((f) => f.category === category) : feeds;
    const results = await Promise.all(selected.map(fetchFeed));
    const items = results.flatMap((r) => r.items);
    // dedupe by title
    const seen = new Set();
    const unique = items.filter((i) => {
      if (!i.title || seen.has(i.title)) return false;
      seen.add(i.title);
      return true;
    });
    return {
      items: unique.slice(0, Math.max(1, Math.min(50, Number(limit) || 20))),
      feeds: results.map(({ feed, ok, error }) => ({ feed, ok, error })),
      offline: results.every((r) => !r.ok),
      fetchedAt: new Date().toISOString(),
    };
  }

  return { headlines, parseRss, fetchFeed };
}

module.exports = { createNewsService, DEFAULT_FEEDS, parseRss };
