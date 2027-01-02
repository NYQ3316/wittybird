module.exports = async function(page) {
  await page.waitForFunction(() =>
    Game &&
    Game.state === 'OPENING' &&
    Game.openingBirds.length > 0
  );

  const result = await page.evaluate(() => {
    const game = Game;
    let canvas;
    const ui = document.querySelector('#ui');

    const fail = message => {
      throw new Error(`Production opening check failed: ${message}`);
    };

    if (!ui) fail('expected #guide242 and #ui');

    const visible = element => {
      if (!element || !element.isConnected) return false;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0;
    };

    const at = ms => {
      game.update(game.openingStart + game.openingTimeline.jumpEnd + ms);
    };

    const pixels = (x, y, width, height) => {
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) fail('guide canvas has no 2D context');
      return context.getImageData(x, y, width, height).data;
    };

    const equalBytes = (a, b) =>
      a.length === b.length && a.every((value, index) => value === b[index]);

    const differentBytes = (a, b) =>
      a.length === b.length && a.some((value, index) => value !== b[index]);

    at(-1);
    if (document.querySelector("#guide242")) fail('guide canvas visible before opening timeline');

    at(800);
    canvas=document.querySelector('#guide242');
    if (!visible(canvas)) fail('guide canvas not visible at opening timeline start');
    if (canvas.width !== 1920 || canvas.height !== 1080) {
      fail(`unexpected guide canvas dimensions ${canvas.width}x${canvas.height}`);
    }
    if (canvas.parentElement !== ui) fail('guide canvas is not under #ui');

    const full = pixels(0, 0, canvas.width, canvas.height);
    if (!full.some(value => value !== 0)) fail('guide canvas has no rendered pixels');

    const style = getComputedStyle(canvas);
    if (style.pointerEvents !== 'none') fail('guide canvas accepts pointer events');

    const titlePixels = pixels(740, 25, 440, 82);
    if (!titlePixels.some(value => value !== 0)) fail('first title region is empty');
    at(3601);
    const freezeA = pixels(0, 0, canvas.width, canvas.height);
    at(4399);
    const freezeB = pixels(0, 0, canvas.width, canvas.height);
    if (!equalBytes(freezeA, freezeB)) fail('opening freeze changed between 3601 and 4399 ms');

    at(4700);
    const tearsA = pixels(0, 0, canvas.width, canvas.height);
    at(5000);
    const tearsB = pixels(0, 0, canvas.width, canvas.height);
    if (!differentBytes(tearsA, tearsB)) fail('tears did not move during opening');

    const secondTitlePixels = pixels(740, 25, 440, 82);
    if (!differentBytes(titlePixels, secondTitlePixels)) {
      fail('title pixel regions are not different');
    }

    at(8801);
    const freezeC = pixels(0, 0, canvas.width, canvas.height);
    at(9599);
    const freezeD = pixels(0, 0, canvas.width, canvas.height);
    if (!equalBytes(freezeC, freezeD)) fail('opening freeze changed between 8801 and 9599 ms');

    at(10000);
    const tearsC = pixels(0, 0, canvas.width, canvas.height);
    at(10200);
    const tearsD = pixels(0, 0, canvas.width, canvas.height);
    if (!differentBytes(tearsC, tearsD)) fail('final tears did not move');

    at(10399);
    if (game.state !== 'OPENING') fail('game left OPENING before 10400 ms');
    if (game.runClock) fail('Game.runClock active before 10400 ms');
    if (!visible(canvas)) fail('guide canvas removed before 10400 ms');

    at(10400.01);
    if (document.querySelector('#guide242')) fail('guide canvas remains at 10400 ms');

    return true;
  });

  if (result !== true) throw new Error('Production opening check failed');
};
