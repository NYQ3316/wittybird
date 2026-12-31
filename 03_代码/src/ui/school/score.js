function aggregate(records, exam = true) {
  const subjects = ["数学", "语文", "英语", "科学", "道德与法治", "计算机与 AI", "课外知识"];
  const counts = new Map();

  for (const record of records) {
    if (!record || !subjects.includes(record.subject)) continue;

    if (!counts.has(record.subject)) {
      counts.set(record.subject, { correct: 0, total: 0 });
    }

    if (!["correct","wrong","timeout"].includes(record.result)) continue;
    const count = counts.get(record.subject);
    count.total += 1;
    if (record.result === "correct") count.correct += 1;
  }

  return subjects
    .filter(subject => counts.has(subject))
    .map(subject => {
      const { correct, total } = counts.get(subject);
      const wrong = total - correct;
      const rating = !total ? "不评级" : wrong>=3 ? "C" : wrong===2 ? "B" : wrong===1 || (exam && total<3) ? "A" : "A+";
      return { subject, correct, total, rating };
    });
}

function playReport(done) {
  const sheet = document.querySelector("#sheet");
  const actions = document.querySelector("#actions");
  const animations = [];
  let finished = false;
  let timer;

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    if (actions) actions.hidden = false;
    if (typeof done === "function") done();
  }

  function animate(element, keyframes, duration, delay, easing) {
    if (!element) return null;
    const animation = element.animate(keyframes, {
      duration,
      delay,
      easing: easing || "ease",
      fill: "backwards"
    });
    animations.push(animation);
    return animation;
  }

  function skip() {
    if (finished) return;
    for (const animation of animations) animation.cancel();
    finish();
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finish();
    return skip;
  }

  animate(sheet, [
    { transform: "translateY(-1100px) rotate(-8deg)" },
    { transform: "translateY(0) rotate(0deg)" }
  ], 480, 0, "cubic-bezier(.2,.8,.2,1)");

  animate(document.querySelector("#title"), [
    { opacity: 0 },
    { opacity: 1 }
  ], 300, 200);

  const rows = Array.from(document.querySelectorAll("#sheet .row"));
  rows.forEach((row, index) => {
    const rowDelay = 700 + index * 35;
    animate(row, [
      { opacity: 0 },
      { opacity: 1 }
    ], 220, rowDelay);

    const scoreStart = 1050 + index * 270;
    animate(row.querySelector(".score"), [
      { opacity: 0, transform: "translateY(8px)" },
      { opacity: 1, transform: "translateY(0)" }
    ], 270, scoreStart);

    animate(row.querySelector(".grade"), [
      { clipPath: "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0 0 0)" }
    ], 260, scoreStart + 120, "ease-out");
  });

  const lastScoreStart = rows.length ? 1050 + (rows.length - 1) * 270 : 1050;
  const statusDelay=lastScoreStart+640;
  const pass=document.querySelector('#paper').classList.contains('pass')
  if(pass)celebrate(animate,statusDelay+145)
  animate(document.querySelector("#status"), [
    { opacity: 0, transform: "scale(1.04) rotate(-6deg)" },
    { opacity: 1, transform: "scale(1) rotate(-6deg)" }
  ], 115, statusDelay, "ease-out");

  const actionsDelay = statusDelay + (pass?980:650);
  timer=setTimeout(()=>{
    finish();
    animate(actions, [
      { opacity: 0, transform: "translateY(20px)" },
      { opacity: 1, transform: "translateY(0)" }
    ], 300, 0);
  }, actionsDelay);
  return skip;
}
function celebrate(animate, delay = 0) {
  const sheet = document.querySelector("#sheet");
  const layer = sheet?.querySelector("#celebration");
  if (!sheet || !layer) return;

  layer.replaceChildren();
  Object.assign(layer.style, {
    position: "absolute",
    inset: "0",
    width: "1920px",
    height: "1080px",
    overflow: "hidden",
    pointerEvents: "none"
  });

  const center = { x: 1340, y: 150 };
  const colors = ["#f6c744", "#e6a923", "#c93632", "#f3d36a"];
  const particles = [
    { x: 0, y: 0, dx: -235, dy: -155, size: 13, color: colors[0], star: true },
    { x: 0, y: 0, dx: -175, dy: -230, size: 11, color: colors[1], star: true },
    { x: 0, y: 0, dx: -100, dy: -190, size: 10, color: colors[0], star: true },
    { x: 0, y: 0, dx: 75, dy: -220, size: 12, color: colors[1], star: true },
    { x: 0, y: 0, dx: 155, dy: -175, size: 13, color: colors[0], star: true },
    { x: 0, y: 0, dx: 230, dy: -115, size: 10, color: colors[1], star: true },
    { x: -30, y: -15, dx: -205, dy: -45, size: 8, color: colors[2], rot: 85 },
    { x: 22, y: -25, dx: 195, dy: -25, size: 7, color: colors[3], rot: -65 },
    { x: -360, y: 150, dx: 65, dy: -95, size: 7, color: colors[2], rot: 45 },
    { x: -300, y: 340, dx: 95, dy: -135, size: 6, color: colors[0], rot: -30 },
    { x: -175, y: 555, dx: 75, dy: -105, size: 7, color: colors[3], rot: 70 },
    { x: 365, y: 120, dx: -65, dy: -90, size: 6, color: colors[2], rot: -55 },
    { x: 315, y: 325, dx: -90, dy: -125, size: 7, color: colors[0], rot: 35 },
    { x: 185, y: 540, dx: -75, dy: -100, size: 6, color: colors[3], rot: -75 }
  ];

  for (const p of particles) {
    const el = document.createElement("span");
    el.setAttribute("aria-hidden", "true");
    Object.assign(el.style, {
      position: "absolute",
      left: `${center.x + p.x}px`,
      top: `${center.y + p.y}px`,
      width: `${p.size*1.8}px`,
      height: `${p.size*1.8}px`,
      background: p.color,
      opacity: "0",
      pointerEvents: "none",
      clipPath: p.star
        ? "polygon(50% 0%, 62% 36%, 100% 50%, 62% 64%, 50% 100%, 38% 64%, 0% 50%, 38% 36%)"
        : "polygon(12% 0%, 100% 8%, 82% 100%, 0% 72%)",
      transform: `translate(-50%, -50%) rotate(${p.rot || 0}deg)`
    });
    layer.appendChild(el);

    animate(
      el,
      [
        { opacity: 0, transform: `translate(-50%, -50%) rotate(${p.rot || 0}deg)` },
        {
          opacity: 1,
          transform: `translate(calc(-50% + ${p.dx * 0.58}px), calc(-50% + ${p.dy * 0.58}px)) rotate(${(p.rot || 0) + 100}deg)`,
          offset: 0.28
        },
        {
          opacity: 0,
          transform: `translate(calc(-50% + ${p.dx}px), calc(-50% + ${p.dy}px)) rotate(${(p.rot || 0) + 220}deg)`
        }
      ],
      1000,
      delay + (p.star ? 0 : 70),
      "cubic-bezier(0.25, 0.5, 0.5, 1)",
      { fill: "backwards" }
    );
  }
}
