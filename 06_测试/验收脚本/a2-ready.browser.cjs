module.exports = async function checkReadyPixels(host) {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const mounted = window.A2Gesture.mount(host);
  const update = typeof mounted === "function" ? mounted : mounted && mounted.update;

  if (typeof update !== "function") {
    throw new Error("mount: update function unavailable; statistics={}");
  }

  const canvas = host.querySelector("canvas");
  if (!canvas) {
    throw new Error("mount: canvas unavailable; statistics={}");
  }
  if (canvas.width !== 560 || canvas.height !== 560) throw new Error("Unexpected canvas size");

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("mount: 2D context unavailable; statistics={}");
  }

  const countNear = (data, r, g, b) => {
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (
        data[i + 3] === 255 &&
        Math.abs(data[i] - r) <= 4 &&
        Math.abs(data[i + 1] - g) <= 4 &&
        Math.abs(data[i + 2] - b) <= 4
      ) count++;
    }
    return count;
  };

  const readStats = () => {
    const { data } = ctx.getImageData(0, 0, 560, 560);
    const stats = {
      white: countNear(data, 255, 253, 243),
      navy: countNear(data, 16, 45, 88),
      green: countNear(data, 16, 173, 128),
      blue: 0,
      bounds: null
    };

    let minX = 560, minY = 560, maxX = -1, maxY = -1;
    for (let y = 0; y < 560; y++) {
      for (let x = 0; x < 560; x++) {
        const i = (y * 560 + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
        if (a === 255 && b > 175 && r < 100 && g < 160) stats.blue++;
        if (a > 0) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (maxX >= 0) stats.bounds = { minX, minY, maxX, maxY };
    return stats;
  };

  const qualifies = (phase, s) => {
    if (s.white <= 4500 || s.navy <= 120) return false;
    if (phase === "waiting" || phase === "restored") return s.blue > 45000 && s.green === 0;
    if (phase === "hand-0.6") return s.blue > 12000 && s.green > 12000;
    if (phase === "hand-1") return s.green > 55000;
    return false;
  };

  const capture = async (phase, active, progress) => {
    update(active, progress);
    await sleep(275);
    const deadline = performance.now() + 3000;
    let stats;
    do {
      stats = readStats();
      if (qualifies(phase, stats)) return stats;
      if (performance.now() >= deadline) break;
      await sleep(50);
    } while (true);
    throw new Error(`${phase}: pixel criteria not met; statistics=${JSON.stringify(stats)}`);
  };

  const waiting = await capture("waiting", false, 0);
  const hand06 = await capture("hand-0.6", true, 0.6);
  const hand1 = await capture("hand-1", true, 1);
  const restored = await capture("restored", false, 0);

  for (const [phase, stats] of [["waiting", waiting], ["hand-0.6", hand06], ["hand-1", hand1], ["restored", restored]]) {
    const b = stats.bounds;
    if (!b || b.minX <= 0 || b.minY <= 0 || b.maxX >= 559 || b.maxY >= 559) {
      throw new Error(`${phase}: graphic touches canvas edge or has no bounds; statistics=${JSON.stringify(stats)}`);
    }
  }

  if (JSON.stringify(waiting.bounds) !== JSON.stringify(restored.bounds)) {
    throw new Error(`restored: bounds differ from waiting; statistics=${JSON.stringify({ waiting, restored })}`);
  }

  return { waiting, hand06, hand1, restored };
};
