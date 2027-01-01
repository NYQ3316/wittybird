module.exports = async function verifyRunTime() {
  const fail = (message) => { throw new Error(`verifyRunTime: ${message}`); };
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  if (Game.state !== "DROP" || Game.dropStart == null) {
    fail("expected Game.state === 'DROP' and Game.dropStart != null");
  }

  const ids = window.QuizRunning?.ids?.();
  if (!Array.isArray(ids) || ids.length !== 4 || ids.some((id) => typeof id !== "string")) {
    fail("QuizRunning.ids() must return four strings");
  }

  const canvas = document.querySelector("#runWings");
  if (!(canvas instanceof HTMLCanvasElement)) fail("canvas #runWings was not found");

  const hasAlphaPixels = () => {
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) return false;

    let context;
    try {
      context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) fail("#runWings has no 2D context");
      const pixels = context.getImageData(0, 0, width, height).data;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] !== 0) return true;
      }
      return false;
    } catch (error) {
      if (error && error.message?.startsWith("verifyRunTime:")) throw error;
      fail(`could not inspect #runWings alpha pixels: ${error}`);
    }
  };

  const clock = Game.runClock;
  if (!clock || !Array.isArray(clock.running) || clock.running.length < 4) {
    fail("Game.runClock.running must be an array with four entries");
  }

  const valueAt = (value, index) =>
    Array.isArray(value) || ArrayBuffer.isView(value) ? value[index] : value;

  const allRunning = () => ids.every((_, i) => clock.running[i] === true);
  const allHaveBonusAndReducedRate = () =>
    ids.every((_, i) => Number(valueAt(clock.bonus, i)) > 0 &&
      Number(valueAt(clock.rate, i)) < 1);

  if (hasAlphaPixels()) fail("#runWings was not empty before the run");

  const sendInputs = () => {
    const timestamp = performance.now();
    for (const playerId of ids) {
      window.QuizRunning.input({
        playerId,
        timestamp,
        isRunning: true,
        trackingValid: true
      });
    }
  };

  const startedAt = performance.now();
  let sawActivePixels = false;
  let qualified = false;

  while (performance.now() - startedAt < 3000) {
    sendInputs();
    if (allRunning() && allHaveBonusAndReducedRate()) {
      qualified = true;
      if (hasAlphaPixels()) {
        sawActivePixels = true;
        break;
      }
    }
    await sleep(70);
  }

  if (!qualified) fail("four players did not reach bonus > 0 and rate < 1 within 3000ms");
  if (!sawActivePixels) fail("#runWings showed no alpha pixels while all players were running");

  const jumpTime = performance.now();
  Game.onJump(0, Game.gameNow());

  if (clock.running[0] !== false) fail("first player did not stop after Game.onJump");
  for (let i = 1; i < 4; i++) {
    if (clock.running[i] !== true) fail(`player ${i} was not active after the first player's jump`);
  }

  // Keep sending valid running inputs to verify the submitted player cannot rejoin.
  const checkUntil = performance.now() + 300;
  while (performance.now() < checkUntil) {
    sendInputs();
    if (clock.running[0] !== false) fail("submitted player rejoined after another running input");
    for (let i = 1; i < 4; i++) {
      if (clock.running[i] !== true) fail(`player ${i} stopped unexpectedly`);
    }
    await sleep(70);
  }

  const waitMs = Math.max(650, jumpTime + 1480 - performance.now());
  if (waitMs > 0) await sleep(waitMs);

  if (hasAlphaPixels()) fail("#runWings was not empty after the stop/award grace period");
};
