const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('web sign-in expiry keeps local and model chat drafts available for resuming', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'app.js'), 'utf8');
  const modelChat = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'model-chat.js'), 'utf8');
  const modelManager = fs.readFileSync(path.resolve(__dirname, '..', 'public', 'model-manager.js'), 'utf8');
  assert.match(app, /input\.value = message; \$\('#chat-status'\)\.textContent = 'Please sign in to continue\. Your message is still here\.'/);
  assert.match(modelChat, /input\.value = message; \$\('#chat-status'\)\.textContent = 'Please sign in to continue\. Your message is still here\.'/);
  assert.match(modelManager, /Your current work is still here/);
});
