const assert = require("node:assert/strict");

module.exports = async function (page, f) {
  const result = await f.evaluate(() => {
    const motion = window.gateMotion;
    const journey = window.journey;
    const state = s;
    const canvasContext = rc;

    if (typeof motion !== "function" || typeof journey !== "function") {
      throw new Error("Production gateMotion/journey functions are unavailable");
    }
    if (!state || !canvasContext || typeof canvasContext.getImageData !== "function") {
      throw new Error("Production state s or canvas context rc is unavailable");
    }
    if (canvasContext.canvas.width !== 1920 || canvasContext.canvas.height !== 1080) {
      throw new Error("Expected the 1920x1080 production character canvas");
    }

    const originalSide = state.side;
    const canvas = canvasContext.canvas;
    const originalPixels = canvasContext.getImageData(0, 0, canvas.width, canvas.height);

    try {
      const sides = [false, true];
      const samples = [];

      for (const right of sides) {
        const frames = [];
        for (let t = 0; t <= 3000; t += 50) {
          const actors = motion(t, right);
          if (!Array.isArray(actors) || actors.length !== 4) {
            throw new Error("gateMotion must return the player and three partners");
          }
          frames.push({
            t,
            actors: actors.map(({ x, y, h }) => ({ x, y, h }))
          });
        }

        const pixelChecks = [];
        for (const t of [1000, 1650, 2400]) {
          state.side = right;
          canvasContext.clearRect(0, 0, canvas.width, canvas.height);
          journey(t);

          const actors = motion(t, right);
          const checks = actors.slice(0,1).map(({ x, y, h }) => {
            const cx = Math.round(x);
            const cy = Math.round(y - h / 2);
            const left = Math.max(0, cx - 18);
            const top = Math.max(0, cy - 18);
            const width = Math.min(canvas.width - left, 37);
            const height = Math.min(canvas.height - top, 37);
            const pixels = canvasContext.getImageData(left, top, width, height).data;
            let nonTransparent = 0;
            for (let i = 3; i < pixels.length; i += 4) {
              if (pixels[i] !== 0) nonTransparent++;
            }
            return nonTransparent;
          });
          pixelChecks.push({ t, checks });
        }

        samples.push({ right, frames, pixelChecks });
      }

      return samples;
    } finally {
      state.side = originalSide;
      canvasContext.putImageData(originalPixels, 0, 0);
    }
  });

  for (const { right, frames, pixelChecks } of result) {
    const at = (t) => {
      const frame = frames.find((sample) => sample.t === t);
      assert.ok(frame, `missing ${t}ms frame for side=${right}`);
      return frame.actors[0];
    };

    const startX = right ? 1240 : 680;
    assert.equal(at(0).x, startX, `initial x for side=${right}`);
    assert.equal(at(1100).x, startX, `launch x for side=${right}`);
    assert.equal(at(1100).y, 930, `launch y for side=${right}`);
    assert.equal(at(1100).h, 232, `launch height for side=${right}`);
    assert.equal(at(2200).x, 1636, `arrival x for side=${right}`);
    assert.equal(at(2200).y, 962, `arrival y for side=${right}`);
    assert.equal(at(2200).h, 158, `arrival height for side=${right}`);

    let previousX = at(0).x;
    for (const frame of frames) {
      const player = frame.actors[0];
      assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y) && Number.isFinite(player.h),
        `finite player coordinates at ${frame.t}ms for side=${right}`);
      assert.ok(player.x >= previousX, `horizontal motion is monotonic at ${frame.t}ms for side=${right}`);
      previousX = player.x;
    }

    const flight = frames.filter(({ t }) => t >= 1100 && t <= 2200);
    const peakIndex = flight.reduce((best, frame, index) =>
      frame.actors[0].y < flight[best].actors[0].y ? index : best, 0);
    const peakY = flight[peakIndex].actors[0].y;
    assert.ok(930 - peakY > 70, `rise exceeds 70px for side=${right}`);
    for (let i = 1; i <= peakIndex; i++) {
      assert.ok(flight[i].actors[0].y <= flight[i - 1].actors[0].y,
        `vertical ascent is monotonic for side=${right}`);
    }
    for (let i = peakIndex + 1; i < flight.length; i++) {
      assert.ok(flight[i].actors[0].y >= flight[i - 1].actors[0].y,
        `vertical descent is monotonic for side=${right}`);
    }

    for (const frame of frames.filter(({ t }) => t >= 2400)) {
      assert.deepEqual(frame.actors[0], at(2400), `player is stationary at ${frame.t}ms for side=${right}`);
      assert.deepEqual(frame.actors.slice(1), frames.find(({ t }) => t === 2400).actors.slice(1),
        `partners are stationary at ${frame.t}ms for side=${right}`);
    }

    for (const { t, checks } of pixelChecks) {
      assert.equal(checks.length, 1);
      assert.ok(checks.every((count) => count > 0),
        `journey(${t}) draws non-transparent pixels near the player for side=${right}`);
    }
  }
};
