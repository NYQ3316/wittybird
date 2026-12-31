module.exports = async page => {
  const assert = require('node:assert/strict');

  await page.waitForFunction(() =>
    Game &&
    CloseCue &&
    Game.state &&
    document.querySelector('#quizPaper') &&
    document.querySelector('.block.wonder-ready')
  );

  const paper = page.locator('#quizPaper');
  const paperBox = await paper.boundingBox();
  assert.ok(paperBox, '题板应可见');
  assert.ok(Math.abs(paperBox.width - 940 * 2 / 3) < 2, '题板宽度应符合设计尺寸');
  assert.ok([170,233].some(h=>Math.abs(paperBox.height-h/1.5)<2), '题板高度应符合设计尺寸');
  assert.ok(await page.locator('.block.wonder-ready').count() > 0, '应存在就绪答案箱');
  assert.equal(await page.locator('.wb-paper').count(), 0, '常态不应显示旧便笺');

  const scoreTags = page.locator('.scoreTag');
  const tagCount = await scoreTags.count();
  assert.ok(tagCount === 4, '应存在分数标签');

  const playerXs = await page.evaluate(() =>
    Array.from({ length: 4 }, (_, i) => Game.playerX(i))
  );
  for (let i = 0; i < tagCount; i++) {
    const box = await scoreTags.nth(i).boundingBox();
    assert.ok(box, `分数标签 ${i} 应可见`);
    const expectedX = playerXs[i];
    assert.ok(Math.abs(box.width-200)<1 && Math.abs(box.y-644)<1);
    const block=await page.locator('.block.wonder-ready').nth(i).boundingBox();
    assert.ok(Math.abs(block.width-266/1.5)<1 && Math.abs(block.x+block.width/2-expectedX)<1);
    assert.ok(
      Math.abs(box.x + box.width / 2 - expectedX) < 3,
      `分数标签 ${i} 应与 Game.playerX(${i}) 对齐`
    );
  }

  const cueCases = [
    { kind: 'complete', width: 339, height: 144 },
    { kind: 'perfect', width: 384, height: 144 },
    { kind: 'timeout', width: 384, height: 144 },
    { kind: 'none', width: 573, height: 144 }
  ];

  for (const { kind, width, height } of cueCases) {
    await page.evaluate(kind => {
      const host = document.querySelector('#quizCue');
      host.hidden = false;
      const cue = CloseCue.show(host, kind);
      CloseCue.render(cue, 500);
    }, kind);

    const host = page.locator('#quizCue');
    await page.waitForFunction(() => {
      const host = document.querySelector('#quizCue');
      return host && !host.hidden &&
        Array.from(host.querySelectorAll('img')).every(img => img.complete && img.naturalWidth > 0);
    });

    const paperImage = host.locator('img').first();
    assert.ok(await paperImage.count() > 0, `${kind} 纸签应加载图片`);
    const box = await paperImage.boundingBox();
    assert.ok(box, `${kind} 纸签应可见`);
    assert.ok(Math.abs(box.width - width * 2 / 3) < 3, `${kind} 纸签宽度应符合设计尺寸`);
    assert.ok(Math.abs(box.height - height * 2 / 3) < 3, `${kind} 纸签高度应符合设计尺寸`);

    await page.evaluate(() => {
      const host = document.querySelector('#quizCue');
      host.hidden = true;
      host.replaceChildren();
    });
  }

  const beforeRound = await page.evaluate(() => {
    Game.state = 'SETTLE';
    Game.showCloseCue();
    return Game.round;
  });

  await page.waitForFunction(() => {
    const clipPath = document.querySelector('#quizPaper').style.clipPath;
    return clipPath && clipPath !== 'none';
  });

  const frozen=await page.evaluate(()=>{
    Game.pauseGame();
    if(getComputedStyle(document.getElementById('questionBar')).opacity!=='0')throw Error('Pause leaked question');
    return document.querySelector('#quizPaper').style.transform;
  });
  await page.waitForTimeout(180);
  assert.ok(await page.evaluate(frozen=>Game.paused &&
    ['questionBar','blocks','wonderPieces','wonderAnswers'].every(id=>getComputedStyle(document.getElementById(id)).opacity==='0') &&
    document.querySelector('#quizPaper').style.transform===frozen,frozen));
  await page.evaluate(()=>Game.resumeGame());
  await page.waitForFunction(round =>
    Game.round === round + 1 &&
    Game.revealed && Game.state==='DROP' && !document.querySelector('#quizPaper').style.clipPath &&
    getComputedStyle(document.querySelector('#quizPaper')).visibility !== 'hidden' &&
    document.querySelector('#quizPaper').getBoundingClientRect().width > 0,
  beforeRound, { timeout: 10000 });

  const restored = await paper.boundingBox();
  assert.ok(restored, '下一题题板应恢复显示');
  assert.ok(Math.abs(restored.width - 940 * 2 / 3) < 2, '下一题题板宽度应恢复');
  assert.ok([170,233].some(h=>Math.abs(restored.height-h/1.5)<2), '下一题题板高度应恢复');
  assert.ok(await page.evaluate(()=>document.querySelector('#qRound').textContent.includes('第 '+(Game.round+1)+' /')), '下一题题头内容应存在');
};
