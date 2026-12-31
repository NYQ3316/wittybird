const assert = require("node:assert/strict");

module.exports = async function (f, school) {
  const result = await f.evaluate(async (school) => {
    const assets = window.schoolPhotoAssets;
    if (!assets) throw new Error("window.schoolPhotoAssets is unavailable");

    const folder = `../../assets/school/毕业合影_V1.0/${school}/`;
    const hat = assets.hat;
    const overlay = assets.overlay;

    const loadImage = async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    };

    const image = await loadImage(overlay);
    const overlayCanvas = document.createElement("canvas");
    overlayCanvas.width = image.naturalWidth;
    overlayCanvas.height = image.naturalHeight;
    const overlayContext = overlayCanvas.getContext("2d", { willReadFrequently: true });
    overlayContext.drawImage(image, 0, 0);
    const pixels = overlayContext.getImageData(0, 0, overlayCanvas.width, overlayCanvas.height).data;

    let hasTransparent = false;
    let hasOpaque = false;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] === 0) hasTransparent = true;
      if (pixels[i] === 255) hasOpaque = true;
      if (hasTransparent && hasOpaque) break;
    }

    const photo = document.querySelector("#photo");
    if (!(photo instanceof HTMLCanvasElement)) {
      throw new Error("#photo canvas was not found");
    }

    const sample = await loadImage(`${folder}合影示例.png`);
    const expected = document.createElement("canvas");
    expected.width = photo.width;
    expected.height = photo.height;
    const expectedContext = expected.getContext("2d");
    expectedContext.drawImage(sample, 0, 0, 430, 454);

    const actualPixels = photo.getContext("2d", { willReadFrequently: true })
      .getImageData(0, 0, photo.width, photo.height).data;
    const expectedPixels = expectedContext
      .getImageData(0, 0, expected.width, expected.height).data;

    return {
      hat,
      overlay,
      overlayWidth: image.naturalWidth,
      hasTransparent,
      hasOpaque,
      pixelsMatch: actualPixels.length === expectedPixels.length &&
        actualPixels.every((value, index) => value === expectedPixels[index]),
    };
  }, school);

  const expectedOverlay = `../../assets/school/毕业合影_V1.0/${school}/佩戴层.png`;
  assert.equal(result.hat, expectedOverlay);
  assert.equal(result.overlay, expectedOverlay);
  assert.ok(!String(result.hat).includes("学士帽.png"));
  assert.ok(!String(result.overlay).includes("学士帽.png"));
  assert.equal(result.overlayWidth, 480);
  assert.equal(result.hasTransparent, true);
  assert.equal(result.hasOpaque, true);
  assert.equal(result.pixelsMatch, true);
};
