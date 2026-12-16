'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '../../03_代码/src/ui/team-competition.html'), 'utf8');
const script = source.match(/<script>\(\(\) => \{[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g, '');
const context = {};
vm.runInNewContext(script, context);
const rules = context.Page09Rules;
const bank = [{grade:3, stem:'题目', correct:['对1','对2','对3','对4'], wrong:['错1','错2','错3','错4']}];
test('正式题库各年级可生成纯文字四人题目', () => {
  const formal = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../04_配置/游戏配置/question-bank.json'), 'utf8')).questions;
  const eligible = formal.filter(q => Array.isArray(q.correct) && Array.isArray(q.wrong) && q.type !== 'image' && !q.stemImage && !q.pic && !q.optionImages && !q.imageOnly && [...q.correct, ...q.wrong].every(v => typeof v === 'string'));
  for (let grade=1; grade<=6; grade++) {
    for (const value of [.05,.2,.4,.6,.8,.95]) {
      const round = rules.prepare(rules.create(eligible, grade, () => value));
      assert.ok(round, `年级 ${grade} 随机值 ${value} 未生成题目`);
      assert.equal(new Set(round.options.map(o => o.text)).size, 4);
    }
  }
});
test('禁止全错的题目不生成全错选项', () => {
  const only = [{...bank[0], legacy:{noAllWrong:true}}];
  for (const value of [0,.01,.2,.5,.99]) {
    const round=rules.prepare(rules.create(only,3,()=>value));
    assert.ok(round.options.some(option => option.correct));
  }
});
test('组队页面安全策略允许同源音频', () => {
  assert.match(source, /Content-Security-Policy[^>]*media-src 'self'/);
});
test('组队语音按题号选择并在退出时停止', () => {
  const snippet=source.match(/let timerAudio=null[\s\S]*?function stopTimerAudio\(\)\{[^\n]+/)[0];
  const audios=[];
  class FakeAudio { constructor(src){this.src=src;this.paused=true;this.handlers={};audios.push(this);} addEventListener(name,fn){(this.handlers[name]??=[]).push(fn);} play(){this.paused=false;return Promise.resolve();} pause(){this.paused=true;} removeAttribute(){this.src='';} load(){} }
  const parent={QUESTION_VOICE_IDS:new Set(['101001001'])};
  const ctx={window:{parent},Audio:FakeAudio,paused:false,hostAudio:null};vm.runInNewContext(snippet+'\nthis.playVoice=playQuestionAudio;this.stopVoice=stopQuestionAudio;this.startTimer=startTimerAudio;this.stopTimer=stopTimerAudio;',ctx);
  ctx.playVoice(101001001);assert.match(audios[0].src,/Q101001001\.ogg$/);audios[0].handlers.error.forEach(fn=>fn());assert.match(audios[0].src,/fallback-answer\.ogg$/);
  ctx.playVoice(101001002);assert.equal(audios[0].paused,true);assert.match(audios[1].src,/fallback-answer\.ogg$/);
  ctx.startTimer();assert.equal(audios[2].loop,true);ctx.stopTimer();ctx.stopVoice();assert.ok(audios.every(a=>a.paused));
});
test('四人对局初始化及重复输入限制', () => {
  const game = rules.create(bank, 3, () => .2), round = rules.prepare(game);
  assert.ok(round); assert.equal(round.options.length, 4);
  assert.equal(rules.press(game, 0, 100), true);
  assert.equal(rules.press(game, 0, 200), false);
  assert.ok(rules.settle(game)); assert.equal(rules.settle(game), null);
});
test('第25题未撞正确箱扣命', () => {
  const game = rules.create(bank, 3, () => .2); game.n = 24;
  const round = rules.prepare(game); round.options[0].correct = true;
  const result = rules.settle(game); assert.equal(result.damage[0].drop, 1); assert.equal(game.hp[0], 2);
});
test('救援在下一题生效', () => {
  const game = rules.create(bank, 3, () => .2); game.hp[0] = 0;
  const round = rules.prepare(game); round.options[1].correct = true;
  game.teams[0].done = 1; rules.press(game, 1, 100); const result = rules.settle(game);
  assert.equal(result.nextRescues[0], 0); const next = rules.prepare(game);
  assert.equal(next.revived[0], 0); assert.equal(game.hp[0], 1);
});
test('双方同时满格时互相抵消', () => {
  const game = rules.create(bank, 3, () => .2), round = rules.prepare(game);
  game.teams[0].energy = game.teams[1].energy = 4;
  round.options[0].correct = true; round.options[2].correct = true;
  rules.press(game, 0, 100); rules.press(game, 2, 100);
  const result = rules.settle(game);
  assert.equal(result.clash, true); assert.equal(result.target, null);
});
