const assert = require('node:assert/strict');

module.exports = async function (page, f) {
  const readQuestion = () => f.evaluate(() => {
    const labels = [...document.querySelectorAll('.box .grade-label')];
    const face = document.querySelector('.grade-face');
    if (!face) throw new Error('Missing .grade-face');
    if (!labels.length && s.q.type !== 'image') throw new Error('Missing answers');
    const textLabels = labels.filter(el => el.textContent.trim());
    return {
      labels: textLabels.map(el => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const face = el.parentElement.getBoundingClientRect();
        return {
          text: el.textContent.trim(),
          face: {left:face.left,right:face.right,top:face.top,bottom:face.bottom},
          clientWidth: el.clientWidth, clientHeight: el.clientHeight,
          fontSize: parseFloat(style.fontSize),
          lineHeight: parseFloat(style.lineHeight),
          scrollWidth: el.scrollWidth,
          scrollHeight: el.scrollHeight,
          rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
        };
      })
    };
  });

  const checkQuestion = async () => {
    const { labels } = await readQuestion();
    if (!labels.length) return; // Image-only question.
    const sizes = labels.map(label => label.fontSize);
    assert.ok(sizes.every(size => size === sizes[0]), 'Question text must use a uniform font size');
    assert.ok(sizes[0] <= 60, 'Font size must be at most 60px');
    if (labels.some(label => [...label.text].length > 2 && !/^[+−－-]?\d+(?:[./:：]\d+)*%?$/.test(label.text))) {
      assert.ok(sizes[0] <= 48, 'Long answers must use a font size of at most 48px');
    }
    for (const label of labels) {
      const face = label.face;
      assert.ok(label.rect.left >= face.left && label.rect.right <= face.right &&
        label.rect.top >= face.top && label.rect.bottom <= face.bottom,
      'Text must remain within .grade-face');
      assert.ok(label.scrollWidth <= label.clientWidth, 'Text must not overflow horizontally');
      assert.ok(label.scrollHeight <= label.clientHeight, 'Text must not overflow vertically');
      const lines = label.text.split('\n').length;
      assert.ok(lines <= 2, 'Text must use at most two lines');
    }
  };


  await checkQuestion();

  for (let i = 0; i < 3; i++) {
    const right = await f.evaluate(() => s.q.right);
    assert.ok(right === 0 || right === 1, 'Expected s.q.right to be 0 or 1');
    const oldQuestion = await f.evaluate(() => s.index);
    await page.keyboard.press(right === 0 ? 'ArrowLeft' : 'ArrowRight');
    await page.keyboard.press('Space');
    await f.waitForFunction(previous => s.index > previous && s.phase === "answer", oldQuestion, {timeout:6000});
    await checkQuestion();
  }
};
