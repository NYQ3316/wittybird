module.exports = async function (f) {
  const assert = require("node:assert/strict");

  const readIdleState = () =>
    f.evaluate(() => {
      const role = Number(document.querySelector("#hero").dataset.role);
      const el=document.querySelector('#hero');
      const width=selector=>document.querySelector(selector).offsetWidth;
      const [left,,right,foot]=enrollmentBounds.idle[role];
      const center=el.offsetLeft+(left+right)*el.offsetWidth/512;
      const bottom=el.offsetTop+foot*el.offsetWidth/256;
      return {
        role,
        heroWidth: width("#hero"),
        prevWidth: width("#prev"),
        nextWidth: width("#next"),
        center,
        bottom,
        expectedFoot: 862,
        expectedHeroWidth: 256 * BirdSequences.scale(role, "idle"),
        expectedSideWidth: [0,1,2,3].map(i=>190*BirdSequences.scale(i,"idle")),
      };
    });

  let previousRole = Number(
    await f.locator("#hero").getAttribute("data-role")
  );

  for (let i = 0; i < 4; i += 1) {
    await f.locator("#rh").click();
    await f.waitForTimeout(600);

    const state = await readIdleState();
    const expectedRole = (previousRole + 1) % 4;

    assert.equal(state.role, expectedRole, "hero role should advance modulo 4");
    assert.ok(
      Math.abs(state.heroWidth - state.expectedHeroWidth) <= 2,
      "hero width should match its idle scale"
    );
    assert.ok(
      Math.abs(state.prevWidth - state.expectedSideWidth[(state.role + 3) % 4]) <= 2,
      "previous character width should match its idle scale"
    );
    assert.ok(
      Math.abs(state.nextWidth - state.expectedSideWidth[(state.role + 1) % 4]) <= 2,
      "next character width should match its idle scale"
    );
    assert.ok(Math.abs(state.bottom - state.expectedFoot) <= 2, "hero foot should be at y=862");
    assert.ok(Math.abs(state.center - 960) <= 2, "hero should be horizontally centered");

    previousRole = state.role;
  }

  await f.locator("#hero").click();
  await f.waitForFunction(
    () => document.querySelector("#stage").dataset.phase === "confirmed"
  );

  await f.waitForFunction(()=>document.querySelector('#hero').naturalWidth===256);
  const confirmed = await f.evaluate(() => {
    const role = Number(document.querySelector("#hero").dataset.role);
    const hero = document.querySelector("#hero");
    const box = document.querySelector("#box");

    return {
      heroWidth: hero.offsetWidth,
      expectedWidth: 256 * BirdSequences.scale(role, "success-up"),
      heroTop: hero.offsetTop+enrollmentBounds["success-up"][role][1]*hero.offsetWidth/256,
      boxBottom: box.offsetTop+box.offsetHeight,
    };
  });

  assert.ok(
    Math.abs(confirmed.heroWidth - confirmed.expectedWidth) <= 2,
    "confirmed hero width should match the success-up scale"
  );
  assert.ok(
    Math.abs(confirmed.heroTop - confirmed.boxBottom) <= 2,
    "success-up tail-frame top should align with the bottom of #box"
  );
};
