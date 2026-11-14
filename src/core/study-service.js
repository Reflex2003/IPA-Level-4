const crypto = require('node:crypto');
const path = require('node:path');
const { mutateJson, readJson } = require('./json-store');

const MAX_CARDS = 500;
const MAX_TOPIC_LENGTH = 80;
const MAX_TEXT_LENGTH = 2000;
const DAY = 24 * 60 * 60 * 1000;

function normalizeText(value, field, maximum) {
  if (typeof value !== 'string') throw Object.assign(new Error(`${field} must be text.`), { statusCode: 400 });
  const result = value.trim();
  if (!result || result.length > maximum) throw Object.assign(new Error(`${field} must contain 1 to ${maximum} characters.`), { statusCode: 400 });
  return result;
}

function createStudyService({ filePath = path.join(process.cwd(), 'var', 'state', 'study.json'), now = () => new Date() } = {}) {
  const fallback = { version: 1, cards: [] };

  async function list() {
    const state = await readJson(filePath, fallback);
    if (state.version !== 1 || !Array.isArray(state.cards)) throw new Error('Stored study cards are invalid.');
    const cards = state.cards.slice(-MAX_CARDS).map((card) => ({ ...card }));
    const current = now().getTime();
    const topics = new Map();
    for (const card of cards) {
      const item = topics.get(card.topic) || { topic: card.topic, cards: 0, attempts: 0, correct: 0 };
      item.cards += 1;
      item.attempts += card.attempts;
      item.correct += card.correct;
      topics.set(card.topic, item);
    }
    const weakTopics = [...topics.values()].filter((item) => item.attempts >= 3 && item.correct / item.attempts < 0.6)
      .map((item) => ({ topic: item.topic, accuracy: Number((item.correct / item.attempts).toFixed(2)), cards: item.cards }));
    return {
      cards,
      summary: {
        totalCards: cards.length,
        dueCards: cards.filter((card) => Date.parse(card.dueAt) <= current).length,
        topics: topics.size,
        weakTopics,
      },
    };
  }

  async function create({ topic, question, answer } = {}) {
    const card = {
      id: crypto.randomUUID(),
      topic: normalizeText(topic, 'Topic', MAX_TOPIC_LENGTH),
      question: normalizeText(question, 'Question', MAX_TEXT_LENGTH),
      answer: normalizeText(answer, 'Answer', MAX_TEXT_LENGTH),
      attempts: 0,
      correct: 0,
      streak: 0,
      dueAt: now().toISOString(),
      createdAt: now().toISOString(),
      lastReviewedAt: null,
    };
    await mutateJson(filePath, fallback, async (state) => {
      if (state.version !== 1 || !Array.isArray(state.cards)) throw new Error('Stored study cards are invalid.');
      if (state.cards.length >= MAX_CARDS) throw Object.assign(new Error(`Study Mode supports up to ${MAX_CARDS} cards.`), { statusCode: 400 });
      state.cards.push(card);
    });
    return { ...card };
  }

  async function review(id, rating) {
    if (!['again', 'got-it'].includes(rating)) throw Object.assign(new Error('Choose Again or Got it.'), { statusCode: 400 });
    let reviewed;
    await mutateJson(filePath, fallback, async (state) => {
      const card = state.cards.find((item) => item.id === id);
      if (!card) throw Object.assign(new Error('Study card was not found.'), { statusCode: 404 });
      const reviewedAt = now();
      card.attempts += 1;
      card.lastReviewedAt = reviewedAt.toISOString();
      if (rating === 'again') {
        card.streak = 0;
        card.dueAt = new Date(reviewedAt.getTime() + 10 * 60 * 1000).toISOString();
      } else {
        card.correct += 1;
        card.streak += 1;
        const intervalDays = [1, 3, 7, 14][Math.min(card.streak - 1, 3)];
        card.dueAt = new Date(reviewedAt.getTime() + intervalDays * DAY).toISOString();
      }
      reviewed = { ...card };
    });
    return reviewed;
  }

  async function remove(id) {
    let removed = false;
    await mutateJson(filePath, fallback, async (state) => {
      const index = state.cards.findIndex((item) => item.id === id);
      if (index < 0) throw Object.assign(new Error('Study card was not found.'), { statusCode: 404 });
      state.cards.splice(index, 1);
      removed = true;
    });
    return removed;
  }

  return { list, create, review, remove };
}

module.exports = { createStudyService, MAX_CARDS, MAX_TOPIC_LENGTH, MAX_TEXT_LENGTH };
