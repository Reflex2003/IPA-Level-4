const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createStudyService } = require('../src/core/study-service');

test('Study Mode stores local flashcards, spaces successful reviews, and flags weak topics', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-study-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  let clock = new Date('2026-11-11T08:00:00.000Z');
  const study = createStudyService({ filePath: path.join(directory, 'state', 'study.json'), now: () => new Date(clock) });
  const card = await study.create({ topic: 'Biology', question: 'What is osmosis?', answer: 'Water movement across a selectively permeable membrane.' });
  assert.equal(card.attempts, 0);
  assert.equal((await study.list()).summary.dueCards, 1);

  await study.review(card.id, 'again');
  let result = await study.review(card.id, 'again');
  result = await study.review(card.id, 'again');
  assert.equal(result.streak, 0);
  assert.deepEqual((await study.list()).summary.weakTopics, [{ topic: 'Biology', accuracy: 0, cards: 1 }]);

  clock = new Date('2026-11-11T08:11:00.000Z');
  const success = await study.review(card.id, 'got-it');
  assert.equal(success.correct, 1);
  assert.equal(success.streak, 1);
  assert.equal(Date.parse(success.dueAt) - clock.getTime(), 24 * 60 * 60 * 1000);
  assert.equal((await study.list()).summary.dueCards, 0);

  assert.equal(await study.remove(card.id), true);
  assert.equal((await study.list()).summary.totalCards, 0);
});

test('Study Mode validates card fields and review ratings', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-study-validation-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const study = createStudyService({ filePath: path.join(directory, 'study.json') });
  await assert.rejects(study.create({ topic: ' ', question: 'Question', answer: 'Answer' }), /Topic must contain/);
  await assert.rejects(study.create({ topic: 'Topic', question: 'Question', answer: '' }), /Answer must contain/);
  const card = await study.create({ topic: 'Math', question: '2 + 2?', answer: '4' });
  await assert.rejects(study.review(card.id, 'maybe'), /Choose Again or Got it/);
  await assert.rejects(study.remove('unknown-card'), /not found/);
});
