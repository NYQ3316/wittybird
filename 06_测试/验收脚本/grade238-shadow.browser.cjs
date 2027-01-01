'use strict';

const assert = require('node:assert/strict');

module.exports = async function (page, f) {
  const shadow = f.locator('#game #shadow');
  async function phase() {
    return f.evaluate(() => s.phase);
  }

  async function checkShadow(expectedCenterX) {
    const geometry = await shadow.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const gameRect = element.closest('#game').getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity) !== 0;

      return {
        visible,
        x: ((rect.left + rect.right) / 2 - gameRect.left) * 1920 / gameRect.width,
        y: (rect.top - gameRect.top) * 1080 / gameRect.height,
        bottom: (rect.bottom-gameRect.top)*1080/gameRect.height,
        width: rect.width * 1920 / gameRect.width,
        gameWidth: gameRect.width,
        gameHeight: gameRect.height
      };
    });

    assert.ok(geometry.gameWidth > 0 && geometry.gameHeight > 0, 'game must have a nonzero rendered size');
    assert.ok(geometry.visible, '#shadow must be visible outside the jump interval');
    assert.ok(Math.abs(geometry.x - expectedCenterX) <= 2, `shadow center should be ${expectedCenterX} in design coordinates; got ${geometry.x}`);
    assert.ok(geometry.y >= 924 && geometry.bottom <= 935, `shadow y should be within 924..935; got ${geometry.y}`);
    assert.ok(geometry.width <= 135, `shadow width must not exceed 135; got ${geometry.width}`);
  }

  assert.equal(await phase(), 'answer', 'frame must begin in the answer phase');
  await checkShadow(960);

  await page.keyboard.press('ArrowLeft');
  await f.waitForTimeout(200);
  await checkShadow(680);

  await page.keyboard.press('ArrowRight');
  await f.waitForTimeout(200);
  await checkShadow(1240);

  await page.keyboard.press('Space');
  await f.waitForTimeout(80);

  if (await shadow.isVisible()) await checkShadow(1240);

  await f.waitForFunction(() => s.phase === 'feedback', null, { timeout: 10000 });
  await f.waitForFunction(() => s.phase === 'answer', null, { timeout: 15000 });
  await checkShadow(1240);
};
