'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const base=path.resolve(__dirname,'../../03_代码/src');
const code=fs.readFileSync(path.join(base,'ui/game-audio.js'),'utf8');
function setup(){
  const all=[];
  class Audio {constructor(src){this.src=src;this.paused=true;this.currentTime=0;this.handlers={};all.push(this);} addEventListener(n,f){this.handlers[n]=f;} play(){this.paused=false;this.playCount=(this.playCount||0)+1;return Promise.resolve();} pause(){this.paused=true;}}
  let now=0, id=0;const timers=new Map();
  const context={window:{},Audio,Date:{now:()=>now},setInterval:fn=>{timers.set(++id,fn);return id;},clearInterval:key=>timers.delete(key)};vm.runInNewContext(code,context);return {audio:context.window.GameAudio,all,advance(ms){now+=ms;for(const fn of [...timers.values()])fn();}};
}
test('大厅连续、入场结束切铺底、结算循环',()=>{const {audio,all,advance}=setup();audio.track('lobby');audio.track('lobby');assert.equal(all.length,1);assert.equal(all[0].loop,true);audio.track('entry');assert.equal(all[0].paused,false);advance(350);assert.equal(all[0].paused,true);all[1].handlers.ended();assert.match(all[2].src,/B03/);assert.equal(all[2].loop,true);audio.track('result');assert.equal(all[3].loop,true);audio.track('result');assert.equal(all.length,4);audio.track('lobby');advance(350);assert.equal(all[3].paused,true);});
test('暂停恢复和退出不复活旧音效',()=>{const {audio,all}=setup();audio.track('quiz');audio.effect('correct');audio.pause();assert.ok(all.every(a=>a.paused));audio.resume();assert.ok(all.every(a=>!a.paused));audio.pause();audio.leave();audio.track('lobby');assert.equal(all[1].paused,true);assert.match(all[2].src,/B01/);assert.equal(all[2].paused,false);});
test('暂停时不排队非界面音效，界面音效恢复时不重播',()=>{const {audio,all}=setup();audio.pause();audio.effect('correct');assert.equal(all.length,0);audio.effect('back',true);assert.equal(all.length,1);audio.resume();assert.equal(all[0].playCount,1);});
test('入场音频加载失败时转入铺底，旧事件不会覆盖新音乐',()=>{const {audio,all}=setup();audio.track('entry');all[0].handlers.error();assert.match(all[1].src,/B03/);audio.track('result');all[0].handlers.ended();assert.equal(all.length,3);});
test('重叠传输共用循环直到最后一个结束',()=>{const {audio,all,advance}=setup();audio.beginFlow();audio.beginFlow();assert.equal(all.length,1);assert.equal(all[0].loop,true);audio.endFlow();assert.equal(all[0].paused,false);audio.endFlow();advance(350);assert.equal(all[0].paused,true);});
test('暂停时入场曲结束，恢复后铺底继续且旧回调不串场',()=>{const {audio,all}=setup();audio.track('entry');audio.pause();all[0].ended=true;audio.resume();assert.match(all[1].src,/B03/);assert.equal(all[1].paused,false);audio.track('result');all[0].handlers.ended();assert.equal(all.length,3);});
test('题目语音期间压低音乐并在结束恢复',()=>{const {audio,all}=setup();audio.track('quiz');assert.equal(all[0].volume,.85);audio.voice(true);assert.equal(all[0].volume,.85*.35);audio.voice(false);assert.equal(all[0].volume,.85);});
test('多人相同音效同时播放时逐步降低叠加增益',()=>{const {audio,all}=setup();audio.effect('correct');audio.effect('correct');assert.equal(all.length,2);assert.ok(all[1].volume<all[0].volume);});
test('传输淡出期间切换音乐不会截断传输尾音',()=>{const {audio,all,advance}=setup();audio.track('quiz');audio.beginFlow();audio.endFlow();audio.track('result');assert.equal(all[1].paused,false);advance(350);assert.equal(all[1].paused,true);});
test('S20 暂停恢复，提前停止后不再恢复',()=>{const {audio,all}=setup();const cue=audio.effect('countdown');assert.match(cue.src,/S20-Countdown-3s\.ogg\?v=1\.195$/);assert.ok(fs.existsSync(path.join(base,cue.src.split('?')[0])));audio.pause();assert.equal(cue.paused,true);audio.resume();assert.equal(cue.playCount,2);audio.stopEffect(cue);audio.pause();audio.resume();assert.equal(cue.playCount,2);assert.equal(cue.paused,true);});
test('音频映射素材存在',()=>{const {audio,all}=setup();['move','confirm','back','ready','timeup','champion','score','correct','incorrect','miss','cancelEnergy','collect','glove','revive','noCorrect'].forEach(x=>audio.effect(x));audio.beginFlow();for(const a of all)assert.ok(fs.existsSync(path.join(base,a.src.split('?')[0])),a.src);});
test('收题三态保留，两个玩法均不播放 S16',()=>{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const team=fs.readFileSync(path.join(base,'ui/team-competition.html'),'utf8');
  assert.match(html,/GameAudio\.effect\(\(\{none:'noCorrect',timeout:'closeTimeout',complete:'closeTimeout',perfect:'closePerfect'\}\)\[kind\]\)/);
  assert.doesNotMatch(html,/new Audio\('assets\/shared\/audio\/page07-v16-S16/);
  assert.doesNotMatch(team,/effect\('question'\)/);
  const {audio,all}=setup();
  for(const name of ['closeTimeout','closePerfect','noCorrect'])audio.effect(name);
  for(const [i,name] of ['S17-No-Correct-Answer','S18-Perfect-Answer','S19-Answer-Timeout'].entries()){
    assert.ok(all[i].src.endsWith(name+'.ogg?v=1.195'));assert.equal(all[i].playCount,1);assert.ok(fs.existsSync(path.join(base,all[i].src.split('?')[0])));
  }
});
test('知识抢答普通轮与决胜轮计时音量及暂停读取',()=>{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const snippet=html.match(/  timerEl: null,[\s\S]*?  \/\/ 1\.1 连对/)[0].replace(/  \/\/ 1\.1 连对$/, '');
  const el={volume:1,currentTime:0,play(){return Promise.resolve();},pause(){}};
  const ctx={document:{getElementById:()=>el}};vm.runInNewContext('this.sfx={'+snippet+'};',ctx);
  ctx.sfx.startTimerLoop(false);assert.equal(el.volume,.75);ctx.sfx.getTimerEl();assert.equal(el.volume,.75);
  ctx.sfx.startTimerLoop(true);assert.equal(el.volume,1);
  assert.match(html,/Sfx\.startTimerLoop\(this\.round >= this\.rounds - Math\.max\(1, Math\.round\(this\.rounds \* CFG\.SPRINT_RATIO\)\)\)/);
});
test('B04 在冠军同屏表演结束进入榜单时启动',()=>{
  const html=fs.readFileSync(path.join(base,'ui/quiz-settlement.html'),'utf8');
  assert.match(html,/enter\('swap'\);schedule\(ms\.swap,board\)/);
  assert.match(html,/function playBoardReveal\(s,complete\)\{\s*if\(window\.parent!==window\) window\.parent\.GameAudio\?\.track\('result'\)/);
});
test('读题切入 B03，重复读题和迟到的入场回调均不重播',()=>{
  const {audio,all}=setup();
  audio.track('entry');audio.ensureQuiz();
  assert.equal(all.length,2);assert.match(all[1].src,/B03/);assert.equal(all[1].loop,true);
  all[0].handlers.ended();audio.ensureQuiz();
  assert.equal(all.length,2);assert.equal(all[1].playCount,1);
  all[1].pause();audio.ensureQuiz();
  assert.equal(all.length,2);assert.equal(all[1].paused,false);assert.equal(all[1].playCount,2);
});
test('暂停和离场期间读题回调不抢占音乐',()=>{
  const {audio,all}=setup();
  audio.track('entry');audio.pause();audio.ensureQuiz();assert.equal(all.length,1);
  audio.resume();assert.equal(all[0].paused,false);
  audio.leave();audio.track('result');audio.ensureQuiz();
  assert.equal(all.length,2);assert.match(all[1].src,/B04/);
  audio.stop();audio.ensureQuiz();assert.equal(all.length,2);
});
