const chipSources = Array.from({ length: 6 }, (_, i) =>
    `../../assets/quiz29/chip${i}.png`
  );

  chipSources.forEach((src) => {
    const preload = new Image();
    preload.src = src;
  });

function gradeImpact(boxes, side, result) {
  const game = document.getElementById("game");
  if (!game || !boxes) return;

  const boxList = Array.from(boxes);
  const selected = side === 0 || side === 1 ? boxList[side] : null;
  boxList.forEach((box) => {
    if (!box) return;
    box.classList.remove("selected");

    if (result === "correct" && box === selected) {
      const centerX = box.offsetLeft + box.offsetWidth / 2;
      const centerY = 518;
      const pieces = [
        { x: -72, y: -62, w: 104, r: -32 },
        { x: 72, y: -62, w: 104, r: 32 },
        { x: -72, y: 42, w: 104, r: 26 },
        { x: 72, y: 42, w: 104, r: -26 },
        { x: -35, y: -94, w: 40, r: -48 },
        { x: 35, y: -94, w: 32, r: 48 }
      ];

      box.hidden = true;

      pieces.forEach((piece, index) => {
        const chip = document.createElement("img");
        chip.className = "grade-chip";
        chip.src = chipSources[index];
        chip.alt = "";
        chip.draggable = false;
        chip.style.position = "absolute";
        chip.style.width = `${piece.w}px`;
        chip.style.height = "auto";
        chip.style.left = `${centerX - piece.w / 2}px`;
        chip.style.top = `${centerY}px`;
        chip.style.pointerEvents = "none";
        game.appendChild(chip);

        const startY = piece.y < 0 ? -42 : 32;
        const distance = Math.min(200, Math.abs(piece.x) + 75);
        const endX = Math.max(-200, Math.min(200, piece.x < 0 ? -distance : distance));
        const endY = piece.y < 0 ? 85 : 172;

        const animation = chip.animate(
          [
            { transform: `translate(${piece.x * .8}px, calc(-50% + ${startY}px))`, opacity: 1 },
            {
              transform: `translate(${endX * 0.75}px, ${piece.y - 48}px) rotate(${piece.r * 0.6}deg)`,
              opacity: 1,
              offset: 0.34
            },
            {
              transform: `translate(${endX}px, ${endY}px) rotate(${piece.r * 2}deg)`,
              opacity: 0
            }
          ],
          { duration: 700, easing: "linear" }
        );
        animation.onfinish = () => chip.remove();
      });
      return;
    }

    if (result === "wrong" && box === selected) {
      const animation = box.animate(
        [
          { filter: "grayscale(0)", transform: "rotate(0deg) translateY(0)", opacity: 1 },
          { filter: "grayscale(1)", transform: "translateY(136px) rotate(-16deg)", opacity: 0 }
        ],
        { duration: 500, easing: "ease-in" }
      );
      animation.onfinish = () => {
        box.hidden = true;

      };
      return;
    }

    const animation = box.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 160, easing: "linear" }
    );
    animation.onfinish = () => {
      box.hidden = true;

    };
  });
}
