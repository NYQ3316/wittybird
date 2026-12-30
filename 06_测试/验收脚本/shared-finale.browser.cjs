module.exports = async page => {


  return await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;

    const results = {
      roles: {
        naonao: { action: 'victory', frames: new Set() },
        pipi: { action: 'applause', frames: new Set() },
        congcong: { action: 'victory', frames: new Set() },
        lele: { action: 'applause', frames: new Set() }
      },
      nonTransparentPixels: 0
    };

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Unable to create 2D canvas context');

    const originalDrawImage = context.drawImage.bind(context);
    context.drawImage = function (...args) {
      const source = args[0];
      const src = source && typeof source.src === 'string' ? source.src : '';
      for (const [role, expected] of Object.entries(results.roles)) {
        const match = src.match(
          new RegExp(`/${role}-sequences/${expected.action}/frame_(\\d+)\\.png(?:$|[?#])`, 'i')
        );
        if (match) expected.frames.add(match[1]);
      }
      return originalDrawImage(...args);
    };

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('AwardFinale timed out after 30 seconds')), 30000);
      const done = (...args) => {
        clearTimeout(timer);
        resolve(args);
      };
      const onError = error => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      };

      try {
        if (!AwardFinale || typeof AwardFinale.start !== 'function') {
          throw new Error('AwardFinale.start is unavailable');
        }
        AwardFinale.start(
          canvas,
          {
            winners: [{ id: 1, score: 100 }, { id: 3, score: 100 }],
            clappers: [{ id: 2, score: 10 }, { id: 4, score: 10 }]
          },
          null,
          null,
          done,
          onError
        );
      } catch (error) {
        clearTimeout(timer);
        reject(error);
      }
    });

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] !== 0) results.nonTransparentPixels++;
    }

    const summary = {};
    for (const [role, entry] of Object.entries(results.roles)) {
      summary[role] = {
        action: entry.action,
        distinctFrames: entry.frames.size,
        frames: [...entry.frames].sort((a, b) => Number(a) - Number(b))
      };
      if (entry.frames.size < 5) {
        throw new Error(`${role} ${entry.action} drew only ${entry.frames.size} distinct frames`);
      }
    }

    if (results.nonTransparentPixels === 0) {
      throw new Error('Final canvas contains no non-transparent pixels');
    }

    return {
      roles: summary,
      nonTransparentPixels: results.nonTransparentPixels
    };
  });
};
