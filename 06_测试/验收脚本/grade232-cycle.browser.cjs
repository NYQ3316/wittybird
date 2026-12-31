'use strict';

const assert = require('node:assert/strict');

module.exports = async function test(page, f) {
  const timeout = 6000;

  async function waitForPhase(phase) {
    await f.waitForFunction(
      expected => s.phase === expected,
      phase,
      { timeout }
    );
    if (phase === 'answer') await checkLayout();
  }

  async function checkLayout() {
    const layout = await f.evaluate(() => {
      const board = document.querySelector('#board');
      const stem = document.querySelector('#stem');
      const track = document.querySelector('#track');
      const canvas = stem.querySelector('canvas');
      if (!board || !stem || !track || !canvas) return null;

      const stemHeight = stem.offsetHeight;
      const canvasRect = canvas.getBoundingClientRect();
      const trackRect = track.getBoundingClientRect();

      return {
        tall: board.classList.contains('tall'),
        stemHeight,
        trackOffsetTop: track.offsetTop,
        canvasBottom: canvasRect.bottom,
        trackTop: trackRect.top
      };
    });

    assert.ok(layout, 'Expected board, stem, track, and canvas in the frame');
    assert.equal(layout.stemHeight, layout.tall ? 233 : 170);
    assert.equal(layout.trackOffsetTop, layout.tall ? 193 : 130);
    assert.ok(layout.canvasBottom <= layout.trackTop, 'Paper canvas must not overlap the track');
  }

  await waitForPhase('answer');

  const right = await f.evaluate(() => s.q.right);
  assert.ok(right === 0 || right === 1, 'Expected s.q.right to identify the correct answer');

  await page.keyboard.press(right === 0 ? 'ArrowLeft' : 'ArrowRight');
  await page.keyboard.press('Space');
  await waitForPhase('feedback');

  await f.waitForFunction(() => document.querySelectorAll('.grade-chip').length === 6, null, { timeout });
  const perfectSrc = await f.locator('#feedback img').first().getAttribute('src');
  assert.ok(perfectSrc && perfectSrc.endsWith('perfect.png'), `Expected perfect.png, got ${perfectSrc}`);
  await f.waitForFunction(() => Number(document.querySelector('#rail')?.getAttribute('aria-valuenow')) === 1, null, { timeout });

  await waitForPhase('answer');
  await f.waitForFunction(
    () => document.querySelectorAll('.grade-chip').length === 0 &&
      Number(document.querySelector('#rail')?.getAttribute('aria-valuenow')) === 1,
    null,
    { timeout }
  );

  const nextRight = await f.evaluate(() => s.q.right);
  assert.ok(nextRight === 0 || nextRight === 1, 'Expected s.q.right to identify the correct answer');
  await page.keyboard.press(nextRight === 0 ? 'ArrowRight' : 'ArrowLeft');
  await page.keyboard.press('Space');
  await waitForPhase('feedback');

  const completeSrc = await f.locator('#feedback img').first().getAttribute('src');
  assert.ok(completeSrc && completeSrc.endsWith('complete.png'), `Expected complete.png, got ${completeSrc}`);
  await f.waitForFunction(() => Number(document.querySelector('#rail')?.getAttribute('aria-valuenow')) === 0, null, { timeout });

  await waitForPhase('answer');
  await f.waitForFunction(
    () => Number(document.querySelector('#rail')?.getAttribute('aria-valuenow')) === 0,
    null,
    { timeout }
  );
};
