const assert = require('node:assert/strict');

module.exports = async function (page, f) {
  const deadline = Date.now() + 5000;

  async function waitFor(check, message) {
    while (Date.now() < deadline) {
      if (await check()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.fail(`Timed out waiting for ${message}`);
  }

  async function styleValue(selector, property, pseudo = null) {
    return f.locator(selector).evaluate(
      (element, args) =>
        getComputedStyle(element, args.pseudo).getPropertyValue(args.property),
      { property, pseudo }
    );
  }

  assert.match(await styleValue('#game', 'background-image'), /lake-0\.webp/i);
  assert.match(
    await styleValue('#board', 'border-image-source', '::before'),
    /quiz29\/board\.png/i
  );
  assert.match(await styleValue('#stem', 'background-image'), /quiz29\/(?:tall|paper)\.png/i);

  const stemBox = await f.locator('#stem').boundingBox();
  const canvasBox = await f.locator('#stem canvas').boundingBox();
  const trackBox = await f.locator('#track').boundingBox();
  assert.ok(stemBox && canvasBox && trackBox, 'stem, canvas, and track must have boxes');
  assert.ok(canvasBox.x >= stemBox.x && canvasBox.y >= stemBox.y);
  assert.ok(
    canvasBox.x + canvasBox.width <= stemBox.x + stemBox.width &&
      canvasBox.y + canvasBox.height <= stemBox.y + stemBox.height,
    'canvas must fit inside stem'
  );
  assert.ok(canvasBox.y + canvasBox.height <= trackBox.y, 'canvas must not overlap track');

  const barBox = await f.locator('#bar').boundingBox();
  assert.ok(barBox && barBox.width > 0, '#bar must have nonzero width');

  const boxes = f.locator('.box');
  assert.equal(await boxes.count(), 2);
  assert.match(await styleValue('.box:nth-of-type(1)', 'background-image'), /quiz29\/box\.png/i);
  for (const [index, expectedLeft] of [526, 1086].entries()) {
    const box = await boxes.nth(index).evaluate(element => ({
      offsetWidth: element.offsetWidth,
      offsetLeft: element.offsetLeft
    }));
    assert.equal(box.offsetWidth, 308);
    assert.equal(box.offsetLeft, expectedLeft);
  }

  await page.keyboard.press('ArrowLeft');
  await waitFor(async () => {
    const selected = f.locator('.box.selected');
    if ((await selected.count()) !== 1) return false;
    const selectedFilter = await selected.evaluate(element => getComputedStyle(element).filter);
    const otherFilter = await boxes.nth(1).evaluate(el => getComputedStyle(el).filter);
    return await boxes.first().evaluate(el => el.classList.contains('selected')) && selectedFilter !== otherFilter;
  }, 'the first box to be selected with a different filter');

  await page.keyboard.press('Escape');
  await waitFor(() => f.locator('#result.p12 h2').isVisible(), '#result.p12 h2 to become visible');

  await page.keyboard.press('Escape');
  await waitFor(() => f.locator('#stem canvas').isVisible(), '#stem canvas to become visible');

  assert.equal(await f.locator('#track').isVisible(), true);
  assert.equal(await boxes.nth(0).isVisible(), true);
  assert.equal(await boxes.nth(1).isVisible(), true);
};