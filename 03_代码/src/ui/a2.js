(function (global) {
  "use strict";

  var scriptSrc = document.currentScript && document.currentScript.src;
  var imageCache = new Map();
  var RIGHT_DURATION = 200;
  var BOTH_DURATION = 160;
  var RELEASE_DURATION = 140;
  var BOTH_BOUNDARY = 391;
  var BOTH_LIFTED_BOUNDARY = 350;
  var BOTH_BOTTOM = 508;

  function loadImage(url) {
    if (!imageCache.has(url)) {
      var image = new Image();
      imageCache.set(url, image);
      image.src = url;
    }
    return imageCache.get(url);
  }

  function readyLayer(base, render) {
      var image = loadImage(new URL("ready-base.png", base).href);

      if (!image.complete || image.naturalWidth === 0) {
          image.addEventListener("load", render, { once: true });
      }

      return image;
  }

  function paintReadyBase(context, image, offsetY) {
      if (!image || !image.complete || image.naturalWidth === 0) {
          return;
      }

      context.save();
      context.globalCompositeOperation = "destination-over";
      context.drawImage(image, 0, offsetY, 560, 560);
      context.restore();
  }

  function smoothstep(value) {
    value = Math.max(0, Math.min(1, value));
    return value * value * (3 - 2 * value);
  }

  function rightLift(amount) {
    return 12 * amount + 46 * Math.sin(Math.PI * amount);
  }

  function mount(host, both) {
    if (!host || !host.ownerDocument) {
      throw new TypeError("host must be a DOM element");
    }

    var doc = host.ownerDocument;
    var canvas = doc.createElement("canvas");
    canvas.width = 560;
    canvas.height = 560;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";

    if (!host.firstChild) host.appendChild(canvas);

    var context = canvas.getContext("2d");
    var base = new URL("./a2/", scriptSrc || global.location.href);
    var mode = both ? "both" : "right";
    var images = {
      idle: loadImage(new URL(mode + ".png", base).href),
      active: loadImage(new URL(mode + "-on.png", base).href)
    };

    var backing = both ? null : readyLayer(base, render);
    var disposed = false;
    var raf = 0;
    var current = 0, face = 0, faceFrom = 0;
    var from = 0;
    var target = 0;
    var startTime = 0;
    var duration = 0;
    var progress = 0;
    var previousActive = false;
    var previousProgress = 0;

    function isAttached() {
      return !!canvas.parentNode &&
        (!doc.documentElement || doc.documentElement.contains(canvas));
    }

    function drawSprite(image, alpha, amount) {
      if (!image || !image.complete || !image.naturalWidth || alpha <= 0) return;

      context.save();
      context.globalAlpha = alpha;

      if (mode === "right") {
        var offsetY = -rightLift(amount);
        context.drawImage(image, 0, offsetY, 560, 560);
      } else {
        var destinationBoundary =
          BOTH_BOUNDARY - (BOTH_BOUNDARY - BOTH_LIFTED_BOUNDARY) * amount;
        var split = image === images.active ? BOTH_LIFTED_BOUNDARY : BOTH_BOUNDARY;
        context.drawImage(image,0,0,560,split,0,destinationBoundary-split,560,split);
        context.drawImage(image,0,split,560,BOTH_BOTTOM-split,0,destinationBoundary,560,BOTH_BOTTOM-destinationBoundary);
      }

      context.restore();
    }

    function render() {
      context.clearRect(0, 0, 560, 560);
      context.save();
      context.globalCompositeOperation = "lighter";
      drawSprite(images.idle, 1 - face, current);
      drawSprite(images.active, face, current);
      context.restore();

      if (progress > 0) {
        var bottom = mode === "both"
          ? BOTH_BOTTOM
          : 528 - rightLift(current);
        var height = (344 + (both ? 41 * current : 0)) * progress;
        context.save();
        context.globalCompositeOperation = "source-atop";
        context.fillStyle = "#10AD80";
        context.fillRect(0, bottom - height, 560, height);
        context.restore();
      }
      // Keep the face and round outline outside the progress tint.
      if (backing && ((face < 1 && images.idle.naturalWidth) || (face > 0 && images.active.naturalWidth))) {
        paintReadyBase(context, backing, -rightLift(current));
      }
    }

    function tick(now) {
      raf = 0;
      if (disposed || !isAttached()) {
        disposed = true;
        return;
      }

      var ratio = duration ? Math.min(1, Math.max(0, (now - startTime) / duration)) : 1;
      current = from + (target - from) * smoothstep(ratio);
      face = both ? faceFrom + (target-faceFrom)*smoothstep((now-startTime)/80) : current;
      render();

      if (ratio < 1) {
        raf = global.requestAnimationFrame(tick);
      } else {
        current = target;
      }
    }

    function update(active, nextProgress) {
      if (disposed) return;

      if (canvas.parentNode && !isAttached()) {
        disposed = true;
        if (raf) global.cancelAnimationFrame(raf);
        raf = 0;
        return;
      }

      active = !!active;
      nextProgress = Number(nextProgress);
      nextProgress = Number.isFinite(nextProgress)
        ? Math.max(0, Math.min(1, nextProgress))
        : 0;
      if (!active) nextProgress = 0;

      var changed = active !== previousActive || nextProgress !== previousProgress;
      if (!changed) return;

      previousProgress = nextProgress;
      progress = nextProgress;

      if (active !== previousActive) {
        from = current; faceFrom = face;
        target = active ? 1 : 0;
        duration = active
          ? (mode === "both" ? BOTH_DURATION : RIGHT_DURATION)
          : (mode === "right" ? RIGHT_DURATION : RELEASE_DURATION);
        render();
        startTime = global.performance.now();
        previousActive = active;

        if (raf) global.cancelAnimationFrame(raf);
        raf = global.requestAnimationFrame(tick);
      } else {
        render();
      }
    }

    Object.keys(images).forEach(function (key) {
      if (!images[key].complete) images[key].addEventListener("load", render, { once: true });
    });

    render();
    return update;
  }

  global.A2Gesture = global.A2Gesture || {};
  global.A2Gesture.mount = mount;
  global.A2Gesture.bindRetry = function(btn, raise) {
    let source = null;
    function start(id) {
      if (source !== null || btn.disabled || document.hidden) return;
      source = id;
      raise(true);
    }
    function stop() {
      if (source === null) return;
      source = null;
      raise(false);
    }
    btn.onpointerdown = e => {
      if (e.button === 0 && e.isPrimary) start(e.pointerId);
    };
    btn.onpointerup = btn.onpointerleave = btn.onpointercancel = e => {
      if (source === e.pointerId) stop();
    };
    btn.onblur = stop;
    global.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    global.addEventListener('keyup', e => {
      if (source === e.key) stop();
    });
    return e => {
      e.preventDefault();
      if (!e.repeat) start(e.key);
    };
  };
})(window);