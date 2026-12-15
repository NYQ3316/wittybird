/* 本机错题试玩存储；玩家编号是本机座位，不代表平台身份。 */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ReviewStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const KEY = 'wittybird.review.v1';
  function create(storage) {
    function read() {
      const raw = storage.getItem(KEY);
      if (!raw) return [];
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error('错题记录格式无效');
      return value;
    }
    function write(records) { storage.setItem(KEY, JSON.stringify(records)); }
    function collect(event) {
      if (!event || !['wrong', 'timeout', 'unanswered'].includes(event.outcome)) return;
      if (event.player == null || event.question == null) throw new Error('缺少玩家或题目编号');
      const records = read();
      const row = {player:String(event.player), question:String(event.question), source:event.source,
        options:Array.isArray(event.options) ? [...event.options] : [], at:event.at ?? Date.now()};
      const index = records.findIndex(r => r.player === row.player && r.question === row.question);
      if (index < 0) records.push(row);
      else if (row.at >= records[index].at) records[index] = row;
      write(records);
    }
    function clear(player, question) {
      const records = read();
      const next = records.filter(r => !(r.player === String(player) && r.question === String(question)));
      if (next.length !== records.length) write(next);
    }
    function roster() {
      const players = new Map();
      for (const r of read()) {
        const p = players.get(r.player) || {id:r.player, count:0, recent:0};
        p.count++; p.recent = Math.max(p.recent, r.at); players.set(r.player, p);
      }
      return [...players.values()].sort((a,b) => b.count - a.count || b.recent - a.recent || a.id.localeCompare(b.id));
    }
    // 题库可能暂时不完整；仅过滤当前可见记录，不删除本机原始数据。
    function reconcile(bank) {
      return read().filter(r => bank.has(String(r.question)));
    }
    return {read, collect, clear, roster, reconcile};
  }
  function generate(record, question, random = Math.random) {
    if (!question || question.active === false || !Array.isArray(question.correct) || !Array.isArray(question.wrong)) return null;
    const correct = [...new Set(question.correct.filter(x => typeof x === 'string'))];
    const wrong = [...new Set(question.wrong.filter(x => typeof x === 'string' && !correct.includes(x)))];
    if (!correct.length || !wrong.length) return null;
    const recorded = (record.options || []).filter(x => correct.includes(x) || wrong.includes(x));
    const pick = xs => xs[Math.floor(random() * xs.length)];
    let chosen = record.source === 'school' && recorded.length === 2 &&
      recorded.some(x => correct.includes(x)) && recorded.some(x => wrong.includes(x))
      ? recorded.slice() : [];
    if (!chosen.length) {
      const anchor = recorded.length ? pick(recorded) : pick(correct.concat(wrong));
      chosen = [anchor, pick(correct.includes(anchor) ? wrong : correct)];
    }
    if (random() < 0.5) chosen.reverse();
    const images = chosen.map(value => {
      const side = correct.includes(value) ? 'correct' : 'wrong';
      return question.type === 'image' ? value : question.optionImages?.[side]?.[question[side].indexOf(value)] || null;
    });
    return {id:String(record.question), text:question.stem, labels:chosen, images,
      imageOnly:question.type === 'image', stemImage:question.stemImage || question.pic?.assetId || null,
      stemImageCount:question.pic?.n || 1, correctIndex:chosen.findIndex(x => correct.includes(x))};
  }
  return {KEY, create, generate};
});
