const SchoolRules = (() => {
  "use strict";

  function validateGrade(grade) {
    if (!Number.isInteger(grade) || grade < 1 || grade > 16) {
      throw new RangeError("grade must be an integer from 1 to 16");
    }
  }

  function school(grade) {
    validateGrade(grade);
    if (grade <= 6) return "小学";
    if (grade <= 9) return "初中";
    if (grade <= 12) return "高中";
    return "大学";
  }

  function limit(grade) {
    validateGrade(grade);
    return grade + 9;
  }

  function after(grade) {
    validateGrade(grade);
    return [6, 9, 12, 16].includes(grade) ? "exam" : "map";
  }

  function shuffle(items, rng) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const value = rng();
      if (!Number.isFinite(value) || value < 0 || value >= 1) {
        throw new RangeError("rng must return a number in [0, 1)");
      }
      const j = Math.floor(value * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function deck(bank, grade, rng = Math.random) {
    validateGrade(grade);
    if (!Array.isArray(bank)) throw new TypeError("bank must be an array");
    if (typeof rng !== "function") throw new TypeError("rng must be a function");

    const seenStems = new Set();
    const groups = new Map();

    for (const item of bank) {
      if (!item || item.grade !== Math.min(grade,6) || typeof item.stem !== "string") continue;
      if (seenStems.has(item.stem)) continue;


      if (!Array.isArray(item.correct) || item.correct.length === 0 ||
          !Array.isArray(item.wrong) || item.wrong.length === 0) continue;

      const correctSet = new Set(item.correct);
      const wrong = item.wrong.filter(option => !correctSet.has(option));
      if (wrong.length === 0) continue;

      seenStems.add(item.stem);
      const label = item.subjectLabel === "计算机与AI"
        ? "计算机与 AI"
        : item.subjectLabel;
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push({ item, wrong });
    }

    const queues = shuffle(Array.from(groups),rng).map( ([subject, entries]) => ({
      subject,
      entries: shuffle(entries, rng),
      index: 0
    }));

    const selected = [];
    let remaining = true;
    while (remaining) {
      remaining = false;
      for (const queue of queues) {
        if (queue.index >= queue.entries.length) continue;
        remaining = true;
        selected.push({ subject: queue.subject, ...queue.entries[queue.index++] });

      }
    }

    if (selected.length < SchoolRules.examSize) {
      throw new RangeError("not enough unique valid questions for graduation exam");
    }

    return selected.map(({ subject, item, wrong }) => {
      const correct = item.correct[0];
      const incorrect = wrong[Math.floor(rng() * wrong.length)];
      const correctFirst = rng() < 0.5;
      const options = correctFirst
        ? [correct, incorrect]
        : [incorrect, correct];
      const right = correctFirst ? 0 : 1;
      const correctImages = item.optionImages && Array.isArray(item.optionImages.correct)
        ? item.optionImages.correct
        : [];
      const wrongImages = item.optionImages && Array.isArray(item.optionImages.wrong)
        ? item.optionImages.wrong
        : [];
      const icons = correctFirst
        ? [correctImages[0] ?? null, wrongImages[item.wrong.indexOf(incorrect)] ?? null]
        : [wrongImages[item.wrong.indexOf(incorrect)] ?? null, correctImages[0] ?? null];

      return { ...item, subject, options, right, icons };
    });
  }

  return { school, limit, after, deck, examSize:20 };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = SchoolRules;
}
