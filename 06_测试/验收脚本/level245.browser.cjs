module.exports = async function (page, expected) {
  const fail = (message) => { throw new Error(message); };
  const sample = async (ms) => page.evaluate((time) => {
    running = false;
    elapsed = time;
    render();
    const title = document.querySelector('#endTitle');
    const label = document.querySelector('#label');
    const bird = document.querySelector('#bird');
    const box = (element) => {
      const r = element.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    return {
      opacity: Number(getComputedStyle(title).opacity),
      text: title.textContent,
      label: label.textContent,
      birdTop: parseFloat(getComputedStyle(bird).top),
      titleBox: box(title),
      birdBox: box(bird),
      viewport: { width: innerWidth, height: innerHeight }
    };
  }, ms);

  const at0 = await sample(0);
  if (at0.opacity !== 0) fail('Title is not transparent at 0ms.');
  if (at0.label.includes(expected)) fail('Label is not the old label at 0ms.');

  const at1500 = await sample(1500);
  const at2000 = await sample(2000);
  if (!(at1500.birdTop > Math.min(at0.birdTop, at2000.birdTop) &&
        at1500.birdTop < Math.max(at0.birdTop, at2000.birdTop))) {
    fail('Bird is not between its endpoint positions at 1500ms.');
  }
  if (at1500.opacity <= 0) fail('Title is not visible at 1500ms.');
  if (!at2000.label.includes(expected)) fail('Target label is absent at 2000ms.');

  const at3000 = await sample(3000);
  const at3900 = await sample(3900);
  for (const [time, state] of [[3000, at3000], [3900, at3900]]) {
    if (state.opacity < 0.95 || !state.text.includes(expected)) {
      fail(`Title is not readable or missing the target at ${time}ms.`);
    }
  }
  if (at3000.birdTop !== at2000.birdTop || at3900.birdTop !== at2000.birdTop) fail('Bird moved after reaching its final position.');
  const b = at3000.titleBox;
  if (b.left < 0 || b.top < 0 || b.right > at3000.viewport.width || b.bottom > at3000.viewport.height) {
    fail('Title is outside the viewport at 3000ms.');
  }
  const bird = at3000.birdBox;
  if (b.left < bird.right && b.right > bird.left && b.top < bird.bottom && b.bottom > bird.top) {
    fail('Title overlaps the bird at 3000ms.');
  }

  const at4199 = await sample(4199);
  if (at4199.opacity >= at3900.opacity) fail('Title does not fade by 4199ms.');
  const endAt = await page.evaluate(() => endAt);
  if (endAt !== 4200) fail(`Expected endAt 4200, got ${endAt}.`);
};
