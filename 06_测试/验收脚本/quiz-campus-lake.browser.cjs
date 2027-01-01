module.exports = async page => {
  const result = await page.evaluate(async () => {
    const assert = (condition, message) => {
      if (!condition) throw new Error(message);
    };

    const width = 1280;
    const height = 720;
    const version = '?v=1.241';
    const seasons = [0, 1, 2, 3];

    const loadImage = async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    };

    const backgrounds = await Promise.all(
      seasons.map(async season => {
        const image = await loadImage(
          `assets/shared/backgrounds/campus-h-${season}.webp${version}`
        );
        assert(
          image.naturalWidth === 1920 && image.naturalHeight === 1080,
          `底图季节${season}尺寸错误：${image.naturalWidth}x${image.naturalHeight}`
        );
        return image;
      })
    );
    const clouds = await Promise.all(
      seasons.map(season =>
        loadImage(`assets/shared/backgrounds/cloud-h-${season}.webp${version}`)
      )
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    assert(ctx, '无法创建测试 canvas');

    const referenceCanvas = document.createElement('canvas');
    referenceCanvas.width = width;
    referenceCanvas.height = height;
    const referenceCtx = referenceCanvas.getContext('2d', {
      willReadFrequently: true
    });
    assert(referenceCtx, '无法创建参考 canvas');

    const cloudPosition = (season, now) => {
      const time = now / 1000;
      let y = 177 + 2.8 * Math.sin(time * 1.55);
      if (season === 3) {
        y +=
          1.1 *
          Math.max(0, Math.sin(time * 3)) ** 4 *
          Math.sin(time * 50);
      }
      return y;
    };

    const drawReference = (season, now, withCloud = true) => {
      referenceCtx.clearRect(0, 0, width, height);
      referenceCtx.drawImage(backgrounds[season], 0, 0, width, height);
      if (withCloud) {
        const cloud = clouds[season];
        const cloudHeight = cloud.naturalHeight * (194 / cloud.naturalWidth);
        referenceCtx.drawImage(
          cloud,
          154 - 194 / 2,
          cloudPosition(season, now) - cloudHeight / 2,
          194,
          cloudHeight
        );
      }
      return referenceCtx.getImageData(0, 0, width, height).data;
    };

    const actualPixels = () => ctx.getImageData(0, 0, width, height).data;

    const checkRegion = (actual, expected, label, bounds, tolerance = 12) => {
      const [x0, y0, x1, y1] = bounds;
      let samples = 0;
      let differenceSum = 0;
      for (let y = y0; y < y1; y += 7) {
        for (let x = x0; x < x1; x += 7) {
          const i = (y * width + x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            const difference = Math.abs(actual[i + channel] - expected[i + channel]);
            assert(
              difference <= tolerance,
              `${label}像素不匹配，坐标(${x},${y})通道${channel}，差值${difference}`
            );
            differenceSum += difference;
            samples++;
          }
        }
      }
      assert(
        samples > 0 && differenceSum / samples < 2,
        `${label}整体像素偏差过大`
      );
    };

    const checkSeason = (actual, season, now, label, bounds) => {
      checkRegion(
        actual,
        drawReference(season, now, false),
        label,
        bounds,
        12
      );
    };

    const checkCloud = (actual, season, now, label) => {
      const [x0, y0, x1, y1] = [48, 71, 260, 283];
      const expected = drawReference(season, now, true);
      checkRegion(actual, expected, `${label}云合成`, [x0, y0, x1, y1], 18);

      const background = drawReference(season, now, false);
      let difference = 0;
      let samples = 0;
      for (let y = y0; y < y1; y += 4) {
        for (let x = x0; x < x1; x += 4) {
          const i = (y * width + x) * 4;
          difference +=
            Math.abs(actual[i] - background[i]) +
            Math.abs(actual[i + 1] - background[i + 1]) +
            Math.abs(actual[i + 2] - background[i + 2]);
          samples++;
        }
      }
      assert(difference > samples * 2, `${label}没有检测到云`);
    };

    const waitForReady = async (round, now, season) => {
      const expectedBackground = drawReference(season, now, false);
      const expectedCloud = drawReference(season, now, true);
      for (let attempt = 0; attempt < 120; attempt++) {
        ctx.clearRect(0, 0, width, height);
        QuizLake.draw(ctx, round, now);
        const actual = actualPixels();
        let backgroundVisible = 0;
        let cloudVisible = 0;

        for (let y = 300; y < height && backgroundVisible < 20; y += 35) {
          for (let x = 280; x < width && backgroundVisible < 20; x += 35) {
            const i = (y * width + x) * 4;
            const j = (y * width + x) * 4;
            if (
              Math.abs(actual[i] - expectedBackground[j]) < 8 &&
              Math.abs(actual[i + 1] - expectedBackground[j + 1]) < 8 &&
              Math.abs(actual[i + 2] - expectedBackground[j + 2]) < 8
            ) {
              backgroundVisible++;
            }
          }
        }

        for (let y = 80; y < 275 && cloudVisible < 12; y += 19) {
          for (let x = 60; x < 250 && cloudVisible < 12; x += 19) {
            const i = (y * width + x) * 4;
            const delta =
              Math.abs(actual[i] - expectedCloud[i]) +
              Math.abs(actual[i + 1] - expectedCloud[i + 1]) +
              Math.abs(actual[i + 2] - expectedCloud[i + 2]);
            if (delta <= 24 && Math.abs(expectedCloud[i] - expectedBackground[i]) + Math.abs(expectedCloud[i + 2] - expectedBackground[i + 2]) > 18) cloudVisible++;
          }
        }

        if (backgroundVisible >= 20 && cloudVisible >= 12) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw new Error(`题号${round + 1} 时刻${now}：底图或云加载超时`);
    };

    const runGame = async sequence => {
      QuizLake.reset();
      QuizLake.prepare(sequence.length);

      const firstSeason = sequence[0];
      await waitForReady(0, 0, firstSeason);
      let actual = actualPixels();
      checkSeason(actual, firstSeason, 0, '题号1 时刻0 开场底图', [280, 45, width, height]);
      checkCloud(actual, firstSeason, 0, '题号1 时刻0 开场');

      for (let index = 1; index < sequence.length; index++) {
        const oldSeason = sequence[index - 1];
        const newSeason = sequence[index];
        if (oldSeason === newSeason) continue;

        const round = index;
        QuizLake.intro(round, 1000);
        await waitForReady(round, 4000, newSeason);

        for (const now of [1000, 1880, 2525, 4000]) {
          ctx.clearRect(0, 0, width, height);
          QuizLake.draw(ctx, round, now);
          actual = actualPixels();
          const label = `题号${round + 1} 时刻${now}`;

          if (now === 1000) {
            checkSeason(actual, oldSeason, now, `${label}全景`, [280, 45, width, height]);
            checkCloud(actual, oldSeason, now, label);
          } else if (now === 1880) {
            const cloudReference = drawReference(oldSeason, now, false);
            let difference = 0;
            for (let y = 71; y < 283; y += 5) {
              for (let x = 48; x < 260; x += 5) {
                const i = (y * width + x) * 4;
                difference +=
                  Math.abs(actual[i] - cloudReference[i]) +
                  Math.abs(actual[i + 1] - cloudReference[i + 1]) +
                  Math.abs(actual[i + 2] - cloudReference[i + 2]);
              }
            }
            assert(difference > 500, `${label}云区域应与单纯底图不同`);
          } else if (now === 2525) {
            checkSeason(actual, newSeason, now, label + ' 左侧新景', [0, 291, 190, height]);
            checkSeason(actual, oldSeason, now, label + ' 右侧旧景', [1090, 291, width, height]);
          } else {
            checkSeason(actual, newSeason, now, `${label}全景`, [280, 45, width, height]);
            checkCloud(actual, newSeason, now, label);
          }
        }
      }
    };

    try {
      await runGame(Array.from({ length: 48 }, (_, index) => [1, 2, 3, 0][Math.floor(index / 12)]));
      await runGame(Array.from({ length: 24 }, (_, index) => [0, 1][Math.floor(index / 12)]));
      await runGame(Array.from({ length: 12 }, () => 0));
      return { ok: true };
    } finally {
      QuizLake.reset();
    }
  });

  if (!result || result.ok !== true) {
    throw new Error('QuizLake canvas 测试未通过');
  }
};
