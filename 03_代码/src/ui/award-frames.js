const AwardFrames = (() => {
  const names = [
    ["win", "victory", 0, 512, 111, 0],
    ["winPipi", "victory", 1, 512, 96, 0],
    ["win3", "victory", 2, 512, 0, 0],
    ["win4", "victory", 3, 512, 0, 0],
    ["clap", "applause", 0, 256, 56, -4],
    ["clapPipi", "applause", 1, 256, 56, -4],
    ["clap3", "applause", 2, 256, 0, 0],
    ["clap4", "applause", 3, 256, 0, 0]
  ];

  function create() {
    const queue = [];
    const cache = new Map();
    let active = 0;
    const concurrency = 4;

    function pump() {
      while (active < concurrency && queue.length) {
        const job = queue.shift();
        active += 1;

        const image = new Image();
        let settled = false;
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          image.onload = null;
          image.onerror = null;
          active -= 1;
          job.resolve({ image, ok });
          pump();
        };

        const timer = setTimeout(() => finish(false), 20000);
        image.onload = () => finish(true);
        image.onerror = () => finish(false);

        try {
          image.src = job.url;
        } catch (_) {
          finish(false);
        }
      }
    }

    function loadUrl(url) {
      if (!cache.has(url)) {
        const promise = new Promise((resolve) => {
          queue.push({ url, resolve });
          pump();
        });
        cache.set(url, promise);
      }
      return cache.get(url);
    }

    const result = {};

    for (const [name, action, roleIndex, size, sx, sy] of names) {
      const urls = BirdSequences.urls(action, roleIndex).map((url) => `../${url}`);
      const images = new Array(urls.length);
      let state = "loading";
      let started = false;
      let loadedPromise;

      function start() {
        if (started) return;
        started = true;
        state = "loading";

        loadedPromise = Promise.all(
          urls.map((url, index) =>
            loadUrl(url).then(({ image, ok }) => {
              images[index] = image;
              return ok;
            })
          )
        ).then((results) => {
          state = results.every(Boolean) ? "ready" : "failed";
          return images;
        });
      }

      Object.defineProperties(result, {
        [name]: {
          enumerable: true,
          value: {
            urls,
            images,
            sx,
            sy,
            size,
            get state() {
              start();
              return state;
            },
            get loaded() {
              start();
              return loadedPromise;
            }
          }
        }
      });
    }

    return result;
  }

  return { create };
})();
