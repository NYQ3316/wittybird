'use strict';
const assert = require('node:assert/strict');

async function assertVisible(locator) {
  await locator.waitFor({state:'visible'});
}
async function assertNoButtons(scope) {
  assert.equal(await scope.locator('button, [role="button"], a[href]').count(),0);
}
async function checkPlay(frame) {
  await frame.locator('body').waitFor({state:'attached'});
  const forbidden = frame.locator('#quizPause,#floatPause,#reviewPauseBtn,#back,[data-action="back"],button[aria-label="暂停游戏"]');
  const extras = await forbidden.evaluateAll(elements => elements
    .filter(element => !element.closest('#podium, #pauseMenu, .rank-board'))
    .map(element => element.outerHTML.slice(0,120)));
  assert.deepEqual(extras, [], 'Unexpected pause or back controls');
}
async function checkEmpty(frame) {
  const article = frame.locator('article');
  await assertVisible(article);
  assert.equal((await article.innerText()).trim(),'暂无错题');
  assert.equal(await article.evaluate(el=>el.onclick===null),true);
  await assertNoButtons(article);
  await checkPlay(frame);
}
async function checkFailure(frame) {
  const body = frame.locator('body');
  await assertVisible(body.getByText('错题存档读写失败'));
  await assertNoButtons(body);
  await checkPlay(frame);
}
async function checkTeamError(frame) {
  const panel = frame.locator('#panel');
  await assertVisible(panel.getByText(/组队竞答暂时无法启动|题目未生成/));
  await assertNoButtons(panel);
  await checkPlay(frame);
}
module.exports = {checkEmpty,checkFailure,checkTeamError,checkPlay};
