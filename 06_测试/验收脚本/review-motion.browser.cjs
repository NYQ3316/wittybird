const assert = require('node:assert/strict');

module.exports = async function checkReviewMotion(f) {
  const initial = await f.evaluate(() => ({
    index: s.index, phase: s.phase, wrongSide: 1 - s.q.right
  }));
  assert.equal(initial.phase, 'answer');
  const waitForAction = action => f.waitForFunction(
    expected => document.querySelector('#bird').dataset.action === expected, action
  );
  const playMoveAndJump = side => f.evaluate(selectedSide => {
    gameLoop.move(selectedSide, nowGame());
    gameLoop.jump(nowGame());
  }, side);
  const nextQuestion = index => f.waitForFunction(
    previous => s.index === previous + 1 && s.phase === 'answer', index
  );
  await playMoveAndJump(initial.wrongSide);
  await waitForAction('success-up');
  await waitForAction('fail-up');
  await f.evaluate(() => window.reviewPause());
  const pausedSrc = await f.locator('#bird').getAttribute('src');
  await f.waitForTimeout(300);
  assert.equal(await f.locator('#bird').getAttribute('src'), pausedSrc);
  assert.equal(await f.isVisible('#again'),true);
  await f.evaluate(() => window.reviewPause());
  await waitForAction('fail-down-quiz');
  await nextQuestion(initial.index);
  await waitForAction('sad-idle');
  const next = await f.evaluate(() => ({index:s.index,rightSide:s.q.right}));
  await playMoveAndJump(next.rightSide);
  await waitForAction('success-up');
  await waitForAction('success-down');
  await nextQuestion(next.index);
  await waitForAction('idle');
};
