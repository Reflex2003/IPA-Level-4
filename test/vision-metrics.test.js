const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeImageData } = require('../public/vision-engine');

function frame(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixel(x, y);
      const offset = (y * width + x) * 4;
      data[offset] = r; data[offset + 1] = g; data[offset + 2] = b; data[offset + 3] = 255;
    }
  }
  return { data, width, height };
}

test('vision metrics report low light and dark-frame proportions without identifying content', () => {
  const result = analyzeImageData(frame(16, 16, () => [8, 8, 8]));
  assert.equal(result.brightness, 8);
  assert.equal(result.veryDarkPercent, 100);
  assert.ok(result.notes.some((note) => note.includes('Light looks low')));
  assert.match(result.limitations, /No face, object, scene/);
});

test('vision metrics flag clipped highlights and measure edge change from pixels', () => {
  const result = analyzeImageData(frame(16, 16, (x) => x < 8 ? [0, 0, 0] : [255, 255, 255]));
  assert.equal(result.clippedHighlightPercent, 50);
  assert.ok(result.edgeChange > 0);
  assert.ok(result.notes.some((note) => note.includes('clipped')));
});

test('vision metrics reject invalid frame data', () => {
  assert.throws(() => analyzeImageData({ width: 4, height: 4, data: new Uint8ClampedArray(4) }), /valid RGBA/);
});
