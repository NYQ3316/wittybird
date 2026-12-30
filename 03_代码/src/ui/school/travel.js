(() => {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const duration = (ms) => (reducedMotion.matches ? 0 : ms);

  const addOverlayStyles = () => {
    if (document.getElementById("travel-transition-styles")) return;

    const style = document.createElement("style");
    style.id = "travel-transition-styles";
    style.textContent = `
      html::after {
        content: "";
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        background: #fff4d9;
        opacity: 0;
        pointer-events: none;
        transition: opacity 180ms ease;
      }
      html[data-entering="clear"]::after{transition-duration:var(--travel-enter-duration)}
      html[data-leaving="yes"]::after,
      html[data-entering="yes"]::after {
        opacity: 1;
      }
      html[data-leaving="yes"]::after {
        pointer-events: auto;
      }
      @media (prefers-reduced-motion: reduce) {
        html::after { transition-duration: 0ms; }
      }
    `;
    (document.head || root).appendChild(style);
  };

  addOverlayStyles();

  window.travelTo = (url, replace = false) => {
    if (root.dataset.leaving === "yes") return;

    let destination;
    try {
      destination = new URL(url, window.location.href);
    } catch {
      return;
    }

    destination.searchParams.set("via", "1");
    root.dataset.leaving = "yes";

    window.setTimeout(() => {
      if (replace) {
        window.location.replace(destination.href);
      } else {
        window.location.assign(destination.href);
      }
    }, duration(180));
  };

  const params = new URLSearchParams(window.location.search);
  if (params.get("via") === "1") {
    root.dataset.entering = "yes";

    const fadeOut = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          root.style.setProperty("--travel-enter-duration", `${duration(220)}ms`);
          root.dataset.entering="clear";
          window.setTimeout(() => {
            delete root.dataset.entering;
            root.style.removeProperty("--travel-enter-duration");
          }, duration(220));
        });
      });
    };

    if (document.readyState === "complete") {
      fadeOut();
    } else {
      window.addEventListener("load", fadeOut, { once: true });
    }
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      delete root.dataset.leaving;
      delete root.dataset.entering;
      root.style.removeProperty("--travel-enter-duration");
    }
  });
})();
