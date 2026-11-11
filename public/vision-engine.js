(function attachVisionMetrics(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.IPAVisionMetrics = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function createVisionMetrics() {
  function analyzeImageData(imageData) {
    const { data, width, height } = imageData || {};
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || !data || data.length !== width * height * 4) {
      throw new TypeError('A valid RGBA image frame is required.');
    }
    const luminance = (x, y) => {
      const offset = (y * width + x) * 4;
      return 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2];
    };
    let sum = 0;
    let sumSquares = 0;
    let dark = 0;
    let bright = 0;
    let samples = 0;
    let edgeTotal = 0;
    let edgeSamples = 0;
    const stride = Math.max(1, Math.floor(Math.min(width, height) / 120));
    for (let y = 0; y < height; y += stride) {
      for (let x = 0; x < width; x += stride) {
        const value = luminance(x, y);
        sum += value;
        sumSquares += value * value;
        if (value < 18) dark += 1;
        if (value > 242) bright += 1;
        samples += 1;
        if (x + stride < width) {
          edgeTotal += Math.abs(value - luminance(x + stride, y));
          edgeSamples += 1;
        }
        if (y + stride < height) {
          edgeTotal += Math.abs(value - luminance(x, y + stride));
          edgeSamples += 1;
        }
      }
    }
    const mean = sum / samples;
    const contrast = Math.sqrt(Math.max(0, sumSquares / samples - mean * mean));
    const darkPercent = (dark / samples) * 100;
    const brightPercent = (bright / samples) * 100;
    const edgeChange = edgeSamples ? edgeTotal / edgeSamples : 0;
    const notes = [];
    if (mean < 65) notes.push('Light looks low; add light or steady the camera.');
    else if (mean > 205) notes.push('The frame is bright; check for washed-out highlights.');
    else notes.push('Average light is within a usable range.');
    if (darkPercent > 45) notes.push('A large part of the frame is very dark.');
    if (brightPercent > 8) notes.push('Some highlights may be clipped.');
    if (edgeChange < 4) notes.push('There are few visible edges; check focus and hold the device steady.');
    return {
      width,
      height,
      brightness: Number(mean.toFixed(1)),
      contrast: Number(contrast.toFixed(1)),
      veryDarkPercent: Number(darkPercent.toFixed(1)),
      clippedHighlightPercent: Number(brightPercent.toFixed(1)),
      edgeChange: Number(edgeChange.toFixed(1)),
      notes,
      limitations: 'Basic pixel measurements only. No face, object, scene, focus, or composition recognition is performed.',
    };
  }
  return { analyzeImageData };
});
