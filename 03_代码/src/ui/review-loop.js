"use strict";

function reviewLoop(questions, emit, ms = 7000, initialSide = null, feedbackMs = () => 1250) {
  const original = questions.map(q => ({
    ...q,
    options: Array.isArray(q.options) ? q.options.slice() : q.options
  }));

  let remaining = original.slice();
  let started = false;
  let current = null;
  let phase = "end";
  let index = 0;
  let side = initialSide;
  let deadline = null;
  let cleared = 0;
  let marks = [];
  let queue = [];
  let total = 0;

  function state() {
    return {
      left: remaining.length,
      phase,
      q: current,
      index,
      side,
      total,
      marks: marks.slice(),
      deadline,
      cleared
    };
  }

  function send(name) {
    emit(name, state());
  }

  function finishQuestion(result, now) {
    marks.push({ id: current.id, result });
    if (result === "correct") {
      remaining = remaining.filter(q => q.id !== current.id);
      cleared++;
    }
    phase = "feedback";
    deadline = now + (result === "timeout" ? 1250 : feedbackMs(result === "correct"));
    send("feedback");
  }

  function beginNext(now) {
    if (index >= total) {
      current = null;
      phase = "end";
      deadline = null;
      send("end");
      return;
    }

    current = queue[index];
    phase = "opening";
    deadline = null;
    send("question");
  }

  function settle(now) {
    if (phase === "answer" && deadline !== null && now >= deadline) {
      finishQuestion("timeout", deadline);
    } else if (phase === "jump" && now >= deadline) {
      finishQuestion(side === current.right ? "correct" : "wrong", deadline);
    }

    if (phase === "feedback" && now >= deadline) {
      const nextAt = deadline;
      index++;
      beginNext(nextAt);
    }
  }

  function shuffleInitial() {
    const shuffled = original.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    queue = shuffled.slice(0, 12);
    total = queue.length;
  }

  shuffleInitial();

  const api = {
    start(now) {
      if (started) return;
      started = true;
      beginNext(now);
    },

    open(now, reading = false) {
      if (phase !== "opening") return;
      phase = "answer";
      deadline = reading ? null : now + ms;
      send("ready");
    },

    voiceEnd(now) {
      if (phase !== "answer" || deadline !== null) return;
      deadline = now + ms;
      send("ready");
    },

    move(newSide, now) {
      settle(now);
      if (
        phase !== "answer" ||
        (newSide !== 0 && newSide !== 1) ||
        side === newSide
      ) return;

      side = newSide;
      send("move");
    },

    jump(now) {
      settle(now);
      if (phase !== "answer") return;
      if (side === null) {
        send("hint");
        return;
      }

      phase = "jump";
      deadline = now + 330;
      send("jump");
    },

    tick(now) {
      settle(now);
    },

    state
  };

  return api;
}

function reviewQuestions(records, player, bank, generate) {
  const latest = new Map();

  for (const record of records || []) {
    if (record && record.player === player) {
      const key = String(record.question);
      if (!latest.has(key) || record.at >= latest.get(key).at) latest.set(key, record);
    }
  }

  const result = [];
  for (const record of latest.values()) {
    const question = bank.get(String(record.question));
    const generated = generate(record, question);
    if (!generated || typeof generated !== "object") continue;

    result.push({
      ...generated,
      stem: generated.text,
      options: generated.labels,
      right: generated.correctIndex
    });
  }

  return result;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { reviewLoop, reviewQuestions };
}