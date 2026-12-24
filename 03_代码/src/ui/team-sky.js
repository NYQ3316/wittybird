// PAGE-09 · R59. Each game owns its clock. Only a real board close starts a step.
function createSkyClock() {
  let steps = 0, lastRound = 0, active = null;
  return {
    begin(round, duration, finished) {
      if (finished || active || round <= lastRound) return;
      lastRound = round;
      active = { duration, target: steps + 1 };
    },
    time(elapsed) {
      const p = !active ? 0 : active.duration <= 0 ? 1 :
        Math.max(0, Math.min(1, elapsed / active.duration));
      return ((steps % 24 + p * p * (3 - 2 * p)) * 1500) % 36000;
    },
    finish() {
      if (!active) return;
      steps = active.target;
      active = null;
    }
  };
}

window.createTeamSky = function (data) {
  const width = 1920;
  const height = 1080;
  const size = 512;
  const duration = 36000;
  const moonBody = data[4] && data[4].body;

  const layer = document.createElement("canvas");
  layer.width = layer.height = size;
  const mix = layer.getContext("2d");

  const images = new Map();
  const cache = document.createElement("canvas");
  cache.width = width;
  cache.height = height;
  const ctx = cache.getContext("2d");
  let cachedTime = null;

  function request(url) {
    if (!url) return null;
    if (!images.has(url)) {
      const image = new Image();
      image.decoding = "async";
      image.src = url;
      images.set(url, image);
      image.decode?.().catch(() => {}); // Missing textures keep the last valid sky.
    }
    return images.get(url);
  }
  for (const frame of data) {
    request(frame.bg);
    request(frame.body);
  }

  function ready(url) {
    if (!url) return true;
    const image = request(url);
    return !!image && image.complete && image.naturalWidth > 0;
  }

  function kind(frame) {
    if (!frame || !frame.body) return "none";
    return frame.body === moonBody ? "moon" : "body";
  }

  function drawBody(c, frame, x, y, alpha) {
    if (!frame.body || alpha <= 0) return;
    const image = request(frame.body);
    if (!image || !image.complete || !image.naturalWidth) return;

    c.save();
    c.globalAlpha = alpha;
    c.drawImage(image, x - 256, y - 256, size, size);
    c.restore();
  }

  function frameAt(ms) {
    if (!data.length) return null;
    const p = ms / duration * data.length;
    const i = Math.floor(p) % data.length;
    return {
      a: data[i],
      b: data[(i + 1) % data.length],
      u: p - Math.floor(p)
    };
  }

  function compose(c, ms) {
    const {a, b, u} = frameAt(ms);
    const required = [a.bg, a.body];
    if (u > 0) required.push(b.bg, b.body);
    if (!required.every(ready)) return;
    c.clearRect(0, 0, width, height);
    c.drawImage(request(a.bg), 0, 0, width, height);
    if (u > 0) {
      c.globalAlpha = u;
      c.drawImage(request(b.bg), 0, 0, width, height);
      c.globalAlpha = 1;
    }

    const ka = kind(a);
    const kb = kind(b);
    if (ka === kb && ka !== "none") {
      const h = function (v, w, m, n) {
        return v + (w - v) * u * u * (3 - 2 * u) +
          u * (1 - u) * ((1 - u) * m - u * n);
      };
      const speeds = [[214, -285], [550, 220], [65, 90], null, null, null, null, [44, -83]];
      const m = speeds[data.indexOf(a)];
      const n = speeds[data.indexOf(b)];
      const x = m ? h(a.x, b.x, m[0], n[0]) : a.x + (b.x - a.x) * u;
      const y = m
        ? h(a.y, b.y, m[1], n[1]) -
          (a === data[0] ? 46 : 0) * 16 * u * u * (1 - u) * (1 - u)
        : a.y + (b.y - a.y) * u - 38 * Math.sin(Math.PI * u);

      if (!u || a.body === b.body) {
        drawBody(c, a, x, y, 1);
      } else {
        mix.clearRect(0, 0, size, size);
        mix.globalCompositeOperation = "lighter";
        mix.globalAlpha = 1 - u;
        const imageA = request(a.body);
        if (imageA && imageA.complete && imageA.naturalWidth) mix.drawImage(imageA, 0, 0);
        mix.globalAlpha = u;
        const imageB = request(b.body);
        if (imageB && imageB.complete && imageB.naturalWidth) mix.drawImage(imageB, 0, 0);
        mix.globalAlpha = 1;
        mix.globalCompositeOperation = "source-over";
        c.drawImage(layer, x - 256, y - 256);
      }
    } else {
      const fade = function (t) {
        return Math.max(0, Math.min(1, 1.6 * t - 0.3));
      };
      if (ka !== "none") drawBody(c, a, a.x + 65 * u, a.y + 90 * u, fade(1 - u));
      if (kb !== "none") drawBody(c, b, b.x - 44 * (1 - u), b.y + 83 * (1 - u), fade(u));
    }

    c.globalAlpha = 1;
    cachedTime = ms;
  }

  return function draw(c, ms, fallback) {
    if (ms !== cachedTime) compose(ctx, ms);
    c.drawImage(cachedTime === null ? fallback : cache, 0, 0, width, height);
  };
};
