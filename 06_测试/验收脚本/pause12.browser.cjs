'use strict';

const assert = require('node:assert/strict');

async function checkPause(page, team = false, review = false) {
  if (!team) {
    const sensitive = review ? '#board,.box,#feedback,#ledger' :
      '#questionBar,#blocks,#wonderAnswers,#wonderPieces,#wonderMarks,#floatLayer';
    const hidden = await page.locator(sensitive).evaluateAll(nodes =>
      nodes.length > 0 && nodes.every(node => {
        const style = getComputedStyle(node);
        return style.visibility === 'hidden' || style.display === 'none';
      }));
    assert.ok(hidden, 'question, answers and feedback must be hidden');
  }
  const stage = page.locator(review ? '#game' : '#stage');
  await stage.waitFor({ state: 'visible' });

  const overlay = stage.locator('.p12');
  await overlay.waitFor({ state: 'visible' });

  const panel = overlay.locator('.p12-panel');
  const title = panel.locator(':scope > h2');
  const hint = panel.locator(':scope > h2 + div.p12-hint');
  const buttons = panel.locator(':scope > button');
  const resume = buttons.nth(0);
  const exit = buttons.nth(1);

  assert.equal(await title.count(), 1, 'pause panel must contain one direct h2');
  assert.equal(await hint.count(), 1, 'pause hint must always exist');
  assert.equal(await buttons.count(), 2, 'pause panel must contain exactly two direct buttons');
  assert.equal(await hint.isVisible(), team, 'hint visibility must match pause variant');

  assert.equal(
    (await title.innerText()).trim(),
    team ? '休息一下' : '游戏暂停',
    'pause title'
  );
  assert.equal((await hint.innerText()).trim(), '暂停 / 计时已冻结', 'pause hint');

  assert.equal(
    (await resume.innerText()).trim(),
    review ? '继续游戏' : team ? '继续对局' : '回到游戏',
    'resume label'
  );
  assert.equal(
    (await exit.innerText()).trim(),
    review ? '返回主界面' : team ? '退出本局' : '退出游戏',
    'exit label'
  );

  const stageBox = await stage.boundingBox();
  const overlayBox = await overlay.boundingBox();
  assert.ok(stageBox && overlayBox, 'stage and pause overlay must have bounding boxes');

  const scaleX = stageBox.width / 1920;
  const scaleY = stageBox.height / 1080;
  const expectedCenterX = stageBox.x + 960 * scaleX;
  const overlayCenterX = overlayBox.x + overlayBox.width / 2;
  assert.ok(
    Math.abs(overlayCenterX - expectedCenterX) <= 2,
    'pause overlay heat area must be centered at design coordinate x=960'
  );

  const resumeBox = await resume.boundingBox();
  const exitBox = await exit.boundingBox();
  assert.ok(resumeBox && exitBox, 'both pause buttons must have bounding boxes');

  for (const [button, box, name] of [
    [resume, resumeBox, 'resume'],
    [exit, exitBox, 'exit']
  ]) {
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const designX = (centerX - stageBox.x) / scaleX;
    const designY = (centerY - stageBox.y) / scaleY;

    assert.ok(
      Math.abs(designX - 960) <= 2 / scaleX,
      `${name} button heat area must be centered at design coordinate x=960`
    );
    assert.ok(
      Math.abs(box.width / scaleX - 510) <= 2 / scaleX &&
        Math.abs(box.height / scaleY - 99) <= 2 / scaleY,
      `${name} button heat area must match 510x99 design pixels`
    );

    assert.ok(Math.abs(designY - ((team ? 556.5 : 531) + (name === 'exit' ? 129 : 0))) < 1);
  }

  async function checkArt(selected) {
    for (const btn of [resume, exit]) {
      const focused = btn === selected;
      const [bottom, icon, color, active] = await btn.evaluate(el => [
        ...['::before','::after'].map(p => decodeURI(getComputedStyle(el,p).backgroundImage)),
        getComputedStyle(el).color, el === document.activeElement
      ]);
      const suffix = focused ? '·聚焦.png' : '·常态.png';
      assert.equal(active, focused);
      assert.ok(bottom.includes('暂停按钮'+suffix));
      assert.ok(icon.includes((btn === resume ? '继续' : '退出')+suffix));
      assert.equal(color, focused ? 'rgb(255, 255, 255)' : 'rgb(53, 85, 121)');
    }
  }
  // Compare decoded pixels. Fractional transforms can round antialiased edges differently.
  const sharp = require('sharp');
  async function pixelDifference(a, b) {
    const [x,y] = await Promise.all([a,b].map(img => sharp(img).removeAlpha().raw().toBuffer()));
    assert.equal(x.length,y.length);
    let sum = 0;
    for(let i=0;i<x.length;i++) sum += Math.abs(x[i]-y[i]);
    return sum/x.length;
  }
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await checkArt(resume);
  const focusedScreenshot = await resume.screenshot();
  await resume.press('ArrowDown');
  assert.equal(
    await exit.evaluate((element) => element === document.activeElement),
    true,
    'ArrowDown must move focus to the second button'
  );
  await checkArt(exit);
  const downScreenshot = await resume.screenshot();
  assert.ok(await pixelDifference(downScreenshot, focusedScreenshot) > 20, 'ArrowDown must change button pixels');

  await exit.press('ArrowUp');
  assert.equal(
    await resume.evaluate((element) => element === document.activeElement),
    true,
    'ArrowUp must restore focus to the first button'
  );
  await checkArt(resume);
  const restoredScreenshot = await resume.screenshot();
  assert.ok(await pixelDifference(restoredScreenshot, downScreenshot) > 20, 'ArrowUp must change button pixels');
  const difference = await pixelDifference(restoredScreenshot, focusedScreenshot);
  assert.ok(difference < 1, 'ArrowUp pixel error per channel: ' + difference);
}

module.exports = checkPause;
