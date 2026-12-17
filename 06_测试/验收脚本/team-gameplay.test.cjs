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
test('启动视频结束或无法播放时恢复登录页输入', async () => {
  const lobbySource=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  for (const rejected of [false,true]) {
    const events={}, button={inert:false,focus(){},addEventListener(){}}, screen={}, cover={dataset:{}};
    const video={hidden:false,addEventListener(name,fn){events[name]=fn;},pause(){},play(){return rejected?Promise.reject(new Error('blocked')):Promise.resolve();}};
    const win={setTimeout(){return 1;},clearTimeout(){},addEventListener(){}};
    const ctx={window:win,document:{getElementById:()=>video},matchMedia:()=>({matches:true}),console};
    vm.runInNewContext(lobbySource+'\nthis.lobby=LakeLobby;',ctx);
    const api=ctx.lobby.cover(screen,cover,button,()=>{},async()=>{});
    assert.equal(button.inert,true);assert.equal(api.active(),true);
    if(rejected) await new Promise(resolve=>setImmediate(resolve)); else events.ended();
    assert.equal(video.hidden,true);assert.equal(button.inert,false);
  }
});
test('自动播放受限时使用现有开始键触发有声视频，结束进入登录音乐', async () => {
  const lobbySource=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  const events={}, clicks=[], listeners={}, calls=[];
  const button={inert:false,focus(){},addEventListener(n,fn){if(n==='click')clicks.push(fn);}};
  const video={hidden:false,addEventListener(n,fn){events[n]=fn;},pause(){},play(){calls.push('video');return calls.length===1?Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'})):Promise.resolve();}};
  const win={setTimeout(){return 1;},clearTimeout(){},addEventListener(n,fn){(listeners[n]??=[]).push(fn);}};
  const ctx={window:win,document:{getElementById:()=>video},matchMedia:()=>({matches:true}),console};
  vm.runInNewContext(lobbySource+'\nthis.lobby=LakeLobby;',ctx);
  ctx.lobby.cover({}, {dataset:{}}, button,()=>{},async()=>{},()=>calls.push('lobby'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(video.hidden,true);assert.equal(button.inert,false);assert.deepEqual(calls,['video']);
  clicks.forEach(fn=>fn());assert.equal(button.inert,true);assert.equal(video.hidden,false);
  events.ended();assert.deepEqual(calls,['video','video','lobby']);
});
const bank = [{grade:3, stem:'题目', correct:['对1','对2','对3','对4'], wrong:['错1','错2','错3','错4']}];
test('正式入口舞台占满父级且握手限定同源子页面', () => {
  const host = fs.readFileSync(path.resolve(__dirname, '../../03_代码/src/index.html'), 'utf8');
  assert.match(host, /#lobbyScreen\[data-phase="team"\][^{]*\{[^}]*position:absolute;inset:0;width:1280px;height:720px/);
  assert.match(host, /event\.origin === location\.origin\s*&&\s*event\.source === team\?\.contentWindow\s*&&\s*event\.data\?\.type === 'team-ready'/);
  assert.match(host, /type:'team-start',\s*grade:Lobby\.config\(\)\.grade/);
});
test('嵌入页面根元素与舞台都有完整高度', () => {
  assert.match(source, /html,body,main\{margin:0;padding:0;width:100%;height:100%;max-width:none\}/);
});
test('嵌入页资源就绪后握手、入场绘制并进入首题', async () => {
  const listeners = {}, posts = [], frames = [], nodes = {};
  const gradient = {addColorStop(){}};
  const canvasContext = new Proxy({}, {get(obj, key){ if (key in obj) return obj[key]; if (key === 'measureText') return s => ({width: String(s).length * 15}); if (String(key).startsWith('create')) return () => gradient; return () => {}; }, set(obj,key,value){obj[key]=value;return true;}});
  const assetText = source.match(/<script id="assets" type="application\/json">([\s\S]*?)<\/script>/)[1];
  function node(id){return nodes[id] ??= {id, hidden:false, disabled:false, textContent:id === 'assets' ? assetText : '', style:{}, setAttribute(){}, remove(){}, addEventListener(){}, querySelector(){return null;}, getBoundingClientRect(){return {width:1280,height:720};}, getContext(){return canvasContext;}};}
  const parent = {reviewQuestionBank:bank,GameAudio:{track(){},voice(){},effect(){},beginFlow(){},endFlow(){}},postMessage(data,origin){posts.push({data,origin});}};
  class FakeImage {set src(value){queueMicrotask(()=>this.onload());}}
  const document = {hidden:false, getElementById:node, createElement(){return node('style');}, head:{append(){}},addEventListener(){}};
  const ctx = {document,parent,location:{origin:'https://example.test'},performance:{now:()=>0},Image:FakeImage,Audio:class {play(){return Promise.resolve();} addEventListener(){} pause(){} removeAttribute(){} load(){}},requestAnimationFrame:fn=>frames.push(fn),setTimeout,clearTimeout,console,queueMicrotask};
  ctx.window=ctx;ctx.devicePixelRatio=1;ctx.matchMedia=()=>({matches:false});ctx.addEventListener=(name,fn)=>{(listeners[name]??=[]).push(fn);};
  vm.createContext(ctx);vm.runInContext(script,ctx);
  const app = source.match(/<\/script><script>\s*'use strict';([\s\S]*?)<\/script><\/body>/)[1];
  vm.runInContext("'use strict';"+app,ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(posts[0].data.type,'team-ready');assert.equal(posts[0].origin,'https://example.test');
  listeners.message[0]({origin:'https://example.test',source:parent,data:{type:'team-start',grade:3}});
  assert.equal(ctx.page09Mode.state.phase,'entry');
  assert.ok(frames.length);frames.shift()(0);assert.equal(ctx.page09Mode.state.phase,'entry');
  frames.shift()(10000);assert.equal(ctx.page09Mode.state.phase,'slide');assert.equal(ctx.page09Mode.state.n,1);
  frames.shift()(20000);assert.equal(ctx.page09Mode.state.phase,'read');
});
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
  const ctx={window:{parent},Audio:FakeAudio,paused:false,hostAudio:null,setTimeout:()=>1,clearTimeout(){}};vm.runInNewContext(snippet+'\nthis.playVoice=playQuestionAudio;this.stopVoice=stopQuestionAudio;this.startTimer=startTimerAudio;this.stopTimer=stopTimerAudio;',ctx);
  assert.match(source,/readMs=6000,grade=3/);let done=0;
  ctx.playVoice(101001001,()=>done++);assert.match(audios[0].src,/Q101001001\.ogg$/);audios[0].handlers.error.forEach(fn=>fn());assert.match(audios[0].src,/fallback-answer\.ogg$/);assert.equal(done,0);audios[0].handlers.ended.forEach(fn=>fn());assert.equal(done,1);audios[0].handlers.ended.forEach(fn=>fn());assert.equal(done,1);
  ctx.playVoice(101001002);assert.equal(audios[0].paused,true);assert.match(audios[1].src,/fallback-answer\.ogg$/);
  ctx.startTimer();assert.equal(audios[2].loop,true);assert.equal(audios[2].volume,.75);ctx.stopTimer();ctx.startTimer(true);assert.equal(audios[3].volume,1);ctx.stopTimer();ctx.stopVoice();assert.ok(audios.every(a=>a.paused));
});
test('语音结束前可作答且六秒倒计时完整保留',()=>{
  const snippet=source.match(/function startReadCountdown\(\)\{[\s\S]*?\n\}/)[0];
  let now=5000,starts=[];const r={n:25,inputs:[1000,null,3200,null]};
  const ctx={phase:'read',paused:false,voiceDonePending:false,t:4000,last:4000,r,performance:{now:()=>now},startTimerAudio:x=>starts.push(x)};
  vm.runInNewContext(snippet+'\nthis.begin=startReadCountdown;',ctx);ctx.begin();
  assert.equal(ctx.t,0);assert.equal(ctx.last,5000);assert.deepEqual(Array.from(r.inputs),[-4000,null,-1800,null]);assert.deepEqual(starts,[true]);
  assert.match(source,/phase==='read'&&!voiceWaiting&&!voiceDonePending&&t>=readMs/);
  assert.match(source,/voiceWaiting\|\|at<readMs/);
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
