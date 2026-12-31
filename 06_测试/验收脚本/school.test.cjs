'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const SchoolRules = require('../../03_代码/src/ui/school/school-rules.js');

test('school maps grade boundaries to the four school stages', () => {
  assert.equal(SchoolRules.school(1), '小学');
  assert.equal(SchoolRules.school(6), '小学');
  assert.equal(SchoolRules.school(7), '初中');
  assert.equal(SchoolRules.school(9), '初中');
  assert.equal(SchoolRules.school(10), '高中');
  assert.equal(SchoolRules.school(12), '高中');
  assert.equal(SchoolRules.school(13), '大学');
  assert.equal(SchoolRules.school(16), '大学');
});

test('limit and after follow the grade progression contract', () => {
  assert.equal(SchoolRules.limit(1), 10);
  assert.equal(SchoolRules.limit(7), 16);
  assert.equal(SchoolRules.limit(16), 25);
  assert.equal(SchoolRules.after(1), 'map');
  assert.equal(SchoolRules.after(6), 'exam');
});

test('deck falls back to grade 6 from grade 7 onward and alternates subjects', () => {
  const bank = [];
  for (const grade of [6, 7]) {
    for (const subjectLabel of ['语文', '数学']) {
      for (let i = 0; i < 12; i += 1) {
        bank.push({
          grade,
          subjectLabel,
          id: `${grade}-${subjectLabel}-${i}`,
          stem: `${grade}-${subjectLabel}-题目${i}`,
          correct: [`正确${i}`],
          wrong: [`错误${i}`],
        });
      }
    }
  }

  const deck = SchoolRules.deck(bank, 7, () => 0);

  assert.equal(deck.length, 24);
  assert.ok(deck.every((item) => item.grade === 6));
  for (let i = 1; i < deck.length; i += 1) {
    assert.notEqual(deck[i].subjectLabel, deck[i - 1].subjectLabel);
  }
});

test('deck formats subject, keeps answer and image positions aligned, and does not mutate input', () => {
  const bank = [];
  for (let i = 0; i < 24; i += 1) {
    bank.push({
      grade: 1,
      subjectLabel: '计算机与AI',
      id: `q${i}`,
      stem: `题目${i}`,
      correct: [`正确${i}`],
      wrong: [`错误${i}`],
      optionImages: {
        correct: [`正确图${i}`],
        wrong: [`错误图${i}`],
      },
    });
  }
  const before = structuredClone(bank);
  const deck = SchoolRules.deck(bank, 1, () => 0);

  assert.deepEqual(bank, before);
  assert.equal(deck.length, 24);
  assert.ok(deck.every((item) => item.subject === '计算机与 AI'));
  for (const item of deck) {
    assert.equal(item.options.length, 2);
    assert.ok(item.right === 0 || item.right === 1);
    assert.equal(item.options[item.right], `正确${item.id.slice(1)}`);
    assert.equal(item.icons[item.right], `正确图${item.id.slice(1)}`);
    assert.equal(item.icons[1 - item.right], `错误图${item.id.slice(1)}`);
  }
});

test('deck removes duplicate stems and rejects wrong options overlapping any correct option', () => {
  const bank = [];
  for (let i = 0; i < 24; i += 1) {
    bank.push({
      grade: 2,
      subjectLabel: '数学',
      id: `valid-${i}`,
      stem: `有效题目${i}`,
      correct: [`正确${i}`],
      wrong: [`错误${i}`],
    });
  }
  bank.push({
    grade: 2,
    subjectLabel: '数学',
    id: 'duplicate',
    stem: '有效题目0',
    correct: ['重复正确'],
    wrong: ['重复错误'],
  });
  bank.push({
    grade: 2,
    subjectLabel: '数学',
    id: 'overlap',
    stem: '冲突题目',
    correct: ['共享选项'],
    wrong: ['共享选项'],
  });

  const deck = SchoolRules.deck(bank, 2, () => 0);

  assert.equal(deck.length, 24);
  assert.equal(new Set(deck.map((item) => item.stem)).size, 24);
  assert.ok(deck.every((item) => item.options[item.right] !== item.options[1 - item.right]));
});

test('deck throws when fewer than 20 eligible questions are available', () => {
  const bank = Array.from({ length: 19 }, (_, i) => ({
    grade: 3,
    subjectLabel: '语文',
    id: `short-${i}`,
    stem: `题目${i}`,
    correct: [`正确${i}`],
    wrong: [`错误${i}`],
  }));

  assert.throws(() => SchoolRules.deck(bank, 3, () => 0));
});
