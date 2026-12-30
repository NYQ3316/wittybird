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
  function node(id){return nodes[id] ??= {id, hidden:false, disabled:false, textContent:id === 'assets' ? assetText : '', style:{}, classList:{add(){},remove(){},toggle(name,on){this[name]=on}}, setAttribute(){}, remove(){}, addEventListener(){}, querySelector(){return null;}, getBoundingClientRect(){return {width:1280,height:720};}, getContext(){return canvasContext;}};}
  const parent = {reviewQuestionBank:bank,GameAudio:{pause(){},resume(){},track(){},voice(){},effect(){},beginFlow(){},endFlow(){}},postMessage(data,origin){posts.push({data,origin});}};
  class FakeImage {set src(value){this.complete=true;this.naturalWidth=1920;queueMicrotask(()=>this.onload?.());}}
  const document = {hidden:false, getElementById:node, createElement(){return node('style');}, head:{append(){}},addEventListener(){}};
  const ctx = {document,parent,location:{origin:'https://example.test'},performance:{now:()=>0},Image:FakeImage,Audio:class {play(){return Promise.resolve();} addEventListener(){} pause(){} removeAttribute(){} load(){}},requestAnimationFrame:fn=>frames.push(fn),setTimeout,clearTimeout,console,queueMicrotask};
  ctx.window=ctx;ctx.devicePixelRatio=1;ctx.matchMedia=()=>({matches:false});ctx.addEventListener=(name,fn)=>{(listeners[name]??=[]).push(fn);};
  vm.createContext(ctx);vm.runInContext(script,ctx);
  node('style').dataset={};
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/stem-layout.js'),'utf8'),ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/team-sky.js'),'utf8'),ctx);
  const layout=ctx.StemLayout;
  const sample=layout.parse({stem:'○○○和●● 图中一共有几个空心圆？'});
  assert.equal(sample.groups.map(g=>g.ch).join(''),'○○○和●●');
  assert.equal(sample.text,'图中一共有几个空心圆？');
  assert.equal(layout.parse({stem:'□＋6＝10'}).symbol('□'),null);
  assert.equal(layout.parse({stem:'△ 有几条边？'}).groups.length,0);
  assert.equal(layout.parse({stem:'几个？',pic:{assetId:'a',n:3,b:{assetId:'b',n:2}}}).groups.length,6);
  const app = source.match(/<\/script><script>\s*'use strict';([\s\S]*?)<\/script><\/body>/)[1];
  vm.runInContext(fs.readFileSync(path.join(uiRoot,'bird-sequences.js'),'utf8'),ctx);
  vm.runInContext("'use strict';"+app,ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(posts[0].data.type,'team-ready');assert.equal(posts[0].origin,'https://example.test');
  listeners.message[0]({origin:'https://example.test',source:parent,data:{type:'team-start',grade:3,teamPlayerCount:4,teamMap:[0,1,2,3].map(seat=>({seat,team:seat<2?'red':'blue',id:String(seat)})),voice:false}});
  assert.equal(ctx.page09Mode.state.phase,'entry');
  assert.ok(frames.length);frames.shift()(0);assert.equal(ctx.page09Mode.state.phase,'entry');
  frames.shift()(10000);assert.equal(ctx.page09Mode.state.phase,'slide');assert.equal(ctx.page09Mode.state.n,1);
  frames.shift()(20000);assert.equal(ctx.page09Mode.state.phase,'read');
  vm.runInContext("closeHost=null",ctx); // DOM cue animation is independent of the board clock.
  // Capture calls on the production renderer, including the synchronous first paused frame.
  vm.runInContext(`
    const pauseDraws = [];
    for (const name of ['drawQuestionBoard','drawCrate','drawHulls']) {
      const original = globalThis[name];
      globalThis[name] = (...args) => { pauseDraws.push(name); return original(...args); };
    }
    togglePause();
  `,ctx);
  const paints = () => Array.from(vm.runInContext('pauseDraws.splice(0)',ctx));
  assert.deepEqual(paints(),['drawHulls']);
  vm.runInContext('draw()',ctx);
  assert.deepEqual(paints(),['drawHulls']);
  vm.runInContext('togglePause()',ctx);
  const restored = paints();
  assert.ok(restored.includes('drawQuestionBoard') && restored.includes('drawCrate'));
  vm.runInContext('const originalGame={g,r,t,last}',ctx);
  for(const none of [false,true]){
    vm.runInContext(`r={...originalGame.r};g={...originalGame.g,round:r,players:originalGame.g.players.map(p=>({...p}))};r.inputs=[0,0,0,0];r.impacts=[null,null,null,null];r.options=[{correct:${!none}},{correct:false},{correct:false},{correct:false}];voiceWaiting=true;questionVoice=new Audio();t=32;syncImpacts()`,ctx);
    assert.equal(vm.runInContext('voiceWaiting',ctx),true);
    vm.runInContext('t=34;syncImpacts()',ctx);
    assert.equal(vm.runInContext('!voiceWaiting&&questionVoice===null',ctx),true);
    assert.ok(Math.abs(vm.runInContext('deadline()-r.inputs[0]-IMPACT_MS',ctx)-1000)<1e-6);
  }
  vm.runInContext('({g,r,t,last}=originalGame)',ctx);
  const sky=()=>vm.runInContext('skyClock.time(t)',ctx);
  frames.shift()(30000);assert.equal(ctx.page09Mode.state.phase,'reveal');assert.equal(sky(),0);
  frames.shift()(40000);assert.equal(ctx.page09Mode.state.phase,'gap');assert.equal(sky(),0);
  frames.shift()(560);assert.equal(sky(),750);
  vm.runInContext('togglePause()',ctx);frames.shift()(50000);assert.equal(sky(),750);assert.equal(node('stage').classList.paused12,true);
  vm.runInContext('togglePause()',ctx);frames.shift()(800);assert.equal(sky(),1500);assert.equal(node('stage').classList.paused12,false);
  assert.equal(ctx.page09Mode.state.phase,'slide');
  frames.shift()(300);assert.equal(sky(),1500);
  vm.runInContext("r.n=9;g.n=9;result=R.settle(g);boundary37()",ctx);
  frames.shift()(2364);assert.equal(ctx.page09Mode.state.phase,'alarm37');
  frames.shift()(2365);assert.equal(ctx.page09Mode.state.phase,'fold37');
  frames.shift()(400);assert.equal(ctx.page09Mode.state.phase,'slide');
  assert.equal(ctx.page09Mode.state.n,10);assert.equal(sky(),1500);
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
  const parent={questionVoiceFile:id=>String(id)==='101001001'?'V87c350a348216ed19b5d8c09.ogg':'fallback-answer.ogg'};
  const ctx={window:{parent},performance:{now:()=>0},Audio:FakeAudio,paused:false,hostAudio:null,voiceOn:true,setTimeout:()=>1,clearTimeout(){}};vm.runInNewContext(snippet+'\nthis.playVoice=playQuestionAudio;this.stopVoice=stopQuestionAudio;this.startTimer=startTimerAudio;this.stopTimer=stopTimerAudio;',ctx);
  assert.match(source,/readMs=7000,grade=3/);let done=0;
  ctx.playVoice(101001001,()=>done++);assert.match(audios[0].src,/V87c350a348216ed19b5d8c09\.ogg$/);audios[0].handlers.error.forEach(fn=>fn());assert.match(audios[0].src,/fallback-answer\.ogg$/);assert.equal(done,0);audios[0].handlers.ended.forEach(fn=>fn());assert.equal(done,1);audios[0].handlers.ended.forEach(fn=>fn());assert.equal(done,1);
  ctx.playVoice(101001002);assert.equal(audios[0].paused,true);assert.match(audios[1].src,/fallback-answer\.ogg$/);
  ctx.startTimer();assert.equal(audios[2].loop,true);assert.equal(audios[2].volume,.75);ctx.stopTimer();ctx.startTimer(true);assert.equal(audios[3].volume,1);ctx.stopTimer();ctx.stopVoice();assert.ok(audios.every(a=>a.paused));
});
test('语音结束前可作答且七秒倒计时完整保留',()=>{
  const snippet=source.match(/function startReadCountdown\(\)\{[\s\S]*?\n\}/)[0];
  let now=5000,starts=[];const r={n:10,decisive:true,inputs:[1000,null,3200,null]};
  const ctx={phase:'read',paused:false,voiceDonePending:false,t:4000,last:4000,r,performance:{now:()=>now},startTimerAudio:x=>starts.push(x)};
  vm.runInNewContext(snippet+'\nthis.begin=startReadCountdown;',ctx);ctx.begin();
  assert.equal(ctx.t,0);assert.equal(ctx.last,5000);assert.deepEqual(Array.from(r.inputs),[-4000,null,-1800,null]);assert.deepEqual(starts,[true]);
  const deadline=source.match(/function deadline\(round=r\)\{[\s\S]*?\n\}/)[0];
  Object.assign(ctx,{voiceWaiting:true,readMs:7000,IMPACT_MS:300});
  r.options=[{correct:true},{correct:false},{correct:true},null];
  vm.runInNewContext(deadline,ctx);
  r.impacts=[{},null,null,null];r.inputs=[200,null,null,null];
  assert.equal(ctx.deadline(),Infinity);
  ctx.voiceWaiting=false;
  assert.equal(ctx.deadline(),7000);
  r.impacts=[{},null,null,null];r.inputs[2]=1200;
  assert.equal(ctx.deadline(),7000);
  r.impacts[2]={};ctx.voiceWaiting=true;
  assert.equal(ctx.deadline(),2500);
  ctx.voiceWaiting=false;
  r.inputs[1]=2500;
  assert.equal(ctx.deadline(),3500);
  r.inputs[1]=6800;
  assert.equal(ctx.deadline(),7000);
  r.options[0].correct=r.options[2].correct=false;
  r.inputs[1]=1800;ctx.voiceWaiting=true;
  assert.equal(ctx.deadline(),Infinity);
  r.impacts[1]={};assert.equal(ctx.deadline(),3100);
  ctx.voiceWaiting=false;r.inputs[1]=6800;
  assert.equal(ctx.deadline(),7000);

});
test('撞击判定更新连对与错后鼓励，未作答不改变连对',()=>{
  const game=rules.create(bank,3,()=>.2);
  function hit(correct){const round=rules.prepare(game);round.options[0].correct=correct;assert.equal(rules.press(game,0,100),true);const event=rules.impact(game,0);assert.equal(rules.impact(game,0),null);rules.settle(game);return event;}
  assert.equal(hit(true).combo,1);assert.equal(hit(true).combo,2);assert.equal(hit(false).combo,0);
  const resumed=hit(true);assert.equal(resumed.combo,1);assert.equal(resumed.encouraged,true);
  rules.prepare(game);rules.settle(game);assert.equal(game.players[0].combo,1);
});
test('起跳和能量离开均以撞击时刻为界',()=>{
  const age=source.match(/function answerAge\(i\)\{[^\n]+/)[0];
  const ctx={r:{inputs:[100,null]},phase:'read',closeAt:()=>7000,t:399,IMPACT_MS:300};
  vm.runInNewContext(age+'\nthis.age=answerAge;',ctx);assert.equal(ctx.age(0),-1);ctx.t=400;assert.equal(ctx.age(0),0);ctx.phase='reveal';ctx.t=0;ctx.r.inputs[0]=6900;assert.equal(ctx.age(0),-200);
  assert.match(source,/depart=at\+IMPACT_MS,seat=depart/);
  assert.match(source,/if\(!paused\)\{syncImpacts\(\)/);
});
test('四人对局初始化及重复输入限制', () => {
  const game = rules.create(bank, 3, () => .2), round = rules.prepare(game);
  assert.ok(round); assert.equal(round.options.length, 4);
  assert.equal(rules.press(game, 0, 100), true);
  assert.equal(rules.press(game, 0, 200), false);
  assert.ok(rules.settle(game)); assert.equal(rules.settle(game), null);
});
test('第10题未撞正确箱扣命', () => {
  const game = rules.create(bank, 3, () => .2); game.n = 9;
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
test('四格能量同题答对两次后出拳并保留一格', () => {
  const game=rules.create(bank,3,()=>.2), round=rules.prepare(game);
  game.teams[0].energy=4; round.options[0].correct=true; round.options[1].correct=true;
  rules.press(game,0,10); rules.press(game,1,10); const result=rules.settle(game);
  assert.equal(result.fired[0],true); assert.equal(game.teams[0].energy,1);
});
test('双方满能抵消时错误伤害仍结算', () => {
  const game=rules.create(bank,3,()=>.2), round=rules.prepare(game);
  game.teams[0].energy=4; game.teams[1].energy=4;
  round.options[0].correct=true; round.options[2].correct=true; round.options[1].correct=false;
  for(const i of [0,1,2]) rules.press(game,i,10);
  const result=rules.settle(game); assert.equal(result.clash,true); assert.equal(game.hp[1],2);
});
test('双方最后生命同时撞错判平局', () => {
  const game=rules.create(bank,3,()=>.2); game.hp=[1,0,1,0];
  const round=rules.prepare(game); round.options[0].correct=false; round.options[2].correct=false;
  rules.press(game,0,10); rules.press(game,2,10); rules.settle(game); assert.equal(game.result,'draw');
});
test('第二次救援需要三次答对并在下题恢复', () => {
  const game=rules.create(bank,3,()=>.2); game.hp[0]=0; game.teams[0].rescues=1;
  for(let i=0;i<3;i++) {
    const round=rules.prepare(game); round.options[1].correct=true;
    rules.press(game,1,10); const result=rules.settle(game);
    if(i<2) assert.equal(result.nextRescues[0],null);
    else assert.equal(result.nextRescues[0],0);
  }
  const round=rules.prepare(game); assert.equal(round.revived[0],0); assert.equal(game.hp[0],1);
});
test('第9题未撞正确箱不伤', () => {
  const game=rules.create(bank,3,()=>.2); game.n=8;
  const round=rules.prepare(game); round.options[0].correct=true;
  const result=rules.settle(game); assert.equal(result.damage[0].drop,0); assert.equal(game.hp[0],3);
});
const uiRoot=path.resolve(__dirname,'../../03_代码/src/ui');
const podium=fs.readFileSync(path.join(uiRoot,'team-podium.js'),'utf8');
const assets=fs.readFileSync(path.join(uiRoot,'bird-sequences.js'),'utf8')+'\n'+fs.readFileSync(path.join(uiRoot,'team-podium-assets.js'),'utf8');
test('PAGE-30 未判胜负不结算，红蓝胜负和平局独立于分数',()=>{
  const window={};vm.runInNewContext(podium,{window});
  const players=[4,5,7,5].map(correct=>({correct}));
  assert.equal(window.TeamPodium.buildResult({players,result:null}),null);
  for(const result of ['red','blue','draw']){
    const data=window.TeamPodium.buildResult({players,result});
    assert.equal(data.winner,result);
    assert.equal(data.scores.red,90);
    assert.equal(data.scores.blue,120);
  }
});
test('三页素材可用，结算使用真实画面并按装配顺序保留 686 帧',()=>{
  const window={};vm.runInNewContext(assets,{window});
  const a=window.TeamPodiumAssets;
  assert.equal(Object.values(a.frames).flat().length,686);
  assert.ok(!Object.keys(a.assets).some(k=>/^(score|mark|end)/.test(k)));
  const check=(v,dir)=>{
    if(typeof v==='string'&&/\.(png|webp|woff2|jpg)$/.test(v)){
      assert.ok(fs.statSync(path.resolve(dir,v)).size>0,v);
    }else if(v&&typeof v==='object')Object.values(v).forEach(x=>check(x,dir));
  };
  check(a,uiRoot);
  check(JSON.parse(source.match(/<script id="assets" type="application\/json">([\s\S]*?)<\/script>/)[1]),uiRoot);
  const ready=fs.readFileSync(path.join(uiRoot,'team-ready.js'),'utf8');
  check(JSON.parse(ready.match(/const art=(\{.*\});/)[1]),path.dirname(uiRoot));
  const host=fs.readFileSync(path.join(uiRoot,'../index.html'),'utf8');
  assert.match(source,/img-src 'self' data:/);
  assert.match(host,/event\.data\?\.type === 'team-rematch'/);
  assert.match(host,/event\.data\?\.type === 'team-close'/);
});
test('开场两拳落点只按向前跨越通知，回拖不补播',()=>{
 const code=source.slice(source.indexOf('let openingHitHandler56'),source.indexOf('function begin54'));
 const hits=[],ctx={document:{hidden:false}};
 vm.runInNewContext(code,ctx);
 ctx.setOpeningHitHandler(x=>hits.push([x.team,x.side,x.atMs]));
 ctx.play54(0,4279);ctx.play54(4279,4280);ctx.play54(4280,4440);ctx.play54(4440,0);
 assert.deepEqual(hits,[['red','right',4280],['blue','left',4440]]);
});
test('四席最后一人确认后撤销，重新齐备才交接一次',()=>{
 const host=fs.readFileSync(path.join(uiRoot,'../index.html'),'utf8');
 const timers=new Map();
 let now=0,id=0,starts=0;
 const clock={
  setTimeout(fn,ms){timers.set(++id,{fn,at:now+ms});return id},
  clearTimeout(id){timers.delete(id)},
  GameAudio:{effect(){}},QUIZ_MODE:1
 };
 function advance(ms){
  const end=now+ms;
  while(timers.size){
    const [id,x]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
    if(x.at>end)break;
    now=x.at;timers.delete(id);x.fn();
  }
  now=end;
 }
 const code=host.slice(host.indexOf('  prepare(i) {'),host.indexOf('  startTeam() {'));
 const lobby=vm.runInNewContext('({'+code+'})',clock);
 Object.assign(lobby,{mode:3,page:'setup',screen:{dataset:{ready:'team'}},config:()=>({players:4}),current:()=>'ready',
   recognized:new Set(),ready:new Set(),updateReady(){},startTeam(){starts++}});
 for(let i=0;i<4;i++)lobby.prepare(i);
 advance(1179);assert.equal(lobby.ready.size,0);
 advance(1);assert.equal(lobby.ready.size,4);
 advance(179);lobby.prepare(3);advance(2);
 assert.equal(starts,0);assert.equal(lobby.ready.size,3);
 lobby.prepare(3);advance(1359);assert.equal(starts,0);
 advance(1);advance(1000);assert.equal(starts,1);
});
test('双举翼仅在按钮可用后响应，取消、失焦、持续举手不会重复重赛',async()=>{
 const listeners={},frames=new Map(),events=[];
 let id=0,now=0;
 const on=(name,cb)=>{listeners[name]=cb};
 const buttons=[0,1].map(()=>({style:{setProperty(){}},dataset:{},prepend(){},focus(){this.onfocus?.()}}));
 const controls={querySelectorAll:()=>buttons,querySelector:()=>({})};
 const ctx=new Proxy({measureText:()=>({width:100})},{get:(obj,k)=>obj[k]??(()=>{})});
 const canvas={isConnected:true,width:1920,height:1080,getContext:()=>ctx};
 const document={hidden:false,addEventListener:on,createElement:()=>({...canvas}),getElementById:()=>controls};
 class Image{set src(v){this.width=this.height=64;queueMicrotask(()=>this.onload())}cloneNode(){return {}}}
 const window={addEventListener:on};
 vm.runInNewContext(fs.readFileSync(path.join(uiRoot,'award-confetti.js'),'utf8')+'\n'+assets+'\n'+podium,{window,Image,document,performance:{now:()=>now},
   requestAnimationFrame(fn){frames.set(++id,fn);return id},cancelAnimationFrame(i){frames.delete(i)}});
 function tick(ms){now=ms;const work=[...frames.values()];frames.clear();work.forEach(fn=>fn(ms))}
 await window.TeamPodium.mount({result:'red',players:[1,2,3,4].map(correct=>({correct}))},canvas,v=>events.push(v));
 const pose=window.page30Pose;
 pose.setBothHandsUp(true);tick(2669);assert.equal(buttons[1].disabled,true);
 tick(2670);assert.equal(buttons[1].disabled,false);assert.equal(buttons[1].dataset.chosen,'true');
 pose.setBothHandsUp(true);tick(3200);pose.setBothHandsUp(false);tick(4300);
 pose.setBothHandsUp(true);listeners.blur();tick(5500);
 pose.setBothHandsUp(true);document.hidden=true;listeners.visibilitychange();document.hidden=false;tick(6600);
 assert.deepEqual(events,[]);
 listeners.keydown({key:'ArrowLeft',preventDefault(){}});
 assert.equal(buttons[0].dataset.chosen,'true');
 pose.setBothHandsUp(true);tick(7599);assert.deepEqual(events,[]);
 tick(7600);pose.setBothHandsUp(true);tick(9000);buttons[0].onclick();
 assert.deepEqual(events,['team-rematch']);
});

test('昼夜按回合去重，普通和出拳同幅，跳帧、决胜、终局与重赛',()=>{
  const ctx={window:{}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/team-sky.js'),'utf8'),ctx);
  const sky=ctx.createSkyClock();
  for(let i=1;i<=24;i++){
    const duration=i%2?1120:1700;
    sky.begin(i,duration,false);
    sky.begin(i,1,false);
    assert.equal(sky.time(duration/2),((i-1)*1500+750)%36000);
    const target=i*1500%36000;
    assert.equal(sky.time(duration+300),target);
    sky.finish();sky.finish();sky.begin(i,duration,false);
    assert.equal(sky.time(400),target);
  }
  sky.begin(25,0,false);assert.equal(sky.time(0),1500);sky.finish();
  sky.begin(26,1700,true);assert.equal(sky.time(1700),1500);
  assert.equal(ctx.createSkyClock().time(9999),0);
});

test('昼夜资源映射完整，复用月亮，缺图时保留最近有效画面',()=>{
  const {skyFrames,skyStructure}=JSON.parse(source.match(/<script id="assets" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(skyFrames.length,8);
  assert.equal(skyFrames[3].body,'');
  const urls=new Set(skyFrames.flatMap(f=>[f.bg,f.body]).filter(Boolean));
  assert.equal(urls.size,13);
  for(const url of [...urls,skyStructure])assert.ok(fs.existsSync(path.resolve(__dirname,'../../03_代码/src/ui',url)),url);
  const loaded=[],draws=[],composed=[];
  class Picture {set src(url){loaded.push(url);this.complete=true;this.naturalWidth=url===skyFrames[1].bg?0:1920;}}
  const ctx={window:{},Image:Picture,document:{createElement:()=>({getContext:()=>({
    drawImage:img=>composed.push(img),clearRect(){},save(){},restore(){}
  })})}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/team-sky.js'),'utf8'),ctx);
  const paint=ctx.window.createTeamSky(skyFrames),dest={drawImage:img=>draws.push(img)};
  assert.deepEqual(loaded,[...urls]);
  paint(dest,2250,'fallback');assert.equal(draws[0],'fallback');
  paint(dest,0,'fallback');assert.equal(composed.length,2);
  paint(dest,0,'fallback');paint(dest,2250,'fallback');
  assert.equal(composed.length,2);assert.equal(draws[1],draws[3]);
  paint(dest,13500,'fallback');assert.equal(composed.length,3);
});

const exact=(n,stem='题目')=>({...bank[0],stem,correct:bank[0].correct.slice(0,n),wrong:bank[0].wrong.slice(n)});
function withHistory(questions,counts,random=0){
  const g=rules.create(questions,3,()=>random);
  counts.forEach((v,i)=>{g.players[i].opportunities=v;g.teams[i>>1].positions+=v;});
  return g;
}
test('公平优先于避重，严格补偿涵盖所有可缩小差距的组合',()=>{
  const g=withHistory([exact(0,'新题'),exact(2,'旧题')],[4,4,3,3]);
  g.used.add('旧题');
  assert.equal(rules.prepare(g).stem,'旧题');
  assert.deepEqual(Array.from(g.teams,t=>t.positions),[8,8]);
  const other=withHistory(bank,[4,4,3,3]);
  rules.prepare(other);
  assert.deepEqual(Array.from(other.teams,t=>t.positions),[8,7]);
  const fresh=withHistory([exact(2,'旧题'),exact(2,'新题')],[4,4,3,3]);
  fresh.used.add('旧题');assert.equal(rules.prepare(fresh).stem,'新题');
});
test('差距不能缩小时只选最小差距，平局按乘积权重覆盖九种组合',()=>{
  const g=withHistory([exact(2)],[1,1,1,2],.999);
  rules.prepare(g);assert.equal(Math.abs(g.teams[0].positions-g.teams[1].positions),1);
  const histogram=Array(9).fill(0);
  for(let i=0;i<324;i++){
    const game=rules.create(bank,3,()=>(i+.5)/324);
    rules.prepare(game);histogram[game.teams[0].positions*3+game.teams[1].positions]++;
  }
  assert.deepEqual(histogram,[25,40,25,40,64,40,25,40,25]);
});
test('倒地席获得唯一正确位置，隐藏且不扣命，复活后保留机会',()=>{
  const g=withHistory([exact(1)],[0,1,1,1]);g.n=9;g.hp[0]=0;
  const r=rules.prepare(g);
  assert.equal(r.decisive,true);assert.equal(r.allOptions[0].correct,true);
  assert.equal(r.options[0],null);assert.equal(r.options.some(o=>o?.correct),false);
  assert.equal(rules.press(g,0,100),false);assert.equal(g.players[0].opportunities,1);
  const ctx={};vm.runInNewContext(source.match(/function judge\(correctPos,accepted\)\{[^}]+\}/)[0],ctx);
  ctx.CloseCue={judge:ctx.judge};vm.runInNewContext(source.match(/function kindOf\(round\)\{[^}]+\}/)[0],ctx);
  assert.equal(ctx.kindOf(r),'none');
  const result=rules.settle(g);assert.ok(result.damage.every(d=>d.drop===0));
  g.teams[0].pending=0;const next=rules.prepare(g);
  assert.ok(next.options[0]);assert.equal(g.players[0].opportunities,1+Number(next.options[0].correct));
  assert.equal(rules.create(bank,3).players[0].opportunities,0);
});
test('无效选项不计数，不消耗救援，不将未进入的题计入机会',()=>{
  const bad={...bank[0],correct:['甲',' 甲 ','乙'],wrong:['乙',' ','丙','丁']};
  const g=rules.create([bad],3);g.hp[0]=0;g.teams[0].pending=0;
  assert.equal(rules.prepare(g),null);assert.equal(g.n,0);assert.equal(g.used.size,0);
  assert.equal(g.teams[0].pending,0);assert.equal(g.hp[0],0);
  assert.ok(g.players.every(p=>p.opportunities===0));
  const valid=rules.create([bad,exact(2)],3);
  assert.equal(new Set(rules.prepare(valid).allOptions.map(o=>o.text)).size,4);
  assert.equal(rules.prepare(valid),null);assert.equal(valid.n,1);
});
test('第九轮结算先检查终局，否则仅此轮进入决胜说明',()=>{
  const ctx={R:rules,r:{n:6},g:{},change:p=>ctx.phase=p,next:()=>ctx.phase='slide'};
  vm.runInNewContext(source.match(/function boundary37\(\)\{[\s\S]*?\n\}/)[0],ctx);
  for(const [n,result,phase] of [[8,null,'slide'],[9,null,'alarm37'],[9,'red','final'],[10,null,'slide']]){
    ctx.r.n=n;ctx.g.result=result;ctx.boundary37();assert.equal(ctx.phase,phase);
  }
});

{
  const match = source.match(/function entryPose09\(i, ms, animate = true\) \{[\s\S]*?\n\}/);
  assert.ok(match, 'entryPose09 should be present in source');
  const entryPose09 = vm.runInNewContext(`(${match[0]})`, { ease: x => x });

  const starts = [3120, 680, 920, 2800];
  const ends = [3800, 1400, 1660, 3540];
  const initial = [0, 7, 17, 12];
  const modulus = [26, 24, 34, 26];

  test('frame advances at 24 fps with per-seat offsets and wraps', () => {
    for (let i = 0; i < 4; i++) {
      assert.equal(entryPose09(i, 0).frame, initial[i]);
      assert.equal(entryPose09(i, 1000).frame, (24 + initial[i]) % modulus[i]);
      assert.equal(entryPose09(i, 100000).frame, (2400 + initial[i]) % modulus[i]);
    }
  });

  test('glyph appears only inside each strict window', () => {
    for (let i = 0; i < 4; i++) {
      const glyph = i === 0 || i === 3 ? '!' : '?';
      for (const ms of [starts[i] - 1, starts[i], ends[i], ends[i] + 1]) {
        assert.deepEqual({...entryPose09(i, ms)}, {
          frame: (Math.floor(ms * 24 / 1000) + initial[i]) % modulus[i],
          glyph: null,
          scale: 0
        });
      }
      assert.equal(entryPose09(i, starts[i] + 1).glyph, glyph);
      assert.equal(entryPose09(i, ends[i] - 1).glyph, glyph);
    }
  });

  test('animated scale uses the window easing factors', () => {
    for (let i = 0; i < 4; i++) {
      const ms = starts[i] + 55;
      const u = Math.min(1, (ms - starts[i]) / 110);
      const v = Math.min(1, (ends[i] - ms) / 100);
      const expected = (1 + 0.12 * Math.sin(Math.PI * u)) * u * v;
      assert.ok(Math.abs(entryPose09(i, ms).scale - expected) < 1e-12);
    }
  });

  test('animation can be disabled while preserving the active glyph', () => {
    for (let i = 0; i < 4; i++) {
      const active = entryPose09(i, starts[i] + 1, false);
      assert.equal(active.frame, null);
      assert.equal(active.glyph, i === 0 || i === 3 ? '!' : '?');
      assert.equal(active.scale, 1);
      const inactive = entryPose09(i, starts[i], false);
      assert.equal(inactive.frame, null);
      assert.equal(inactive.glyph, null);
      assert.equal(inactive.scale, 0);
    }
  });

  test('R61 暂停取帧一致，重放复位，落拳与归位无表情',()=>{
    for(let i=0;i<4;i++){
      const a=entryPose09(i,1100);
      for(const ms of [3800,3920,4080,6399,6400])assert.equal(entryPose09(i,ms).glyph,null);
      assert.equal(entryPose09(i,0).frame,initial[i]);
      assert.deepEqual(entryPose09(i,1100),a);
    }
  });
}

test('createSkyClock：每轮计时、重复调用与终局', () => {
  const teamSkySource = fs.readFileSync(path.join(uiRoot, 'team-sky.js'), 'utf8');
  const createSkyClockMatch = teamSkySource.match(/^function createSkyClock\(\) \{[\s\S]*?^\}/m);
  assert.ok(createSkyClockMatch, '应在 team-sky.js 中找到 createSkyClock');
  const createSkyClockFn = vm.runInNewContext(`(${createSkyClockMatch[0]})`);
  const skyClock = createSkyClockFn();

  assert.equal(skyClock.time(0), 0);

  for (let skyRound = 1; skyRound <= 24; skyRound += 1) {
    skyClock.begin(skyRound, 1500, false);
    skyClock.begin(skyRound, 1500, false);
    skyClock.begin(skyRound + 1, 1500, false);

    const skyBase = ((skyRound - 1) * 1500) % 36000;
    assert.equal(skyClock.time(0), skyBase);
    assert.equal(skyClock.time(375), skyBase + 234.375);
    assert.equal(skyClock.time(750), skyBase + 750);
    assert.equal(skyClock.time(1500), (skyBase + 1500)%36000);

    skyClock.finish();
    skyClock.finish();
    assert.equal(skyClock.time(0), (skyRound * 1500) % 36000);
  }

  skyClock.begin(25, 1500, true);
  assert.equal(skyClock.time(750), 0);
  skyClock.finish();
  assert.equal(skyClock.time(1500), 0);
});

test('组队收题只接受完全匹配，错误席位含第零毫秒输入',()=>{
  const ctx={CloseCue:{}};
  vm.runInNewContext(source.match(/function judge\(correctPos,accepted\)\{[^}]+\}/)[0],ctx);
  ctx.CloseCue.judge=ctx.judge;
  vm.runInNewContext(source.match(/function kindOf\(round\)\{[^}]+\}/)[0],ctx);
  const kind=inputs=>ctx.kindOf({options:[{correct:false},{correct:true},null,{correct:true}],inputs});
  assert.equal(kind([0,100,null,200]),'complete');
  assert.equal(kind([null,100,null,200]),'perfect');
  assert.equal(kind([0,100,null,null]),'timeout');
});
test('组队 S20 仅自然剩三秒触发一次，暂停、读题、提前收题不补播',()=>{
  const code=source.match(/let timerAudio=null[\s\S]*?function stopTimerAudio\(\)\{[^\n]+/)[0];
  const events=[];
  const ctx={window:{parent:{}},Audio:class{play(){} pause(){events.push('stopLoop')}},
    hostAudio:{effect(name){events.push(name);return {name}},stopEffect(a){events.push('stop:'+a.name)}},
    phase:'read',paused:false,t:3999,readMs:7000,deadline:()=>7000};
  vm.runInNewContext(code,ctx);
  ctx.startTimerAudio();ctx.syncCountdown09();
  ctx.t=4000;ctx.paused=true;ctx.syncCountdown09();ctx.paused=false;
  vm.runInContext('voiceWaiting=true;syncCountdown09();voiceWaiting=false;',ctx);
  ctx.deadline=()=>3700;ctx.syncCountdown09();assert.deepEqual(events,[]);
  ctx.deadline=()=>7000;ctx.syncCountdown09();ctx.syncCountdown09();ctx.stopTimerAudio();
  assert.deepEqual(events,['stopLoop','countdown','stop:countdown']);
});

test('组队沿用入场曲与知识竞答收题音，回答结束和超时共用 S17',()=>{
  assert.match(source,/function start\(\).*hostAudio\?\.track\('entry'\)/);
  assert.match(source,/stopQuestionAudio\(\);playClose09\(r\)/);
  const events=[],ctx={hostAudio:{effect:k=>events.push(k)},kindOf:r=>r.kind};
  vm.runInNewContext(source.match(/function playClose09[\s\S]*?\n\}/)[0],ctx);
  for(const kind of ['perfect','timeout','none','complete'])ctx.playClose09({kind});
  assert.deepEqual(events,['closePerfect','closeTimeout','noCorrect','closeTimeout']);
});
test('组队领奖台按登台、亮分时刻各响一次，平局跳过冠军音',()=>{
  const podium=fs.readFileSync(path.join(uiRoot,'team-podium.js'),'utf8');
  for(const mode of [0,1,2]){
    const events=[],ctx={mode,window:{parent:{GameAudio:{effect:k=>events.push(k)}}}};
    vm.runInNewContext(podium.slice(podium.indexOf('const tie=mode'),podium.indexOf('function draw(t)')),ctx);
    ctx.podiumAudio(489);assert.deepEqual(events,[]);
    for(const ms of [490,491,1259,1260,1799])ctx.podiumAudio(ms);
    assert.deepEqual(events,mode===2?['score']:['champion']);
    ctx.podiumAudio(1800);ctx.podiumAudio(2000);
    assert.deepEqual(events,mode===2?['score']:['champion','score']);
  }
});

function extractFunction(name) {
  const match = source.match(new RegExp(`^function ${name}\\b[\\s\\S]*?^\\}$`, 'm'));
  assert.ok(match, `找不到函数 ${name}`);
  return match[0];
}

test('gapAudio09：抵消后不再播放，单方命中按边界触发且跳帧有效', () => {
  const calls = [];
  const context = {
    HIT: 740,
    hostAudio: { effect: (...args) => calls.push(args) }
  };

  vm.runInNewContext(extractFunction('gapAudio09'), context);

  const clash = { clash: true, target: 0 };
  context.gapAudio09(-1, 0, clash);
  context.gapAudio09(0, 310, clash);
  assert.equal(calls.filter(args => args.includes('cancelEnergy')).length, 1);
  assert.equal(calls.filter(args => args.includes('glove')).length, 0);

  context.gapAudio09(0,500,{target:null});assert.deepEqual(calls,[['cancelEnergy']]);
  const singleCalls = [];
  const singleContext = {
    HIT: 740,
    hostAudio: { effect: (...args) => singleCalls.push(args) }
  };
  vm.runInNewContext(extractFunction('gapAudio09'), singleContext);
  const single = { target: 2 };
  singleContext.gapAudio09(0, 309, single);
  assert.equal(singleCalls.filter(args => args.includes('glove')).length, 0);
  singleContext.gapAudio09(309, 310, single);
  singleContext.gapAudio09(310, 621, single);
  assert.equal(singleCalls.filter(args => args.includes('glove')).length, 1);

  const jumpCalls = [];
  const jumpContext = {
    HIT: 740,
    hostAudio: { effect: (...args) => jumpCalls.push(args) }
  };
  vm.runInNewContext(extractFunction('gapAudio09'), jumpContext);
  jumpContext.gapAudio09(0, 500, { target: 0 });
  assert.equal(jumpCalls.filter(args => args.includes('glove')).length, 1);
});

test('syncFlow：重叠传输只开始和结束一次，切到 gap 后停止', () => {
  const events = [];
  const context = {
    flowCount: 0,
    phase: 'reveal',
    result: {},
    r: {},
    t: 0,
    chargeVisual: () => ({
      tokens: [
        { send: 100, arrive: 1820 },
        { send: 345, arrive: 2065 }
      ]
    }),
    closeAt: () => 0,
    hostAudio: {
      beginFlow: () => events.push('begin'),
      endFlow: () => events.push('end')
    }
  };

  vm.runInNewContext(extractFunction('syncFlow'), context);
  for (const t of [99, 100, 345, 1820, 2065]) {
    context.t = t;
    context.syncFlow();
  }
  assert.deepEqual(events, ['begin', 'end']);

  context.t = 100; context.syncFlow(); assert.deepEqual(events, ['begin','end','begin']);
  context.phase = 'gap';
  context.t = 100;
  context.syncFlow();
  assert.deepEqual(events, ['begin','end','begin','end']);
});

test('组队四席连对按知识抢答分档，显示实际次数，错答仅重置本人',()=>{
  const ctx={g:{},X:[300,700,1200,1600],birdSize:[200,200,200,200],moving:true,
    phase:'read',hurt31(){},answerAge:()=>650};
  vm.runInNewContext(fs.readFileSync(path.join(uiRoot,'bird-sequences.js'),'utf8')+'\n'+source.slice(source.indexOf('const teamViews='),source.indexOf('function drawPersonal')),ctx);
  const tiers=[0,0,2,3,3,5,5,5,8,8,8,8,8];
  for(let n=1;n<=12;n++){
    ctx.r={inputs:[0,0,0,0],options:Array(4).fill({correct:true}),
      impacts:Array.from({length:4},()=>({correct:true,combo:n}))};
    for(const lane of ctx.lanes09([3,3,3,3])){
      assert.equal(lane.lv,tiers[n]);assert.equal(lane.zoneN,tiers[n]);
      assert.equal(lane.st.n,n);assert.equal(lane.before.n,n-1);
    }
  }
  ctx.r={inputs:[0,null,null,null],options:[{}],impacts:[{correct:false,combo:0}]};
  const lanes=ctx.lanes09([2,3,3,3]);
  assert.deepEqual(Array.from(lanes,l=>l.st.n),[0,12,12,12]);
  assert.ok(lanes.every(l=>!l.lv));
});
test('队伍拳套先结算错误与落箱，再选择剩余生命最高的存活敌人', () => {
  function run(hp, drop, taps) {
    const g = rules.create(bank, 3, () => 0.2);
    g.n = 9;
    g.hp = [3, 3, hp, hp];
    g.teams[0].energy = 4;

    const r = rules.prepare(g);
    r.options.forEach((o, i) => {
      if (o) o.correct = i === 0 || (drop && i === 2);
    });

    rules.press(g, 0, 100);
    taps.forEach((seat) => rules.press(g, seat, 100));

    return { g, s: rules.settle(g) };
  }

  const first = run(1, false, [2]);
  assert.equal(first.s.target, 3);
  assert.equal(first.s.damage[2].punch, 0);

  const dropped = run(1, true, []);
  assert.equal(dropped.s.damage[2].drop, 1);
  assert.equal(dropped.s.damage[2].punch, 0);
  assert.equal(dropped.s.target, 3);
  assert.equal(dropped.g.hp[3], 0);

  const bothOut = run(1, false, [2, 3]);
  assert.equal(bothOut.s.target, null);
  assert.equal(bothOut.s.fired[0], false);
  assert.equal(bothOut.g.teams[0].hits, 0);

  const higherHp = run(2, false, [2]);
  assert.equal(higherHp.g.hp[2], 1);
  assert.equal(higherHp.s.target, 3);
});

test('拳击失落跨题保留，未答、队友答对和本人答错均不解除',()=>{
 const g=rules.create(bank,3,()=>.2);
 g.teams[0].energy=4;
 const hit=rules.prepare(g);
 hit.options[0].correct=true;
 rules.press(g,0,100);rules.impact(g,0);
 const i=rules.settle(g).target, p=g.players[i];
 assert.equal(p.punchedRound,1);
 assert.equal(p.wasWrong,false);
 const ctx={g,r:hit,X:[300,700,1200,1600],birdSize:[200,200,200,200],moving:true,
  phase:'slide',hurt31(){},answerAge:()=>-1,birdClock:2400};
 vm.runInNewContext(fs.readFileSync(path.join(uiRoot,'bird-sequences.js'),'utf8')+'\n'+source.slice(source.indexOf('const teamViews='),source.indexOf('function drawPersonal')),ctx);
 const action=()=>ctx.lanes09(g.hp)[i].b.action;
 assert.equal(action(),'idle');
 ctx.r=rules.prepare(g);assert.equal(action(),'sad-idle');
 const mate=i^1;ctx.r.options[mate].correct=true;
 rules.press(g,mate,50);rules.impact(g,mate);rules.settle(g);
 ctx.r=rules.prepare(g);assert.equal(action(),'sad-idle');
 ctx.r.options[i].correct=false;rules.press(g,i,50);rules.impact(g,i);rules.settle(g);
 ctx.r=rules.prepare(g);assert.equal(action(),'sad-idle');
 ctx.r.options[i].correct=true;rules.press(g,i,50);assert.equal(action(),'sad-idle');
 rules.impact(g,i);assert.equal(action(),'idle');
 assert.equal(p.punchedRound,0);
});

const helperSource = podium.slice(
  podium.indexOf('function podiumFrame'),
  podium.indexOf('function buildResult')
);
const helpers = vm.runInNewContext(`${helperSource}\n({ podiumFrame, podiumPose, podiumScale, paperTime })`);

test('podiumFrame advances only at 24fps frame boundaries and loops at length', () => {
  assert.equal(helpers.podiumFrame(0, 72), 0);
  assert.equal(helpers.podiumFrame(41, 72), 0);
  assert.equal(helpers.podiumFrame(42, 72), 1);
  assert.equal(helpers.podiumFrame(2999, 72), 71);
  assert.equal(helpers.podiumFrame(3000, 72), 0);
});

test('podiumFrame wraps correctly for different idle lengths', () => {
  assert.equal(helpers.podiumFrame(1000, 24), 0);
  assert.equal(helpers.podiumFrame(1042, 24), 1);
  assert.equal(helpers.podiumFrame(2000, 48), 0);
  assert.equal(helpers.podiumFrame(1000, 48), 24);
});

test('paperTime starts at 1060ms and repeats every 3000ms', () => {
  assert.equal(helpers.paperTime(0), 0);
  assert.equal(helpers.paperTime(1059), 0);
  assert.equal(helpers.paperTime(1060), 0);
  assert.equal(helpers.paperTime(4059), 2999);
  assert.equal(helpers.paperTime(4060), 0);
  assert.equal(helpers.paperTime(7061), 1);
});

test('组队胜方只演一次，败方只循环末次鼓掌，平局全程待机',()=>{
  const window={};vm.runInNewContext(assets,{window});
  const frames=window.TeamPodiumAssets.frames;
  for(const [i,start] of [54,49,58,64].entries()){
    const pose=(frame,win,tie=false)=>Array.from(helpers.podiumPose((frame+.5)*1000/24,i,win,tie,frames));
    const idle='idle'+i, clap='applause'+i;
    assert.deepEqual(pose(71,true),['entrance'+i,71]);
    assert.deepEqual(pose(72,true),[idle,0]);
    assert.deepEqual(pose(72+frames[idle].length,true),[idle,0]);
    assert.deepEqual(pose(71,false),[clap,71]);
    assert.deepEqual(pose(72,false),[clap,start]);
    assert.deepEqual(pose(143-start,false),[clap,71]);
    assert.deepEqual(pose(144-start,false),[clap,start]);
    assert.deepEqual(pose(72,false,true),[idle,72%frames[idle].length]);
  }
});
test('两种总榜按真实尾帧校对四席可见身高和脚底，动作切换不放大',async()=>{
 const sharp=require('sharp'),window={};
 const host=fs.readFileSync(path.join(uiRoot,'../index.html'),'utf8');
 vm.runInNewContext(assets+'\n'+host.match(/window\.quizBoardMetrics = [\s\S]*?\n\};/)[0],{window});
 async function bounds(file){
  const {data,info:{width,height}}=await sharp(file).ensureAlpha().extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
  const solid=a=>a>=128;
  const top=Math.floor(data.findIndex(solid)/width),foot=Math.floor(data.findLastIndex(solid)/width)+1;
  return {visible:foot-top,foot,pad:height-foot};
 }
 for(const [i,name] of ['naonao','pipi','congcong','lele'].entries()){
  for(const action of ['entrance','idle','applause']){
   const seq=window.TeamPodiumAssets.frames[action+i];
   const tail=await bounds(path.resolve(uiRoot,seq.at(-1)[0]));
   const m=helpers.podiumScale(i,action);
   assert.ok(m.scale<=1 && Math.abs(tail.visible*m.scale-182)<1e-6);
   assert.equal(m.pad,tail.pad);
   if(action==='applause')continue;
   const frame=action==='entrance'?71:[0,23,33,25][i];
   const quiz=await bounds(path.join(uiRoot,'../assets/characters',name+'-sequences',action,'frame_'+String(frame).padStart(4,'0')+'.png'));
   const q=window.quizBoardMetrics(i+1,action);
   assert.ok(q.scale<=1 && Math.abs(quiz.visible*q.scale-182)<1e-6);
   assert.equal(q.foot,quiz.foot);
  }
 }
});

{
const question = (id, correct, wrong = ['wrong-a', 'wrong-b', 'wrong-c', 'wrong-d']) => ({
  id,
  grade: 1,
  stem: `Question ${id}`,
  correct,
  wrong,
});

const fourCorrect = ['correct-a', 'correct-b', 'correct-c', 'correct-d'];
const fourWrong = ['wrong-a', 'wrong-b', 'wrong-c', 'wrong-d'];
const rng = () => 0;

function start(bank, count = 2) {
  const game = rules.create(bank, 1, rng, count);
  assert.ok(rules.prepare(game));
  return game;
}

test('create prepares one red and one blue seat', () => {
  const game = rules.create([question('q1', fourCorrect)], 1, rng, 2);

  assert.equal(game.players.length, 2);
  assert.equal(game.teams.length, 2);
  assert.equal(game.hp.length, 2);
  assert.deepEqual([...game.hp], [3, 3]);
  assert.ok(rules.prepare(game));
  assert.equal(game.round.options.length, 2);
  assert.equal(game.round.options.filter(Boolean).length, 2);
});

test('three hits eliminate a player without rescue', () => {
  const game = start([question('q1', ['correct-a'], fourWrong)]);
  const answers = [false, true];

  for (let round = 1; round <= 3; round++) {
    answers.forEach((correct, i) => {
      rules.press(game, i, 100);
      const option = game.round.options[i];
      game.round.options[i] = { ...option, correct };
    });
    rules.settle(game);
    if (round < 3) rules.prepare(game);
  }

  assert.equal(game.hp[0], 0);
  assert.equal('pending' in game.teams[0],false);
});

test('the tenth round is decisive', () => {
  const bank = Array.from({ length: 10 }, (_, i) => question(`q${i}`, fourCorrect));
  const game = rules.create(bank, 1, rng, 2);

  for (let i = 0; i < 9; i++) {
    assert.ok(rules.prepare(game));
    rules.settle(game);
  }

  assert.ok(rules.prepare(game));
  assert.equal(game.round.n, 10);
  assert.equal(game.round.decisive, true);
});

test('simultaneous team triggers cancel', () => {
  const game = start([question('q1', fourCorrect)]);
  game.teams.forEach(team => { team.energy = 4; });

  game.round.options.forEach((option, i) => {
    game.round.options[i] = { ...option, correct: true };
    rules.press(game, i, 100);
  });

  const result = rules.settle(game);
  assert.equal(result.clash, true);
  assert.deepEqual([...result.fired], [true, true]);
  assert.deepEqual(Array.from(game.teams,team => team.energy), [0, 0]);
});

test('five stored energy triggers and consumes a strike', () => {
  const game = start([question('q1', fourCorrect)]);
  game.teams[0].energy = 4;

  rules.press(game, 0, 100);
  game.round.options[0] = { ...game.round.options[0], correct: true };

  const result = rules.settle(game);
  assert.equal(result.fired[0], true);
  assert.equal(game.teams[0].energy, 0);
  assert.equal(game.hp[1], 2);
});

test('a single team can attack the opposing side', () => {
  const game = start([question('q1', fourCorrect)]);
  game.teams[0].energy = 4;

  rules.press(game, 0, 100);
  game.round.options[0] = { ...game.round.options[0], correct: true };

  const result = rules.settle(game);
  assert.equal(result.clash, false);
  assert.equal(result.target, 1);
  assert.equal(game.hp[1], 2);
});

test('rejects repeated input', () => {
  const game = start([question('q1', fourCorrect)]);

  assert.equal(rules.press(game, 0, 100), true);
  assert.equal(rules.press(game, 0, 200), false);
});

test('rejects an invalid seat', () => {
  const game = start([question('q1', fourCorrect)]);

  assert.equal(rules.press(game, -1, 100), false);
  assert.equal(rules.press(game, 2, 100), false);
});

test('deduplicates answer text across correct and wrong choices', () => {
  const game = start([
    question('q1', [' same ', 'yes'], ['same', ' no ', 'no']),
  ]);

  assert.equal(game.round.options.length, 2);
  assert.equal(game.round.options.filter(option => option?.text === 'same').length, 0);
  assert.equal(game.round.allOptions.filter(option => option?.text === 'no').length, 1);
});

test('does not count a round when no question is available', () => {
  const game = rules.create([], 1, rng, 2);

  assert.equal(rules.prepare(game), null);
  assert.equal(game.n, 0);
});

test('defaults to four players', () => {
  const game = rules.create([question('q1', fourCorrect)], 1, rng);

  assert.equal(game.players.length, 4);
  assert.equal(game.hp.length, 4);
});
test('双人决胜同时漏答归零，双方平局且不复活',()=>{
 const game=rules.create([question('both',fourCorrect,[])],1,rng,2);
 game.n=9;game.hp=[1,1];rules.prepare(game);
 const result=rules.settle(game);
 assert.equal(result.result,'draw');
 assert.deepEqual([...result.nextRescues],[null,null]);
 assert.equal(rules.prepare(game),null);
});
}

test('双人首席撞齐不缩短另一席作答时间，语音期继续开放',()=>{
 const fn=source.match(/function deadline\(round=r\)\{[\s\S]*?\n\}/)[0];
 const ctx={voiceWaiting:false,voiceDonePending:false,readMs:7000,IMPACT_MS:33};
 vm.runInNewContext(fn,ctx);
 const round={options:[{correct:true},{correct:false}],inputs:[100,null],impacts:[{},null]};
 assert.equal(ctx.deadline(round),7000);
 ctx.voiceWaiting=true;
 assert.equal(ctx.deadline(round),Infinity);
});
test('双人同题撞错和拳击叠加，已归零时不再成为目标',()=>{
 for(const hp of [1,2,3]){
  const g=rules.create([{grade:1,stem:'同题',correct:['甲'],wrong:['乙']}],1,()=>0,2);
  g.hp[0]=hp;g.teams[1].energy=4;
  const r=rules.prepare(g);
  r.options=[{correct:false},{correct:true}];
  rules.press(g,0,200);rules.press(g,1,100);
  const result=rules.settle(g);
  assert.equal(result.target,hp===1?null:0);
  assert.equal(g.hp[0],Math.max(0,hp-2));
  assert.equal(rules.settle(g),null);
 }
});

test('正式题库每个年级学科均能供双人四种答案组合',()=>{
 const bank=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../04_配置/游戏配置/question-bank.json'),'utf8')).questions;
 const groups=new Map();
 for(const q of bank){
  const key=q.grade+'-'+q.subject;
  if(!groups.has(key))groups.set(key,[]);
  if(Array.isArray(q.correct)&&Array.isArray(q.wrong)&&q.type!=='image'&&!q.stemImage&&!q.pic&&!q.optionImages&&!q.imageOnly&&
     [...q.correct,...q.wrong].every(v=>typeof v==='string'))groups.get(key).push(q);
 }
 for(const [key,items] of groups){
  assert.ok(items.length,key);
  const game=rules.create(items,items[0].grade,Math.random,2);
  for(const pool of game.pools)assert.ok(pool.length,key);
 }
});

test('1v1 开场在拳套进入角色高度前闪开，压扁与回收过程均不重叠',()=>{
 const ctx={clamp:x=>Math.min(1,Math.max(0,x)),mix:(a,b,t)=>a+(b-a)*t,
   step30:(ms,start,span)=>Math.min(1,Math.max(0,(ms-start)/span)),gloveScale:e=>.75+.75*e/5};
 for(const name of ['opening53','impact54','trialPose53']){
  const begin=source.indexOf('function '+name+'(');
  vm.runInNewContext(source.slice(begin,source.indexOf('\n}',begin)+2),ctx);
 }
 for(const moving of [true,false]){
  for(let ms=3920;ms<=5140;ms++){
   const {birds,arms}=ctx.opening53(ms,moving,2);
   arms.forEach((arm,k)=>{
    if(arm.local<380||arm.local>=1440)return;
    const i=1-k,b=birds[i],x=[495,1425][i]+b.dx;
    const pose=ctx.trialPose53(k,arm,moving);
    if(80+pose.dy+pose.gh<675-b.dy)return;
    const edge=pose.from+pose.dx+pose.gw*(k?88/173:-105/209);
    assert.ok((k?x-edge:edge-x)>124,'落拳重叠 '+ms+'ms 席位 '+i);
   });
  }
  assert.ok(ctx.opening53(5400,moving,2).birds.every(b=>b.dx===0&&b.dy===0));
 }
 assert.deepEqual(Array.from(ctx.opening53(4500,true,4).birds,b=>b.dx),[-80,68,-68,80]);
});
