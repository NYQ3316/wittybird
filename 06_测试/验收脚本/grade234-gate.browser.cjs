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

      const countBlueRoofPixels = (x, y, width, height) => {
        const data = region(x, y, width, height);
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 200 && data[i + 2] > data[i] + 20) count++;
        }
        return count;
      };

      const roofBluePixels = countBlueRoofPixels(1568, 768, 340, 100);
      const towerBluePixels = countBlueRoofPixels(40, 790, 160, 90);

      const text = region(1660, 852, 156, 56);
      let darkOpaque = 0;
      for (let i = 0; i < text.length; i += 4) {
        if (text[i + 3] > 0 && text[i] < 100 && text[i + 1] < 100 && text[i + 2] < 100) {
          darkOpaque++;
        }
      }

      const railCanvas = document.querySelector('#rail');
      const railCtx = railCanvas && railCanvas.getContext('2d', { willReadFrequently: true });
      const railPixel = railCtx
        ? Array.from(railCtx.getImageData(390, 1005, 1, 1).data)
        : null;

      return {
        complete: image.complete,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        src: image.src,
        gateLabel: gateLabel,
        transparentCorner: pixel(1568, 768)[3] === 0,
        roofBluePixels,
        towerBluePixels,
        darkOpaque,
        railValue: parseInt(document.querySelector('#rail').getAttribute('aria-valuenow'), 10),
        railPixel
      };
    });

    assert.equal(result.error, undefined, result.error);
    assert.equal(result.complete, true, 'A.roof.complete');
    assert.equal(result.naturalWidth, 340, 'A.roof.naturalWidth');
    assert.equal(result.naturalHeight, 156, 'A.roof.naturalHeight');
    assert.match(result.src, /campus-roof\.png/, 'A.roof.src');
    assert.equal(result.gateLabel, expected, 'gateLabel');
    assert.equal(result.transparentCorner, true, 'Canvas pixel (1568,768) must be transparent');
    assert.ok(result.roofBluePixels > 500, `Blue roof pixels were ${result.roofBluePixels}`);
    assert.ok(result.towerBluePixels >= 300, `Left tower blue pixels were ${result.towerBluePixels}`);
    assert.ok(result.darkOpaque > 120, `Dark opaque text pixels were ${result.darkOpaque}`);
    assert.ok(Number.isFinite(result.railValue) && result.railValue >= 0, `#rail aria-valuenow was ${result.railValue}`);
    assert.ok(
      result.railValue === 0 && result.railPixel &&
        result.railPixel[3] > 0 &&
        result.railPixel[0] > result.railPixel[2] &&
        result.railPixel[0] > 110,
      `#rail first-cell center should be a visible warm-gray pixel, got ${result.railPixel}`
    );
  };

  await verify();
  await page.keyboard.press('Escape');
  await f.locator('#result.p12 h2').waitFor({ state: 'visible', timeout: 5000 });
  await page.keyboard.press('Escape');
  await f.locator('#stem canvas').waitFor({ state: 'visible', timeout: 5000 });
  await verify();
};
