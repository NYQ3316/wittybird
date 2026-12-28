'use strict';

const assert = require('node:assert/strict');

async function assertStandardPanel(panel, stageBox) {
  assert.equal(await panel.locator('.p12-hint').count(), 0, '暂停面板不得包含 .p12-hint');
  assert.equal(await panel.getByText(/计时已冻结/).count(), 0, '暂停面板不得显示“计时已冻结”文案');

  const background = await panel.evaluate(async (element) => {
    const style = getComputedStyle(element);
    const match = style.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/);
    if (!match) throw new Error('暂停底图缺失');
    const image = new Image();
    image.src = match[1];
    await image.decode();
    return {
      imageName: decodeURIComponent(new URL(image.src).pathname.split('/').pop()),
      decoded: image.naturalWidth === 788 && image.naturalHeight === 569,
      position: style.backgroundPosition,
      size: style.backgroundSize,
    };
  });

  assert.equal(background.imageName, '暂停面板·标准.png', '背景图应为暂停面板·标准.png');
  assert.equal(background.decoded, true, '背景图应已成功解码');
  assert.equal(background.position, '566px 277px');
  assert.equal(background.size, '788px 569px');

  const buttons = panel.locator('button');
  assert.equal(await buttons.count(), 2, '暂停面板应恰有两个 button');

  for (const [index, expected] of [[0, [960, 531]], [1, [960, 660]]]) {
    const box = await buttons.nth(index).boundingBox();
    assert.ok(box, `第 ${index + 1} 个 button 应有 boundingBox`);

    assert.ok(Math.abs(box.width * 1920 / stageBox.width - 510) < 1);
    assert.ok(Math.abs(box.height * 1080 / stageBox.height - 99) < 1);
    const centerX = ((box.x + box.width / 2 - stageBox.x) / stageBox.width) * 1920;
    const centerY = ((box.y + box.height / 2 - stageBox.y) / stageBox.height) * 1080;

    assert.ok(Math.abs(centerX - expected[0]) <= 1, `第 ${index + 1} 个 button 中心 X 应为 ${expected[0]}，实际为 ${centerX}`);
    assert.ok(Math.abs(centerY - expected[1]) <= 1, `第 ${index + 1} 个 button 中心 Y 应为 ${expected[1]}，实际为 ${centerY}`);
  }
}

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
  const buttons = panel.locator(':scope > button');
  const resume = buttons.nth(0);
  const exit = buttons.nth(1);

  assert.equal(await title.count(), 1, 'pause panel must contain one direct h2');
  assert.equal(await buttons.count(), 2, 'pause panel must contain exactly two direct buttons');

  assert.equal(
    (await title.innerText()).trim(),
    team ? '休息一下' : '游戏暂停',
    'pause title'
  );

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

  // Let the production resize handler apply the new stage transform before measuring.
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
  const stageBox = await stage.boundingBox();
  const overlayBox = await overlay.boundingBox();
  assert.ok(stageBox && overlayBox, 'stage and pause overlay must have bounding boxes');

  const scaleX = stageBox.width / 1920;
  const expectedCenterX = stageBox.x + 960 * scaleX;
  const overlayCenterX = overlayBox.x + overlayBox.width / 2;
  assert.ok(
    Math.abs(overlayCenterX - expectedCenterX) <= 2,
    'pause overlay heat area must be centered at design coordinate x=960'
  );

  await assertStandardPanel(panel, stageBox);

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
