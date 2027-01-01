const assert = require('node:assert/strict');

module.exports = async page => {
  try {
    const result = await page.evaluate(async () => {
      const timeoutMs = 30000;
      const deadline = Date.now() + timeoutMs;
      const images = Array.from({ length: 8 }, (_, i) => {
        const image = new Image();
        image.src = new URL(`assets/shared/backgrounds/lake-${i}.webp?v=1.240`, location.href).href;
        return image;
      });

      while (images.some(image => !image.complete || !image.naturalWidth)) {
        if (Date.now() > deadline) throw new Error('Timed out loading lake backgrounds');
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      await Promise.all(images.map(image => image.decode()));

      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const expected = images.map(image => {
        const source = document.createElement('canvas');
        source.width = 1280;
        source.height = 720;
        const sourceCtx = source.getContext('2d', { willReadFrequently: true });
        sourceCtx.drawImage(image, 0, 0, 1280, 720);
        return sourceCtx.getImageData(0, 0, 1280, 720).data;
      });

      const points = [];
      for (let y = 0; y < 720; y += 12) {
        for (let x = 0; x < 1280; x += 12) points.push([x, y]);
      }
      const flags = points.filter(([x, y]) => y < 136 && (x < 230 || x >= 1050));
      const pixelError = (actual, reference, selected) => {
        let error = 0;
        let count = 0;
        for (const [x, y] of selected) {
          const offset = (y * 1280 + x) * 4;
          for (let c = 0; c < 3; c++) {
            error += Math.abs(actual[offset + c] - reference[offset + c]);
            count++;
          }
        }
        return error / count;
      };

      const snapshots = [];
      const runs = [
        { rounds: 48, frames: [2, 3, 4, 5, 6, 7, 0] },
        { rounds: 24, frames: [0, 1, 2] },
        { rounds: 12, frames: [0] }
      ];

      for (const run of runs) {
        QuizLake.reset();
        QuizLake.prepare(run.rounds);

        const drawUntilFrame = async (round, ms, frame) => {
          while (true) {
            const ready = QuizLake.draw(ctx, round, ms);
            if (ready !== false) {
              const actual = ctx.getImageData(0, 0, 1280, 720).data;
              if (pixelError(actual, expected[frame], points) < 2) return actual;
            }
            if (Date.now() > deadline) throw new Error(`Timed out rendering lake-${frame}.webp`);
            await new Promise(resolve => requestAnimationFrame(resolve));
          }
        };

        let initial = await drawUntilFrame(0, 0, run.frames[0]);
        snapshots.push({ frame: run.frames[0], flags: pixelError(initial, expected[0], flags) });

        for (let step = 2; step < run.frames.length; step += 2) {
          const round = step * 6;
          QuizLake.intro(round, 1000);
          for (const [ms, frameIndex] of [
            [1000, step - 2],
            [2050, step - 1],
            [2850, step]
          ]) {
            const frame = run.frames[frameIndex];
            const actual = await drawUntilFrame(round, ms, frame);
            snapshots.push({ frame, flags: pixelError(actual, expected[0], flags) });
          }
        }
      }

      return {
        dimensions: images.map(image => [image.naturalWidth, image.naturalHeight]),
        snapshots
      };
    });

    result.dimensions.forEach((size, frame) => {
      assert.deepEqual(size, [1920, 1080], `lake-${frame}.webp must be 1920x1080`);
    });
    for (const snapshot of result.snapshots) {
      assert.ok(
        snapshot.flags < 4,
        `lake-${snapshot.frame}.webp campus pennant sky mismatch: corner mean RGB error ${snapshot.flags}`
      );
    }
  } finally {
    await page.evaluate(() => {
      if (typeof QuizLake !== 'undefined') QuizLake.reset();
    });
  }
};
