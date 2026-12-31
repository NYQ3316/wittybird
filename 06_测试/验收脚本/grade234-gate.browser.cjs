const assert = require('node:assert/strict');

module.exports = async (page, f, expected) => {
  const verify = async () => {
    const result = await f.evaluate(() => {
      const canvas = document.querySelector('#world');
      const image = A.roof;
      if (!canvas || !image) return { error: 'Missing #world canvas or A.roof' };

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return { error: 'Unable to read #world canvas' };

      const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
      const region = (x, y, width, height) =>
        ctx.getImageData(x, y, width, height).data;

      const beam = region(1600, 810, 270, 12);
      let cyan = 0;
      let beamPixels = 0;
      for (let i = 0; i < beam.length; i += 4) {
        beamPixels++;
        if (beam[i + 3] > 0 && beam[i] < 100 && beam[i + 1] > 120 && beam[i + 2] > 120) cyan++;
      }

      const text = region(1660, 850, 156, 47);
      let darkOpaque = 0;
      for (let i = 0; i < text.length; i += 4) {
        if (text[i + 3] > 0 && text[i] < 100 && text[i + 1] < 100 && text[i + 2] < 100) {
          darkOpaque++;
        }
      }

      return {
        complete: image.complete,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        src: image.src,
        gateLabel: gateLabel,
        transparentCorner: pixel(1568, 804)[3] === 0,
        cyanRatio: cyan / beamPixels,
        darkOpaque,
        railValue: parseInt(document.querySelector('#rail').getAttribute('aria-valuenow'),10)
      };
    });

    assert.equal(result.error, undefined, result.error);
    assert.equal(result.complete, true, 'A.roof.complete');
    assert.equal(result.naturalWidth, 340, 'A.roof.naturalWidth');
    assert.equal(result.naturalHeight, 120, 'A.roof.naturalHeight');
    assert.match(result.src, /gate-lake\.png/, 'A.roof.src');
    assert.equal(result.gateLabel, expected, 'gateLabel');
    assert.equal(result.transparentCorner, true, 'Canvas pixel (1568,804) must be transparent');
    assert.ok(result.cyanRatio > 0.55, `Cyan beam pixel ratio was ${result.cyanRatio}`);
    assert.ok(result.darkOpaque > 120, `Dark opaque text pixels were ${result.darkOpaque}`);
    assert.ok(Number.isFinite(result.railValue) && result.railValue >= 0, `#rail aria-valuenow was ${result.railValue}`);
  };

  await verify();
  await page.keyboard.press('Escape');
  await f.locator('#result.p12 h2').waitFor({ state: 'visible', timeout: 5000 });
  await page.keyboard.press('Escape');
  await f.locator('#stem canvas').waitFor({ state: 'visible', timeout: 5000 });
  await verify();
};
