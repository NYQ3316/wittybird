const SchoolPause = (() => {
  let isPaused = false;
  let pausedAt = 0;
  let pausedTotal = 0;
  let savedResult = null;
  let previousFocus = null;
  let frozenAnimations = [];

  const isDisabled = () =>
    !s || s.phase === "end" ||
    document.documentElement.dataset.leaving !== undefined;

  function now() {
    const current = performance.now();
    return current - pausedTotal - (isPaused ? current - pausedAt : 0);
  }

  function resume() {
    if (!isPaused) return;

    isPaused = false;
    Journey.pauseVoice(false);parent.GameAudio?.resume();result.hidden=true;
    pausedTotal += performance.now() - pausedAt;
    game.classList.remove("paused12");

    for (const animation of frozenAnimations) {
      try {
        animation.play();
      } catch {}
    }
    frozenAnimations = [];

    if (savedResult) {
      result.innerHTML = savedResult.html;
      result.className = savedResult.className;
      savedResult = null;
    }

    if (previousFocus?.isConnected) previousFocus.focus();
    previousFocus = null;
  }

  function pause() {
    if (isPaused || isDisabled()) return;

    isPaused = true;
    Journey.pauseVoice(true);parent.GameAudio?.pause();result.hidden=false;
    pausedAt = performance.now();
    previousFocus = document.activeElement;

    frozenAnimations = game
      .getAnimations({ subtree: true })
      .filter(animation => animation.playState === "running");

    for (const animation of frozenAnimations) animation.pause();

    savedResult = {
      html: result.innerHTML,
      className: result.className
    };

    game.classList.add("paused12");
    result.className = "p12";
    result.innerHTML =
      '<div class="p12-panel" role="dialog" aria-modal="true" aria-label="游戏暂停"><h2>游戏暂停</h2><button id="again">继续游戏</button><button class="long12" id="home">返回主界面</button></div>';

    result.querySelector("#again").addEventListener("click", resume);
    result.querySelector("#home").addEventListener("click", () => {
      resume();parent.schoolHome();
    });

    result.querySelector("#again").focus();
  }

  function toggle() {
    if (isDisabled()) {
      resume();
      return;
    }
    if (isPaused) resume();
    else pause();
  }

  document.addEventListener(
    "keydown",
    event => {
      if (event.key === "Escape" || event.key === "Pause") {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) toggle();
        return;
      }

      if (!isPaused) return;

      event.stopPropagation();
      const buttons = Array.from(result.querySelectorAll("button"));
      const index = buttons.indexOf(document.activeElement);

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        buttons[(Math.max(index, 0) + direction + buttons.length) % buttons.length].focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat && index !== -1) buttons[index].click();
      }
    },
    true
  );

  return {
    now,
    paused: () => isPaused,
    toggle
  };
})();
