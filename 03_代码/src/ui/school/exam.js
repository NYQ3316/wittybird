function examLoop(bank, emit, ms) {
  if (!Array.isArray(bank)) throw new TypeError("bank must be an array");
  if (typeof emit !== "function") throw new TypeError("emit must be a function");
  if (!Number.isFinite(ms) || ms < 0) throw new RangeError("ms must be a non-negative number");

  let phase = "idle";
  let index = 0;
  let side = null;
  let deadline = null;
  let lives = 3;
  let correct = 0;
  let marks = [];
  let jumpAt = null;
  let feedbackAt = null;

  function snapshot() {
    return {
      phase,
      q: bank[index],
      index,
      side,
      deadline,
      lives,
      correct,
      marks: marks.map(mark => ({ ...mark }))
    };
  }

  function send(event) {
    emit(event, snapshot());
  }

  function finish(now) {
    phase = "end";
    deadline = null;
    jumpAt = null;
    feedbackAt = null;
    send("end");
  }

  function beginQuestion(now) {
    if (lives <= 0 || index >= SchoolRules.examSize || index >= bank.length) {
      finish(now);
      return;
    }


    deadline = null;
    jumpAt = null;
    feedbackAt = null;
    phase = "opening";
    send("question");
  }

  function resolve(result, now) {
    marks.push({ result });
    if (result === "correct") {
      correct += 1;
    } else {
      lives -= 1;
    }

    phase = "feedback";
    deadline = null;
    jumpAt = null;
    feedbackAt = now + 1250;
    send("feedback");
  }

  function start(now) {
    if (phase !== "idle") return snapshot();
    beginQuestion(now);
    return snapshot();
  }

  function open(now) {
    if (phase !== "opening") return snapshot();
    phase = "answer";
    deadline = now + ms;
    send("ready");
    return snapshot();
  }

  function move(nextSide, now) {
    if (phase !== "answer") return snapshot();
    if(now>=deadline)return tick(now);if(nextSide!==0&&nextSide!==1)return snapshot();side = nextSide;
    send("move");
    return snapshot();
  }

  function jump(now) {
    if (phase !== "answer" || side === null) return snapshot();
    if(now>=deadline)return tick(now);phase = "jump";
    jumpAt = now + 330;
    send("jump");
    return snapshot();
  }

  function tick(now) {
    if (phase === "jump" && now >= jumpAt) {
      resolve(side === bank[index]?.right ? "correct" : "wrong", jumpAt);
    } else if (phase === "answer" && deadline !== null && now >= deadline) {
      resolve("timeout", deadline);
    } else if (phase === "feedback" && now >= feedbackAt) {
      if (lives <= 0 || index + 1 >= SchoolRules.examSize || index + 1 >= bank.length) {
        finish(now);
      } else {
        index += 1;
        beginQuestion(now);
      }
    }
    return snapshot();
  }

  return { start, open, move, jump, tick };
}

function drawAlarm(ctx, ratio) {
  const size = 160;
  const cx = 80;
  const cy = 80;
  const r = 70;
  const value = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;

  ctx.clearRect(0, 0, size, size);

  // Soft shadow beneath the wooden case.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 2, r + 1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(39, 29, 20, 0.18)";
  ctx.fill();

  // Wooden outer rim.
  const wood = ctx.createLinearGradient(20, 25, 140, 140);
  wood.addColorStop(0, "#b8753e");
  wood.addColorStop(0.45, "#8c512d");
  wood.addColorStop(1, "#603820");
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#57331f";
  ctx.stroke();

  // Highlight around the inner edge of the case.
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 222, 168, 0.65)";
  ctx.stroke();

  // Cream dial.
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, 0, Math.PI * 2);
  ctx.fillStyle = "#fff4d8";
  ctx.fill();

  // Remaining-time arc, just inside the minute marks.
  const arcColor = value <= 0.25 ? "#d84a43" : "#55a98b";
  ctx.beginPath();
  ctx.arc(cx, cy, 52, -Math.PI / 2 + (1-value)*Math.PI*2, Math.PI*1.5);
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = arcColor;
  ctx.stroke();

  // Minute marks and four larger hour marks.
  for (let i = 0; i < 60; i += 1) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 15 === 0;
    const inner = major ? 56 : 59;
    const outer = 63;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.lineWidth = major ? 2.5 : 1;
    ctx.strokeStyle = major ? "#243a57" : "#53647a";
    ctx.stroke();
  }

  // Red hand advances clockwise as elapsed time increases.
  const handAngle = -Math.PI / 2 + (1 - value) * Math.PI * 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(handAngle) * 43, cy + Math.sin(handAngle) * 43);
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#d6403b";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#d6403b";
  ctx.fill();

  ctx.restore();
}
