'use strict';
// 针对真实游戏对象方法，验证撞击与统一下落状态边界。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const runInNewContext = vm.runInNewContext;
const selectionIdle=vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/bird-sequences.js'),'utf8')+';BirdSequences');
selectionIdle.loadIdle=selectionIdle.loadJump=async()=>{};
test('选科四席待机沿用正式序列、动作缩放与脚底锚点',()=>{
  const window={},calls=[];
  const BirdSequences={...selectionIdle,frame(...args){calls.push(args);return {src:'next'};}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),{window,BirdSequences});
  assert.equal(BirdSequences.idleStart(2),'assets/characters/congcong-sequences/idle/frame_0000.png');
  for(let i=0;i<4;i++)for(const bh of [200,158,182]){
    const bird={src:BirdSequences.idleStart(i)};
    const host={startAt:12,place(el,x,y,w,h){
      assert.equal(el,bird);assert.equal(x,320);assert.equal(w,h);
      assert.ok(Math.abs(w-243.6*bh/200*[1,.93,.937,.782][i])<1e-6);
      assert.ok(Math.abs(y+w*selectionIdle.footRow(i,'idle')/256-963)<1e-6);
    }};
    const paint=()=>window.Page06Selection.prototype.paintIdle.call(host,{bird},i,{bh,x:320,foot:963},212);
    paint();assert.equal(bird.src,BirdSequences.idleStart(i));
    host.idleReady=true;paint();assert.equal(bird.src,'next');
    assert.deepEqual(calls.pop(),['idle',200,true,i]);
  }
});
test('登录提示图必须在呼吸容器内，背光与缩放仅在允许动态效果时播放',()=>{
  const read=file=>fs.readFileSync(path.resolve(__dirname,'../../03_代码/src',file),'utf8');
  assert.match(read('index.html'),/<button id="lakeStart" class="lake-start"[^>]*>\s*<span>\s*<img [^>]*campus-hint\.png/);
  const css=read('ui/lake-lobby.css');
  assert.match(css,/@media\s*\(prefers-reduced-motion:no-preference\)\s*\{\s*\.lake-start span\{animation:campusHintBreath[^}]+\}\s*\.lake-start span::before\{animation:campusHintGlow/);
});
test('首题前单帧瞬断只补失败帧，持续失败不误报就绪', async()=>{
  const js=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/bird-sequences.js'),'utf8');
  for(const persistent of [false,true]) {
    const counts=new Map(),target='assets/characters/naonao-sequences/success-up/frame_0000.png';
    class Image {set src(url){
      const n=(counts.get(url)||0)+1; counts.set(url,n);
      setImmediate(()=>url===target && (persistent||n===1)?this.onerror():this.onload());
    }}
    const birds=runInNewContext(js+'\n;BirdSequences',{Image,setTimeout,clearTimeout});
    await birds.loadOpening(1);
    if(persistent) await assert.rejects(birds.loadPlayers(1),/success-up/);
    else await birds.loadPlayers(1);
    assert.equal(counts.get(target),persistent?3:2);
    for(const [url,n] of counts) if(url!==target) assert.equal(n,1,url);
  }
});
vm.runInNewContext = (code, context = {}, ...args) => runInNewContext(code, {GameAudio:{effect(){},track(){},pause(){},resume(){},leave(){}}, Page07Streak:{load:async()=>{},reset(){},nextRound(){},answer(){},extraHold(){return 0},endAt(){return 0},clear(){},frame(){return null},drawSeat(){},finish(){}}, ...context}, ...args);
const source = fs.readFileSync(path.resolve(__dirname, '../../03_代码/src/index.html'), 'utf8').replace(/\r\n/g,'\n');

test('PAGE-07 V1.6 三态判定、素材和局内时钟动效', () => {
  const code=source.slice(source.indexOf('const CloseCue = (() => {'),source.indexOf('/* PAGE-07 撞箱'));
  const document={createElement:()=>({style:{},append(){}}),createTextNode:text=>({textContent:text})};
  const api=vm.runInNewContext(code+';CloseCue',{document});
  assert.equal(api.judge([], [false,true]),'none');
  assert.equal(api.judge([0,2], [true,true,true]),'complete');
  assert.equal(api.judge([0,2], [true,false,true]),'perfect');
  assert.equal(api.judge([0,2], [true,true,false]),'timeout');
  assert.equal(api.judge([1], []),'timeout');
  const host={style:{},children:[],replaceChildren(){this.children=[];},appendChild(e){this.children.push(e);},setAttribute(k,v){this[k]=v;}};
  for(const kind of ['perfect','timeout','none','complete']){
    let calls=0; const cue=api.show(host,kind,()=>{calls++;return .74;});
    assert.equal(calls,kind==='none'?1:0);
    for(const image of host.children.filter(e=>e.src))assert.ok(fs.existsSync(path.resolve(__dirname,'../../03_代码/src',image.src)));
    api.render(cue,0);assert.equal(+host.style.opacity,0);
    api.render(cue,800);assert.equal(+host.style.opacity,1);
    if(kind==='none') {assert.match(cue.parts.face.src,/face2\.png$/);api.render(cue,1000);assert.equal(calls,1);}
    if(kind==='timeout') assert.match(cue.parts.hand.style.transform,/rotate\(0deg\)/);
  }
  const next=api.show(host,'none',()=>.99);assert.match(next.parts.face.src,/face3\.png$/);
});

test('场景底图加载兼容已完成、异步完成及加载失败', async () => {
  const start = source.indexOf('let gameplayBackgroundLoading;');
  const end = source.indexOf("const blocksEl =", start);
  assert.ok(start >= 0 && end > start);
  const code = source.slice(start, end);
  for (const state of ['loaded', 'pending-success', 'failed', 'pending-failure']) {
    const image = {complete: state === 'loaded' || state === 'failed', naturalWidth: state === 'loaded' ? 100 : 0, src: 'scene.png'};
    const load = vm.runInNewContext(code + ';loadGameplayBackground', {SCENE_BACKGROUNDS: [image]});
    const result = load();
    if (state === 'pending-success') { image.naturalWidth = 100; image.onload(); }
    if (state === 'pending-failure') image.onerror();
    if (state === 'failed' || state === 'pending-failure') {
      await assert.rejects(result, /对局背景加载失败/);
    } else {
      await result;
    }
  }
});

test('新版冠军演出覆盖单冠和多种并列并正常结束',async()=>{
  const dir=path.resolve(__dirname,'../../03_代码/src');
  const script=['bird-sequences','award-frames'].map(n=>fs.readFileSync(path.join(dir,'ui/'+n+'.js'),'utf8')).join('\n')+'\n'+fs.readFileSync(path.join(dir,'ui/award-confetti.js'),'utf8')+'\n'+fs.readFileSync(path.join(dir,'ui/award-finale.js'),'utf8');
  const params=JSON.parse(fs.readFileSync(path.join(dir,'assets/ui/page-11/award-motion-v1.8.1.json'),'utf8'));
  for(const ids of [[1],[2],[3],[4],[1,2],[1,2,3],[1,2,3,4]]){
    const count=ids.length;
    let raf,completed=0,error,draws=[];
    class ImageMock{set src(v){this.url=v;this.complete=true;this.naturalWidth=100;queueMicrotask(()=>this.onload?.());}decode(){return Promise.resolve();}}
    const first=new Map();let clock=0,landings=0;
    const seen=new Map();
    let stageY;
    function record(im,...args){
      const url=im.url.split('?')[0];
      draws.push(url);
      if(!first.has(url))first.set(url,clock);
      if(url.endsWith('award-arena.webp')){
        const [x,y,w,h]=args;
        stageY=y+681*h/1080;
        if(count===1)assert.ok(x<=0 && y<=0 && x+w>=1920 && y+h>=1080);
      }
      const role=url.match(/(naonao|pipi|congcong|lele)-sequences\/victory\//)?.[1];
      const key={naonao:'win',pipi:'winPipi',congcong:'win3',lele:'win4'}[role];
      if(!key)return;
      const c=params.params[key];
      const [sx,sy,sw,sh,,dy,,height]=args;
      const f=Math.min(71,Math.floor(clock*24/1000));
      assert.equal(url,'../'+sandbox.paths[key][f]);
      assert.ok(Number.isInteger(f)&&f>=0&&f<c.count);
      if(!seen.has(key))seen.set(key,new Set());
      seen.get(key).add(f);
      const delta=stageY-(dy+height*(c.y[f]+1)/sh);
      const airborne=c.air.some(([start,end])=>start<f&&f<end);
      assert.ok(delta>=-0.01 && (airborne||delta<0.01),key+' sole at '+f);
    }
    const context=new Proxy({drawImage:record,ellipse(){landings++;},createRadialGradient(){return {addColorStop(){}};}},{get(t,k){return k in t?t[k]:()=>{};},set(t,k,v){t[k]=v;return true;}});
    const sandbox={setTimeout,clearTimeout,Image:ImageMock,fetch:async()=>({ok:true,json:async()=>params}),document:{hidden:false,addEventListener(){},removeEventListener(){}},window:{parent:{GameAudio:{effect(){}}}},requestAnimationFrame:fn=>(raf=fn,1),cancelAnimationFrame(){raf=null;},console};
    const bursts=[];let lastScale;context.scale=(x,y)=>{lastScale=[x,y];};
    sandbox.recordBurst=(age,front)=>bursts.push({age,front,clock,scale:lastScale});
    const api=vm.runInNewContext(script.replace('drawAwardConfetti(g,age,front,0,true);','recordBurst(age,front);drawAwardConfetti(g,age,front,0,true);')+';AwardFinale',sandbox);
    sandbox.paths=Object.fromEntries(['win','winPipi','win3','win4'].map((k,i)=>[k,selectionIdle.urls('victory',i)]));
    const players=Array.from({length:4},(_,i)=>({id:i+1,score:100}));
    api.start({getContext:()=>context},{winners:players.filter(p=>ids.includes(p.id)),clappers:players.filter(p=>!ids.includes(p.id))},null,null,()=>completed++,e=>error=e);
    await new Promise(resolve=>setImmediate(resolve));
    for(let t=0;t<9000&&raf;t+=25){const next=raf;raf=null;clock=t;next(t);}
    assert.equal(error,undefined);assert.equal(completed,1);
    const firstAt=key=>first.get('../assets/ui/page-11/award-'+key+'.png');
    const title=firstAt(count===1?'pennant':'tieTitle'),avatar=firstAt('stripBlue'),digits=firstAt('digits2');
    assert.ok(Math.abs(avatar-title-130)<=25 && Math.abs(digits-title-280)<=25);
    assert.ok(landings>0);
    assert.equal(bursts[0].clock,2975);
    for(const burst of bursts)assert.deepEqual(burst.scale,[1.32,800/600]);
    assert.equal(bursts.filter(b=>b.clock===2975).length,2*count);
    assert.ok(bursts.every(b=>b.age>=0&&b.age<2760&&Math.abs(b.age-(b.clock-71000/24))<.001));
    for(const [i,key] of ['win','winPipi','win3','win4'].entries())assert.equal(seen.has(key),ids.includes(i+1));
    for(const frames of seen.values())assert.equal(frames.size,72);
    if(count===4)assert.equal(draws.some(v=>v.includes('cheer18_')),false);
    else assert.ok(draws.some(v=>v.endsWith('award-cheer18_'+(4-count)+'.png')));
  }
});

test('六个年级逐一切换，始终保留四张完整卡片与一个选中项',()=>{
  const ui=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  const lobby=vm.runInNewContext(ui+';LakeLobby',{matchMedia:()=>({matches:false})});
  const cards=Array.from({length:6},()=>({style:{setProperty(k,v){this[k]=v;}},setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];}}));
  for(const i of [0,1,2,3,4,5,2,0]){
    lobby.focus({querySelectorAll:()=>cards},'grade',i,false);
    const visible=cards.filter(c=>!c.hidden);
    assert.equal(visible.length,4);assert.ok(visible.includes(cards[i]));
    assert.equal(cards.filter(c=>c['aria-checked']==='true').length,1);
    const edges=visible.map(card=>{
      const focus=card===cards[i];
      const left=parseFloat(card.style['--grade-x'])+(focus?0:6);
      return {left,right:left+(focus?527:249)};
    });
    assert.equal(edges[0].left,197);
    assert.equal(1920-edges[3].right,197);
    for(let j=1;j<4;j++)assert.equal(edges[j].left-edges[j-1].right,84);
  }
});

test('V2.9 图文同箱，题匣、木箱与题干由游戏时钟分段推进',async()=>{
  const block=source.slice(source.indexOf('const Wonder = (() => {'),source.indexOf('\n/* ============================================================\n   游戏主对象'));
  const nodes={},urls=[];
  const api=vm.runInNewContext(block+';Wonder',{$:id=>nodes[id]??={style:{},getContext:()=>({})},Image:class{set src(url){urls.push(url);this.onload();}}});
  await api.load();assert.equal(new Set(urls).size,21);
  for(const url of urls){assert.match(url,/question\/v2-|quiz29\//);assert.ok(fs.existsSync(path.resolve(__dirname,'../../03_代码/src',url)));}
  for(const image of [true,false]){const {w,h}=api.size(image);assert.equal(w*1.5,266);assert.equal(h*1.5,185);assert.equal(518/1.5+h/2,407);}
  const el={style:{}},g={blocks:[{el}],drawerStart:100,drawerDuration:360};
  api.reveal(g,100);assert.equal(nodes.quizPaper.style.transform,'translateY(-180px)');
  api.reveal(g,154);assert.equal(el.style.opacity,'0');
  api.reveal(g,160);assert.ok(+el.style.opacity>0);assert.equal(nodes.qStem.style.opacity,'0');
  api.reveal(g,460);assert.equal(+el.style.opacity,1);assert.equal(+nodes.qStem.style.opacity,1);
});

test('年级月份窗口覆盖跨年、学前、旧题和科目限制',()=>{
  const section=source.slice(source.indexOf('function teachingWindow('),source.indexOf('/* ============================================================\n   公平性分配模块'));
  const questions=[
    {grade:4,month:1,subject:'math',correct:['a']},
    {grade:4,month:12,subject:'math',correct:['a']},
    {grade:4,subject:'math',correct:['a']},
    {grade:5,month:9,subject:'math',correct:['a']},
    {grade:5,month:8,subject:'math',correct:['a']},
    {grade:5,month:12,subject:'science',correct:['a']},
    {grade:0,month:8,subject:'math',correct:['a']}
  ];
  const api=vm.runInNewContext(section+';({teachingWindow,Filter})',{BANK:questions,SUBJECTS:{math:{grades:[1,2,3,4,5,6]},science:{grades:[1,2,3,4,5,6]}}});
  const w=api.teachingWindow(5,12);assert.deepEqual([...w.get(4)].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);assert.deepEqual([...w.get(5)].sort((a,b)=>a-b),[9,10,11,12]);
  const april=api.teachingWindow(5,4);assert.deepEqual([...april.get(4)].sort((a,b)=>a-b),[5,6,7,8]);assert.deepEqual([...april.get(5)].sort((a,b)=>a-b),[1,2,3,4,9,10,11,12]);
  assert.ok(api.teachingWindow(1,12).get(0).has(8));
  const f=api.Filter;f.subjects=new Set(['math']);f.beginWindow(5,new Date(2026,11,16));
  assert.deepEqual(Array.from(f.pool(),q=>questions.indexOf(q)),[0,2,3]);
  assert.deepEqual(Array.from(f.poolForC(1),q=>questions.indexOf(q)),[0,2,3]);
  assert.equal(f.monthWindow.get(5).has(1),false);
  f.beginWindow(1,new Date(2026,11,16));assert.ok(f.pool().includes(questions[6]));
  assert.match(source,/Filter\.beginWindow\(config\.grade\)/);
  assert.match(source,/showDebug \? ' · ' \+ \(q\.month == null \? '未知'/);
});

test('题数和人数选中切换保留底图且不做透明交叉淡化',()=>{
  const css=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.css'),'utf8');
  assert.match(css,/\.lake-count-card>\.lake-idle\{opacity:1!important;transition:none\}/);
  assert.match(css,/\.lake-count-card>\.lake-focused\{transition:none\}/);
});

test('准备剪影地址相对页面解析而非样式表',()=>{
  const ui=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  const lobby=vm.runInNewContext(ui+';LakeLobby',{matchMedia:()=>({matches:false}),URL,document:{baseURI:'https://example.test/wittybird/'},GameAssets:{lobby:p=>'./assets/ui/page-01/'+p+'.png',character:i=>'./assets/shared/characters/character-'+i+'.png'}});
  const html=lobby.ready(false,2);
  assert.match(html,/--pose-image:url\('https:\/\/example\.test\/wittybird\/assets\/ui\/page-01\/ready\/ready-gesture-bird-1\.png'\)/);
});

test('错题回顾替代冲顶并按四入口顺序导航',()=>{
  const ui=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  const lobby=vm.runInNewContext(ui+';LakeLobby',{matchMedia:()=>({matches:false})});
  const html=lobby.home([{name:'错题回顾',fixedPlayers:1},{name:'知识抢答',minPlayers:2},{name:'升学挑战',fixedPlayers:1},{name:'组队竞答',fixedPlayers:4,theme:'team'}]);
  assert.deepEqual([...html.matchAll(/class="campus-people">([^<]+)/g)].map(m=>m[1]),['2人 / 4人','2～4人','1人','1人']);
  assert.match(html,/lake-review-count/);assert.match(html,/bookmark/);
  assert.deepEqual([...html.matchAll(/data-action="mode" data-index="(\d)" data-mode="[^"]+" style="--x:(\d+)px/g)].map(m=>[+m[1],+m[2]]),[[3,270],[1,730],[2,1190],[0,1650]]);
  assert.doesNotMatch(html,/答题冲顶/);assert.match(html,/错题回顾/);
  const indices=vm.runInNewContext(source.match(/const HOME_MODE_INDICES = \[[^\]]+\]/)[0]+';HOME_MODE_INDICES');
  const move=vm.runInNewContext(`({${method('move')}})`,{HOME_MODE_INDICES:indices}).move;
  const state={page:'home',mode:1,highlight(){}};
  move.call(state,-1);assert.equal(state.mode,3);
  move.call(state,1);assert.equal(state.mode,1);
  move.call(state,1);assert.equal(state.mode,2);
  move.call(state,1);assert.equal(state.mode,0);
  move.call(state,-1);assert.equal(state.mode,2);
});

test('错题数两态同步及异常值保护',()=>{
  const ui=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  const lobby=vm.runInNewContext(ui+';LakeLobby',{matchMedia:()=>({matches:false}),requestAnimationFrame:()=>{},document:{createElement:()=>({})}});
  const badgeText={}, number={}, badge={setAttribute(k,v){this[k]=v}}, marks=['idle','focused'].map(p=>({classList:{contains:v=>v===p},replaceChildren(){this.child=null},append(c){this.child=c}}));
  const seat={dataset:{},setAttribute(k,v){this[k]=v},querySelector(s){return {' .unused':null,'.lake-review-count b':badgeText,'.campus-review-number span':number,'.lake-review-count':badge}[s]},querySelectorAll:()=>marks};
  const screen={querySelector:()=>seat};
  for(const count of [12,0,1,10,123,0]){
    assert.equal(lobby.setReviewCount(screen,count),true);
    assert.equal(badgeText.textContent,count?`-${count}`:'0');assert.equal(number.textContent,badgeText.textContent);
    assert.equal(seat.dataset.reviewState,count?'pending':'clear');
    assert.ok(marks.every(m=>m.child.src.includes(count?'cross':'check')));
  }
  assert.equal(lobby.setReviewCount(screen,-1),false);assert.equal(number.textContent,'0');
  assert.equal(lobby.setReviewCount(screen,NaN),false);assert.equal(number.textContent,'0');
});

test('知识抢答只采集撞错和正确位未跳',()=>{
  const events=[], element={classList:{add(){},remove(){},toggle(){}},parentElement:{classList:{toggle(){}}},appendChild(){},style:{}};
  const context={QUIZ_MODE:1,window:{reviewDB:()=>({collect:e=>events.push(e)})},CFG:{SCORE_RIGHT:10,SCORE_WRONG:-5,FINAL_MULT:2},$:()=>element,document:{createElement:()=>({style:{},remove(){}})},GameAssets:{question:()=>''},Wonder:{start(){},landingMs:()=>0},Sfx:{right(){},wrong(){},combo(){},stopTimerLoop(){}},Math};
  const methods=vm.runInNewContext(`({${method('applyAnswer')},${method('settle')}})`,context);
  const g={...methods,P:3,reviewPlayers:[1,2,3],state:'DROP',gameMode:1,q:{id:123},answered:[true,false,false],jumpAt:[0,0,0],blocks:[{el:element,val:'错',isCorrect:false},{el:element,val:'对',isCorrect:true},{el:element,val:'错2',isCorrect:false}],sadIdle:[false,false,false],sadIdleAt:[0,0,0],moods:['idle','idle','idle'],iconAt:[0,0,0],iconMood:['','',''],combo:[0,0,0],correctGot:[0,0,0],scores:[0,0,0],correctPos:[1],revealed:true,comboMult:()=>1,isSprint:()=>false,gameNow:()=>1000,gameTimeout(){},playerX:()=>0};
  g.applyAnswer(0,false);g.settle();
  assert.deepEqual(events.map(e=>[e.player,e.question,e.outcome,e.options[0]]),[[1,123,'wrong','错'],[2,123,'unanswered','对']]);
});

test('失落待机按席位保留并在下一次作答后更新',()=>{
  const calls=[];
  const context={QUIZ_MODE:1, CFG:{}, BirdSequences:{grounded:()=>661.6,frame:(action,elapsed,loop,i)=>{calls.push({action,elapsed,loop,i});return {}}}, Wonder:{displayBird:()=>null},ctx:{drawImage(){}},Math};
  const draw=vm.runInNewContext(`({${method('drawAnimal')}})`,context).drawAnimal;
  const game={state:'DROP',gameMode:1,answered:[false,false],jumpAt:[-9999,-9999],blocks:[{},{}],sadIdle:[true,false],sadIdleAt:[1000,0],playerX:()=>0};
  draw.call(game,0,1200);draw.call(game,1,1200);
  assert.equal(calls[0].action,'sad-idle');assert.equal(calls[0].loop,true);assert.equal(calls[0].elapsed,200);
  assert.equal(calls[1].action,'idle');
  game.sadIdle[0]=false;draw.call(game,0,1300);assert.equal(calls[2].action,'idle');
  assert.match(source,/this\.sadIdle\[idx\] = !correct/);
  assert.match(source,/this\.sadIdle = Array\(this\.P\)\.fill\(false\)/);
});

test('真实答题状态在换题、再次失败和答对后按席位更新',()=>{
  const calls=[],element={classList:{add(){},remove(){},toggle(){}},parentElement:{classList:{toggle(){}}},appendChild(){},style:{}};
  const context={QUIZ_MODE:1,CFG:{SCORE_RIGHT:10,SCORE_WRONG:-5,FINAL_MULT:2},$:()=>element,document:{createElement:()=>({style:{},remove(){}})},GameAssets:{question:()=>''},Wonder:{start(){},displayBird:()=>null},Sfx:{right(){},wrong(){},combo(){}},BirdSequences:{grounded:()=>661.6,frame:(action,elapsed,loop,i)=>(calls.push({action,elapsed,loop,i}),{})},ctx:{drawImage(){}},Math};
  const methods=vm.runInNewContext(`({${method('applyAnswer')},${method('drawAnimal')}})`,context);
  let now=1033;const game={...methods,P:2,state:'DROP',gameMode:1,answered:[true,false],jumpAt:[1000,-9999],blocks:[{el:element},{el:element}],sadIdle:[false,false],sadIdleAt:[0,0],moods:['idle','idle'],iconAt:[0,0],iconMood:['',''],combo:[0,0],correctGot:[0,0],scores:[0,0],comboMult:()=>1,isSprint:()=>false,gameNow:()=>now,gameTimeout(){},playerX:()=>0};
  game.applyAnswer(0,false);assert.equal(game.sadIdle[0],true);assert.equal(game.sadIdleAt[0],3000);assert.equal(game.sadIdle[1],false);
  game.answered=[false,false];now=4200;game.drawAnimal(0,now);game.drawAnimal(1,now);assert.equal(calls[0].action,'sad-idle');assert.equal(calls[0].elapsed,1200);assert.equal(calls[1].action,'idle');
  game.jumpAt[0]=5000;now=5033;game.applyAnswer(0,false);assert.equal(game.sadIdleAt[0],7000);now=7300;game.drawAnimal(0,now);assert.equal(calls[2].elapsed,300);
  game.jumpAt[0]=8000;now=8033;game.applyAnswer(0,true);game.drawAnimal(0,now);assert.equal(calls[3].action,'idle');assert.equal(game.sadIdle[1],false);
});

test('结算总榜 V3.9.8 无字按钮底板与动态文字',()=>{
  const html=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/quiz-settlement.html'),'utf8');
  assert.match(html,/\.rank-board \.actions\{inset:909px 0 auto;display:block;height:148px/);
  assert.match(html,/\[data-action='again'\]\{left:987px;width:368px\}/);
  assert.match(html,/\[data-action='back'\]\{left:595px;width:368px\}/);
  new Function(html.split('<script id="view">')[1].split('</script>')[0]);
  const layout=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/assets/ui/page-11/rank398/layout.js'),'utf8');
  const markup=new Function(layout+'\nconst score=String;'+html.slice(html.indexOf('function playerCameraMarkup('),html.indexOf('function playBoardBirds('))+html.slice(html.indexOf('function boardMarkup('),html.indexOf('const BOARD_BEAT'))+';return boardMarkup')();
  for(const scores of [[60],[85,120,60,-10],[0,0],[20,20,10],[-5,-10,-15,-20],[50,50,30,10]]){
    const rows=scores.map((score,i)=>({score,id:i+1,rank:1+scores.filter(n=>n>score).length})).sort((a,b)=>b.score-a.score);
    const out=markup({rows});
    assert.equal(out.split('--h:258px').length-1,rows.length);
    assert.equal(out.split('本局成绩字标.png').length,2);
    for(const p of rows){
      const card=out.split(`data-player="${p.id}"`)[1].split('</li>')[0];
      assert.ok(card.includes(`第${p.rank}名领奖台.png`));
      assert.ok(card.includes(`left:${766+(p.id-1-(rows.length-1)/2)*402}px`));
      assert.ok(card.includes(`<b>${p.score}</b>`));
      if(!p.score)assert.ok(!card.includes('rank-flower'));
      if(p.score<0)assert.ok(card.includes('负分'));
    }
  }
  assert.match(html,/操作键·常态\.png/);
  assert.match(html,/操作键·聚焦\.png/);
  assert.match(html,/disabled>返回主界面</);
  assert.doesNotMatch(html,/sports-title\.png|sports-clean\.png/);
  assert.doesNotMatch(html,/btn0\.webp|btn1\.webp/);
  assert.doesNotMatch(html,/\.rank-board \.actions [^{]*\{[^}]*scale\(1\.075\)/);
  assert.match(html,/btn\.onfocus=\(\)=>choose\(btn\)/);
  assert.match(html,/const again=nav\.querySelector\('\[data-action="again"\]'\);choose\(again\);again\.focus/);
  assert.match(html,/ArrowLeft'\?'\[data-action="back"\]':'\[data-action="again"\]'/);
  assert.match(html,/playBoardBirds\(layer\.firstElementChild\)/);
});

test('总榜直接绘制本局缓存：名次不改变角色、单帧失败保留画面、离场停止',async()=>{
  const dir=path.resolve(__dirname,'../../03_代码/src/ui');
  const html=fs.readFileSync(path.join(dir,'quiz-settlement.html'),'utf8');
  const play=html.slice(html.indexOf('function playBoardBirds('),html.indexOf('function boardMarkup('));
  // 画布大于头像容器，必须以容器底部定位，避免网格最小行高把角色压到花牌上。
  assert.ok(html.includes(`top:var(--foot);height:var(--h)`));
  assert.ok(html.includes(`--h:${'${m.roleH}'}px`));
  const host=source.match(/window\.quizBoardMetrics = [\s\S]*?\n\};/)[0]+'\n'+source.match(/window\.quizBoardFrame = [\s\S]*?\n\};/)[0];
  let loads=0,raf;
  class Image { set src(url){loads++;this.url=url;this.naturalWidth=256;this.complete=true;queueMicrotask(()=>this.onload());} }
  const parent={},Game={P:4,state:'RESULT'};
  const api=vm.runInNewContext(fs.readFileSync(path.join(dir,'bird-sequences.js'),'utf8')+'\n'+host+'\nBirdSequences',{Image,window:parent,Game,setTimeout,clearTimeout});
  await api.loadOpening(4);assert.equal(loads,378);
  for(let id=1;id<=4;id++)for(const action of ['entrance','idle']){
    const metrics=parent.quizBoardMetrics(id,action);
    assert.ok(metrics.scale>0 && metrics.scale<=1);
    assert.ok(metrics.foot>0 && metrics.foot<=256);
  }
  const cards=[2,4,1,3].map(id=>({dataset:{player:id},querySelector(){return {className:'rank-card-bird',replaceWith:canvas=>this.canvas=canvas};}}));
  const root={isConnected:true,querySelectorAll:()=>cards};
  const context={parent,window:{},performance:{now:()=>0},console:{warn(){}},reduce:false,requestAnimationFrame:fn=>raf=fn,
    document:{createElement:()=>({style:{},setAttribute(){},getContext(){return {drawImage:(img,...args)=>{this.url=img.url;this.drawArgs=args;}};}})}};
  const frame=parent.quizBoardFrame;
  parent.quizBoardFrame=(id,t)=>{if(id===4&&t===0&&!cards[1].canvas)return null;if(id===1&&t===42)throw Error('missing');return frame(id,t);};
  vm.runInNewContext(play+';playBoardBirds',context)(root);
  assert.ok(!cards[1].canvas);assert.match(cards[0].canvas.url,/pipi-sequences\/entrance\/frame_0000/);
  raf(42);assert.match(cards[2].canvas.url,/naonao-sequences\/entrance\/frame_0000/);
  assert.match(cards[1].canvas.url,/lele-sequences\/entrance\/frame_0001/);
  raf(2999);for(const c of cards){
    assert.match(c.canvas.url,/entrance\/frame_0071/);
    const id=Number(c.dataset.player), {scale,foot}=parent.quizBoardMetrics(id,'entrance');
    assert.ok(Math.abs(c.canvas.drawArgs[2]-256*scale)<1e-7);
    assert.ok(Math.abs(c.canvas.drawArgs[1]+foot*scale-320)<1e-7);
  }
  raf(3000);for(const c of cards)assert.match(c.canvas.url,/idle\/frame_0000/);
  raf(4000);for(const [i,n] of [0,24,24,24].entries())assert.ok(cards[i].canvas.url.endsWith(`idle/frame_${String(n).padStart(4,'0')}.png`));
  for(const ms of [6000,9000,12000,18000]){
    raf(ms);
    for(const [i,id] of [2,4,1,3].entries()){
      const n=((ms-3000)*24/1000)%[26,24,34,26][id-1];
      assert.ok(cards[i].canvas.url.endsWith('idle/frame_'+String(n).padStart(4,'0')+'.png'));
    }
  }
  assert.equal(loads,378);const next=raf;root.isConnected=false;raf=null;next(4100);assert.equal(raf,null);
  Game.state='MENU';assert.equal(frame(1,0),null);
});

test('结算同分占位、冠军队列固定并播放完才上榜',()=>{
  // 直接执行正式结算页的状态机，定时器由测试控制。
  const html=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/quiz-settlement.html'),'utf8');
  const core=html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
  const api=vm.runInNewContext(core+';({rankPlayers,createFlow})');
  let pending=[],states=[],callbacks=[],randomCalls=0;
  const flow=api.createFlow({emit:s=>states.push(s),playRound:(s,done)=>callbacks.push({s,done}),wait:(fn)=>{pending.push(fn);return fn},clear:()=>{},rng:()=>{randomCalls++;return 0}});
  flow.startOfficial([{id:1,score:100},{id:2,score:100},{id:3,score:30},{id:4,score:0}]);
  assert.deepEqual(Array.from(flow.state().rows,p=>p.rank),[1,1,3,4]);
  assert.equal(randomCalls,1);assert.equal(flow.state().phase,'show');
  assert.equal(callbacks[0].s.champion.id,2);assert.equal(callbacks[0].s.winners.length,2);callbacks[0].done();pending.shift()();
  assert.equal(callbacks.length,1);
  assert.equal(flow.state().phase,'board');assert.equal(flow.state().enabled,false);
  pending.shift()();assert.equal(flow.state().enabled,true);assert.equal(randomCalls,1);
});
test('失败庆祝小窗统一半身裁剪，聪聪乐乐使用各自图集',()=>{
  const html=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/quiz-settlement.html'),'utf8');
  assert.match(html,/\.finale-clap-media\{[^}]*clip-path:inset\(-110px -6px 0\)/);
  assert.match(html,/\.reel:is\(\[data-reel="clap3"\],\[data-reel="clap4"\]\)\{[^}]*top:-70px;[^}]*scale\(1\.3\)/);
  assert.match(html,/\[\[3,'congcong'\],\[4,'lele'\]\]/);
  assert.match(html,/\['applause','clap'\]/);
});

test('四色庆祝逐帧地面和台面缩放保持有效',()=>{
  const html=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/quiz-settlement.html'),'utf8');
  const motion=html.slice(html.indexOf('const WIN_MOTION='),html.indexOf('const INFO_REVEAL='));
  const ground=html.slice(html.indexOf('function makeNaonaoGroundAxis('),html.indexOf('function paintVictoryGround('));
  const api=vm.runInNewContext('const ease01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};\n'+motion+'\n'+ground+'\n;({WIN_MOTION,nearGroundShadow,victoryCameraAt})');
  for(const name of ['win','winPipi','win3','win4']){
    assert.equal(api.WIN_MOTION[name].soleY.length,72);
    for(let frame=0;frame<72;frame++){
      const ground=api.nearGroundShadow(frame,name),scale=api.victoryCameraAt(name)(frame);
      for(const v of [ground.groundX,ground.groundY,ground.scale,ground.opacity,scale])assert.ok(Number.isFinite(v),`${name} F${frame}`);
      assert.ok(scale>=1&&scale<1.25,`${name} F${frame} scale`);
    }
  }
  assert.ok(api.nearGroundShadow(62,'win4').groundY>1003.845-(512-357)*1.05);
  assert.ok(html.includes("AwardFrames.create()"));
});

test('结算覆盖不同人数、全零并列与单冠军',()=>{
  const html=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/quiz-settlement.html'),'utf8');
  const core=html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
  const {createFlow}=vm.runInNewContext(core+';({createFlow})');
  for(const scores of [[0,0],[90,20,0],[0,0,0,0]]){
    const pending=[],played=[];
    const flow=createFlow({emit:()=>{},playRound:(s,done)=>played.push({id:s.champion.id,done}),wait:fn=>{pending.push(fn);return fn},clear:()=>{},rng:()=>0});
    flow.startOfficial(scores.map((score,i)=>({id:i+1,score})));
    const expected=scores.filter(n=>n===Math.max(...scores)).length;
    assert.equal(flow.state().phase,'show');assert.equal(flow.state().winners.length,expected);played[0].done();pending.shift()();
    assert.equal(played.length,1);
    assert.equal(flow.state().phase,'board');pending.shift()();assert.equal(flow.state().enabled,true);
  }
});
test('准备模拟完成与撤销时不误进选科',()=>{
  const timers=[],cleared=new Set();
  const context={QUIZ_MODE:1,setTimeout:(fn,ms)=>{const t={fn,ms};timers.push(t);return t},clearTimeout:t=>cleared.add(t)};
  const prepare=vm.runInNewContext(`({${method('prepare')}}).prepare`,context);
  let started=0;const lobby={prepare,ready:new Set(),recognized:new Set(),readyTimers:new Map(),config:()=>({players:2}),page:'setup',current:()=> 'ready',mode:1,replay:false,updateReady(){},beginSubjects(){started++}};
  lobby.prepare(0);assert.equal(timers[0].ms,1180);timers[0].fn();assert.equal(lobby.ready.size,1);
  lobby.prepare(1);timers[1].fn();assert.equal(timers[2].ms,180);lobby.prepare(1);assert.ok(cleared.has(timers[2]));timers[2].fn();assert.equal(started,0);
  lobby.prepare(1);timers[3].fn();timers[4].fn();assert.equal(started,1);
});

function method(name) {
  const start = source.indexOf(`  ${name}(`);
  const end = source.indexOf('\n  },', start);
  if (start < 0 || end < 0) throw Error(`未找到方法 ${name}`);
  return source.slice(start, end + 4);
}
function create(audio) {
  let now = 10000; const timers = [];
  const element = {classList:{remove(){}}, querySelector(){return {};}, hidden:true};
  const context = {performance:{now:()=>now}, QUIZ_MODE:1, Wonder:{winDropMs:800,impactMs:1000/30,landingMs:correct=>correct?2300:1430}, CFG:{ANSWER_MS:6000,IMPACT_MS:450,BIRD_IMPACT:{success:300,fail:300}}, Sfx:{jump(){},stopTimerLoop(){}}, setTimeout:(fn,ms)=>timers.push({fn,ms}), $:()=>element, GameAssets:{question:()=>''}, BirdSequences:{settleAt:(end,ends)=>Math.max(end+3000,...ends)}};
  if (audio) context.GameAudio = audio;
  const methods = vm.runInNewContext(`({${method('onJump')},${method('settle')}})`, context);
  const blocks = [true,false,true].map(isCorrect=>({isCorrect,el:{classList:{remove(){}}}}));
  const calls=[];
  const game = {...methods, gameNow:()=>now, gameTimeout:(fn,ms)=>timers.push({fn,ms}), P:3, state:'DROP', round:0, answered:[false,false,false], jumpAt:[-9999,-9999,-9999], blocks, correctPos:[0,2], moods:['idle','idle','idle'], revealed:true, applyAnswer:(i,c)=>calls.push([i,c])};
  return {game,timers,calls,setNow:n=>{now=n;}};
}
test('三答案题按正确位数进入特征轮，四人全对不选三答案',()=>{
  // 直接执行真实抽题方法，覆盖二、三、四个正确位的边界。
  const three={stem:'三答案',type:'feature',correct:['太','天','木'],wrong:['人','小'],knowledge:'测试'};
  const four={stem:'四答案',type:'feature',correct:['甲','乙','丙','丁'],wrong:['戊','己'],knowledge:'测试'};
  const pool=[three,four];
  const context={Filter:{poolForC:()=>pool,pool:()=>pool},CFG:{REPEAT_GAP:2},console,Math};
  const draw=vm.runInNewContext(`({${method('drawQuestion')}}).drawQuestion`,context);
  for(const c of [2,3,4]){
    const found=new Set();
    for(let i=0;i<100;i++) found.add(draw.call({usedQ:new Set(),kpUse:{}},c,1,true).stem);
    if(c<4) assert.ok(found.has('三答案'));
    else assert.deepEqual([...found],['四答案']);
  }
});

test('暂停冻结局内定时器和时钟，恢复剩余时间，退出取消旧回调',()=>{
  let now=1000, next=0; const queue=new Map(), nodes={};
  const audio={paused:false,pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}};
  const anim={playState:'running',pause(){this.playState='paused'},play(){this.playState='running'},cancel(){this.playState='idle'}};
  const el=id=>nodes[id] ||= {hidden:true,focus(){},querySelector:()=>el('title'),getAnimations:()=>[anim]};
  const context={performance:{now:()=>now},setTimeout:(fn,ms)=>{const id=++next;queue.set(id,{fn,ms});return id},clearTimeout:id=>queue.delete(id),$:el,Sfx:{getTimerEl:()=>audio,ac:null}};
  context.PausePanel=vm.runInNewContext(source.slice(source.indexOf('const PausePanel ='),source.indexOf('window.teamPausePanel='))+';PausePanel',context);
  const names=['gameNow','gameTimeout','armGameTimer','clearGameTimer','clearGameTimers','pauseGame','resumeGame','discardPause','stopQuestionVoice'];
  const methods=vm.runInNewContext(`({${names.map(method).join(',')}})`,context);
  const g={...methods,paused:false,pauseOffset:0,gameTimers:new Set(),state:'DROP'};
  let hits=0;g.gameTimeout(()=>hits++,300);now=1100;g.pauseGame();assert.equal(el('pauseMenu').hidden,false);assert.equal(queue.size,0);assert.equal(g.gameNow(),1100);assert.equal(audio.paused,true);assert.equal(anim.playState,'paused');
  now=5100;g.resumeGame();assert.equal(el('pauseMenu').hidden,true);assert.equal(g.gameNow(),1100);assert.equal([...queue.values()][0].ms,200);assert.equal(audio.paused,false);
  now=5150;g.pauseGame();now=6150;g.resumeGame();assert.equal([...queue.values()][0].ms,150);
  const [timerId, timer]=[...queue.entries()][0];queue.delete(timerId);timer.fn();assert.equal(hits,1);
  g.gameTimeout(()=>hits++,100);g.pauseGame();g.discardPause();assert.equal(queue.size,0);assert.equal(g.gameTimers.size,0);assert.equal(hits,1);
  for(const state of ['MENU','RESULT','LOADING']){g.state=state;g.pauseGame();assert.equal(g.paused,false)}
});

test('读题完整下载后展示，失败超时及旧题回调安全处理',async()=>{
  // 使用受控网络、时钟和音频事件检查正式方法的协作。
  const audios=[],requests=[],timeouts=[],nodes={},cfg={QUESTION_VOICE:true,QUESTION_VOICE_TIMEOUT:8000};
  class AudioMock { constructor(){this.events={};this.paused=true;this.plays=0;audios.push(this)} addEventListener(n,f){this.events[n]=f} play(){this.plays++;this.paused=false;return Promise.resolve()} pause(){this.paused=true} removeAttribute(){this.src=''} load(){} }
  const el=()=>({style:{},classList:{add(){},remove(){}},offsetWidth:1});
  let ticks=0;
  const context={window:{questionVoiceFile:id=>['101001001','201001001'].includes(String(id))?'V87c350a348216ed19b5d8c09.ogg':'fallback-answer.ogg'},CFG:cfg,QUIZ_MODE:1,Lobby:{config:()=>({voice:true})},GameAudio:{voice(){},effect(){}},Audio:AudioMock,AbortController,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},fetch:(url)=>new Promise((resolve,reject)=>requests.push({url,resolve,reject})),setTimeout:fn=>(timeouts.push(fn),timeouts.length),clearTimeout(){},$:id=>nodes[id]||=el(),matchMedia:()=>({matches:false}),Sfx:{startTimerLoop(){ticks++}}};
  const methods=vm.runInNewContext(`({${method('prepareQuestionVoice')},${method('stopQuestionVoice')},${method('finishQuestionVoice')},${method('startQuestionCountdown')},${method('beginQuestionReveal')}})`,context);
  const timers=[],g={...methods,q:{id:101001001},blocks:[{el:el()}],P:1,clearGameTimer(){},gameTimeout(fn){timers.push(fn)},gameNow:()=>42};
  g.prepareQuestionVoice();assert.equal(requests[0].url,'assets/shared/audio/questions/V87c350a348216ed19b5d8c09.ogg');g.beginQuestionReveal();
  assert.equal(nodes.quizWindow.style.visibility,'hidden');assert.equal(g.blocks[0].el.style.visibility,'hidden');assert.equal(timers.length,0);
  requests[0].resolve({ok:true,blob:async()=>({})});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(g.voiceReady,false);audios[0].events.canplaythrough();assert.equal(g.voiceReady,'ready');assert.equal(g.blocks[0].el.style.visibility,'');assert.equal(audios[0].plays,1);assert.equal(ticks,0);
  timers.shift()();assert.equal(g.state,'DROP');assert.equal(g.dropStart,null);assert.equal(ticks,0);g.paused=true;audios[0].events.ended();assert.equal(g.dropStart,null);assert.equal(g.voiceCountdownPending,true);g.paused=false;g.startQuestionCountdown();assert.equal(g.dropStart,42);assert.equal(ticks,1);audios[0].events.ended();assert.equal(ticks,1);
  g.stopQuestionVoice();g.q.id=201001001;g.prepareQuestionVoice();assert.equal(requests[1].url,'assets/shared/audio/questions/V87c350a348216ed19b5d8c09.ogg');g.beginQuestionReveal();g.paused=true;timeouts[1]();assert.equal(g.voiceReady,'failed');assert.equal(g.voiceRevealPending,true);g.paused=false;g.beginQuestionReveal();assert.equal(audios[1].plays,0);
  g.stopQuestionVoice();g.q.id=101001001;g.prepareQuestionVoice();g.beginQuestionReveal();const old=audios[2];g.stopQuestionVoice();old.events.canplaythrough();assert.equal(g.voiceRevealPending,false);
  cfg.QUESTION_VOICE=false;g.prepareQuestionVoice();assert.equal(requests.length,3);g.beginQuestionReveal();assert.equal(g.voiceRevealPending,false);
  g.stopQuestionVoice();cfg.QUESTION_VOICE=true;g.q.id=101009999;
  // 未收录的题使用通用录音，播放就绪后才展示题目。
  timers.length=0;g.prepareQuestionVoice();assert.equal(requests[3].url,'assets/shared/audio/questions/fallback-answer.ogg');g.beginQuestionReveal();
  assert.equal(g.voiceRevealPending,true);requests[3].resolve({ok:true,blob:async()=>({})});await new Promise(resolve=>setImmediate(resolve));audios[3].events.canplaythrough();
  assert.equal(g.voiceRevealPending,false);assert.equal(audios[3].plays,1);assert.equal(nodes.quizWindow.style.visibility,'');assert.equal(g.blocks[0].el.style.visibility,'');
  assert.equal(timers.length,1);timers.shift()();assert.equal(g.state,'DROP');assert.equal(ticks,1);audios[3].events.ended();assert.equal(ticks,2);
  g.stopQuestionVoice();g.q.id='invalid';g.prepareQuestionVoice();assert.equal(requests[4].url,'assets/shared/audio/questions/fallback-answer.ogg');g.stopQuestionVoice();
  assert.match(source,/QUESTION_VOICE:\s*true/);
});

test('已收录的题号语音清单与实际资源一致',()=>{
  // 仍严格核对清单与 OGG 文件；正式题库暂允许缺录音，覆盖差异只报告、不阻断发布。
  const dir=path.resolve(__dirname,'../../03_代码/src/assets/shared/audio/questions');
  const window={};vm.runInNewContext(fs.readFileSync(path.join(dir,'voice-index.js'),'utf8'),{window});
  const bank=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../04_配置/游戏配置/question-bank.json'),'utf8'));
  const ids=new Set(bank.questions.map(q=>String(q.id)));
  const files=new Set(fs.readdirSync(dir).filter(n=>n.startsWith('V')&&n.endsWith('.ogg')));
  const used=new Set(),entries=Object.entries(window.QUESTION_VOICE_MAP);
  for(const [id,voice] of entries){
    assert.match(id,/^[0-9]{9}$/);assert.ok(ids.has(id),id);
    assert.match(voice,/^V[0-9a-f]{24}$/);
    const file=voice+'.ogg';assert.ok(files.has(file),file);
    assert.equal(window.questionVoiceFile(id),file);assert.equal(window.questionVoiceFile(Number(id)),file);
    used.add(file);
  }
  assert.deepEqual(used,files);assert.ok(entries.length>used.size,'多题可引用同一录音');
  const unbound=[...ids].filter(id=>!Object.hasOwn(window.QUESTION_VOICE_MAP,id));
  const missing=unbound.length;
  for(const id of [...unbound,null,undefined,{},[entries[0][0]],'__proto__','../x']) assert.equal(window.questionVoiceFile(id),'fallback-answer.ogg');
  assert.ok(fs.statSync(path.join(dir,'fallback-answer.ogg')).size>0);
  if(missing) console.warn(`正式题库 ${bank.bankVersion}：${missing}/${bank.questions.length} 道未收录题目专属语音，使用保底提示。`);
});

test('题干编号开关覆盖文字题和数图题且不修改原题',()=>{
  const make=()=>({children:[],textContent:'',hidden:false,classList:{remove(){},toggle(){}},appendChild(child){this.children.push(child);}});
  const el=make(),area=make(),cfg={SHOW_QUESTION_ID:true};
  const context={QUIZ_MODE:1,StemLayout:{create:q=>({style:{},textContent:q.stem})},CFG:cfg,$:id=>id==='qStem'?el:area,BANK_IMAGES:new Set(['apple']),document:{createElement:make},makeBankImage:()=>make(),fitStemText:(target,text)=>{target.textContent=text;},setFitFont(){},FIT_CANVAS:{measureText:s=>({width:s.length*10})},normStemText:s=>s};
  const render=vm.runInNewContext(`({${method('renderStem')}}).renderStem`,context);
  const text={id:123,stem:'题目？',subjectLabel:'数学',grade:5,month:10};render(text);assert.equal(el.children[0].textContent,'Q123 ');assert.equal(el.children[1].textContent,'题目？');assert.equal(text.stem,'题目？');
  cfg.SHOW_QUESTION_ID=false;el.children=[];render(text);assert.equal(el.children[0].textContent,'题目？');
  cfg.SHOW_QUESTION_ID=true;el.children=[];render({id:456,stem:'几个？',subjectLabel:'语文',grade:0,pic:{assetId:'apple',n:2}});assert.equal(el.children[0].textContent,'Q456 ');
  cfg.SHOW_QUESTION_ID=false;el.children=[];render({id:456,stem:'几个？',subjectLabel:'语文',grade:0,pic:{assetId:'apple',n:2}});assert.notEqual(el.children[0].textContent,'Q456 ');
  assert.match(source,/SHOW_QUESTION_ID:\s*false/);
  const labelSource=source.match(/function questionSubjectLabel\(q, showDebug\) \{[\s\S]*?\n\}/)[0];
  const label=vm.runInNewContext(`(${labelSource})`);
  assert.equal(label({grade:5,subjectLabel:'数学',month:10},true),'5 年级 · 数学 · 10月');
  assert.equal(label({grade:0,subjectLabel:'语文'},true),'学前 · 语文 · 未知');
  assert.equal(label({grade:5,subjectLabel:'数学',month:10},false),'5 年级 · 数学');
  assert.match(source,/\$\('qSubject'\)\.textContent = questionSubjectLabel\(this\.q, false\)/);
  assert.match(source,/#qStem \.stemId\{font-size:20px/);
  assert.ok(source.indexOf('<div id="questionBar">') < source.indexOf('<canvas id="birdLayer"'));
  assert.ok(source.indexOf('<canvas id="birdLayer"') < source.indexOf('<div id="blocks">'));
});

test('对局各关卡绘制正式湖景且保留角色层',()=>{
  const draws=[], cleared=[], background={complete:true,naturalWidth:2816};
  const scene={drawImage:(...args)=>draws.push(args)};
  const context={QUIZ_MODE:1,ctx:scene,birdCtx:{clearRect:(...args)=>cleared.push(args),globalAlpha:1},gameplayBackground:background,SCENE_BACKGROUNDS:[background,background,background,background,background],CFG:{W:1280,H:720}};
  const render=vm.runInNewContext(`({${method('renderScene')}}).renderScene`,context);
  for (let sceneIndex=0;sceneIndex<5;sceneIndex++) {
    let birds=0;
    render.call({sceneIndex,state:'DROP',P:2,animalAlpha:()=>1,drawAnimal:()=>birds++},1000);
    assert.equal(birds,2);
    const args=draws.pop(); assert.equal(args[0],background); assert.deepEqual(args.slice(1),[0,0,1280,720]);
  }
  assert.equal(cleared.length,5);
  assert.match(source,/loadQuizFont\(\), loadGameplayBackground\(\)/);
  assert.match(source,/scene-noon-lake\.png/);
});

test('最后时刻起跳在到时后仍完成撞击计分',()=>{
  const h=create(),g=h.game; h.setNow(15900); g.onJump(1,15900); h.setNow(16000); g.settle();
  assert.equal(h.timers[0].ms,300); assert.equal(g.fallAt,19000); assert.equal(g.fallEnd,20000); h.timers[0].fn();
  assert.deepEqual(h.calls,[[1,false]]); assert.equal(g.blocks[1].impactDone,true);
  g.onJump(1,16001); assert.equal(h.timers.length,1);
});
test('S20 仅在末三秒启动，正常到时等待音频结束再显示收题标题',()=>{
  const nodes={};const node=id=>nodes[id]||=({style:{},hidden:false});let played=0, stopped=0;
  const cue={ended:false,handlers:{},addEventListener(name,fn){this.handlers[name]=fn}};
  const ctx={$:node,CFG:{ANSWER_MS:7000},QUIZ_MODE:1,GameAudio:{effect(name){assert.equal(name,'countdown');played++;return cue}},Sfx:{stopTimerLoop(){stopped++}}};
  const update=vm.runInNewContext(`({${method('update')}})`,ctx).update;
  const g={state:'DROP',gameMode:1,revealed:true,dropStart:1000,answerMs:7000,answerWaitUntil:null,settle(){this.state='SETTLE'},showCloseCue(){this.closeCueShown=true}};
  update.call(g,4999);assert.equal(played,0);update.call(g,5000);update.call(g,5100);assert.equal(played,1);assert.equal(stopped,1);
  update.call(g,8000);update.call(g,8010);assert.equal(g.closeCueShown,undefined);cue.ended=true;cue.handlers.ended();update.call(g,8020);assert.equal(g.closeCueShown,true);
});
test('S20 提前收题停止，正常到时不截断',()=>{
  for (const early of [true,false]) {
    const stopped=[], cue={}; const h=create({stopEffect(el){stopped.push(el)}}),g=h.game;
    Object.assign(g,{gameMode:1,dropStart:10000,answerMs:7000,answerWaitUntil:early?15000:17000,countdownAudio:cue});
    h.setNow(early?15000:17000);g.settle();
    assert.equal(g.state,'SETTLE');assert.equal(stopped.length,early?1:0);
    assert.equal(g.countdownAudio,early?null:cue);
  }
});
test('四种收题标题显示期间题干和配图保留，标题结束后开始撕页',()=>{
  for(const kind of ['none','timeout','perfect','complete']) {
    const timers=[], nodes={}; const node=id=>nodes[id]||=({style:{},hidden:false,classList:{remove(){}}});
    const ctx={$:node,CloseCue:{judge:()=>kind,show:el=>(el.hidden=false,{}),render(){}},GameAudio:{effect(key){sounds.push(key)}},Wonder:{feedbackEnd:()=>0,landingMs:()=>0},Page07Streak:{endAt:()=>0,extraHold:()=>0}};
    const show=vm.runInNewContext(`({${method('showCloseCue')}})`,ctx).showCloseCue;
    const game={round:0,state:'SETTLE',correctPos:[],answered:[],blocks:[],gameNow:()=>1000,gameTimeout(fn,ms){timers.push({fn,ms})},nextRound(){}};
    const sounds=[];show.call(game);assert.deepEqual(sounds,[{none:'noCorrect',perfect:'closePerfect',complete:'closeTimeout',timeout:'closeTimeout'}[kind]]);assert.equal(node('quizCue').hidden,false);assert.notEqual(node('qStem').style.visibility,'hidden');assert.notEqual(node('qStemImage').style.visibility,'hidden');assert.notEqual(node('quizPaper').style.backgroundImage,"url('assets/shared/ui/question/v21-crate-closed.png')");
    let turns=0;game.turnPage=()=>turns++;timers.shift().fn();assert.equal(node('quizCue').hidden,true);assert.equal(turns,1);assert.notEqual(node('qStem').style.visibility,'hidden');
  }
});
test('截止前起跳、截止后撞击并追加定格时，收题等待角色落地',()=>{
  let now=10000,hold=0,closed=false;const timers=[];
  const nodes={};const node=id=>nodes[id]||=( {style:{},hidden:false,classList:{remove(){}},setAttribute(){}} );
  const ctx={ $:node, CloseCue:{judge:()=> 'perfect',show:()=>({}),render(){}},
    GameAudio:{effect(){}}, Wonder:{feedbackEnd:()=>0,landingMs:()=>2800},
    Page07Streak:{endAt:()=>0,extraHold:()=>hold} };
  const show=vm.runInNewContext(`({${method('showCloseCue')}})`,ctx).showCloseCue;
  const g={round:1,state:'SETTLE',correctPos:[0],answered:[true],jumpAt:[9990],blocks:[{impactDone:false,isCorrect:true}],
    gameNow:()=>now,gameTimeout(fn,ms){timers.push({fn,ms})},nextRound(){closed=true}};
  g.turnPage=()=>{closed=true};
  show.call(g);const initial=timers.shift();assert.equal(initial.ms,800);
  // 模拟到时之后撞击，演出时长变化使额外定格在撞击后才可知。
  now=10800;g.blocks[0].impactDone=true;hold=700;initial.fn();
  assert.equal(node('blocks').style.visibility,undefined);
  now=13450;timers.shift().fn();assert.equal(node('blocks').style.visibility,undefined);
  now=13490;timers.shift().fn();assert.equal(node('blocks').style.visibility,'hidden');
  assert.equal(closed,true);
});

test('正确位全部撞击后提前结束，迟起跳表演与阅读并行',()=>{
  const h=create(),g=h.game; g.onJump(0,10000); g.onJump(2,11000);
  assert.equal(h.timers[0].ms,300); assert.equal(h.timers[1].ms,300);
  h.setNow(11300); h.timers[0].fn(); assert.equal(g.state,'DROP'); h.timers[1].fn();
  assert.equal(g.state,'SETTLE'); assert.equal(g.fallAt,14300); assert.equal(g.fallEnd,15100);
});
test('知识抢答正确位置全部撞击后等待，新的作答重置，重复输入无效',()=>{
  const h=create(),g=h.game; g.gameMode=1;g.dropStart=10000;
  g.onJump(0,10000);g.onJump(2,11000);h.setNow(11300);
  h.timers[0].fn();assert.equal(g.answerWaitUntil,undefined);h.timers[1].fn();
  assert.equal(g.state,'DROP');assert.equal(g.answerWaitUntil,12300);
  h.setNow(12000);g.onJump(1,12000);assert.equal(g.answerWaitUntil,13000);
  h.setNow(12500);g.onJump(1,12500);assert.equal(g.answerWaitUntil,13000);
  h.setNow(13000);g.onJump(1,13000);assert.equal(g.state,'SETTLE');
});
test('知识抢答双人全错，最后一箱撞完才开启一秒收题',()=>{
  const h=create(),g=h.game;g.P=2;g.gameMode=1;g.dropStart=10000;g.correctPos=[];
  g.blocks=g.blocks.slice(0,2);g.blocks.forEach(b=>b.isCorrect=false);
  g.onJump(0,10000);h.setNow(10300);h.timers[0].fn();
  assert.equal(g.answerWaitUntil,undefined);
  h.setNow(11000);g.onJump(1,11000);assert.equal(g.answerWaitUntil,undefined);
  h.setNow(11300);h.timers[1].fn();assert.equal(g.answerWaitUntil,12300);
  h.setNow(12300);g.onJump(1,12300);assert.equal(g.state,'SETTLE');
});
for(const none of [false,true])test(`朗读中撞齐立即停音且一秒收题：无正确选项=${none}`,()=>{
  const h=create(),g=h.game;
  Object.assign(g,vm.runInNewContext(`({${method('stopQuestionVoice')},${method('startQuestionCountdown')}})`,{clearTimeout,QUIZ_MODE:1,CFG:{SPRINT_RATIO:0},Sfx:{startTimerLoop(){}}}));
  let stops=0;
  Object.assign(g,{gameMode:1,P:2,dropStart:null,voiceCountdownWaiting:true,correctPos:none?[]:[0,1],questionVoice:{pause(){stops++},removeAttribute(){},load(){}}});
  g.blocks=g.blocks.slice(0,2);g.blocks.forEach(b=>b.isCorrect=!none);
  g.onJump(0,10000);h.setNow(10300);h.timers[0].fn();assert.equal(stops,0);
  h.setNow(11000);g.onJump(1,11000);assert.equal(stops,0);
  h.setNow(11300);h.timers[1].fn();assert.equal(stops,1);assert.equal(g.questionVoice,null);
  assert.equal(g.answerWaitUntil,12300);h.setNow(12299);g.onJump(1,12299);assert.equal(g.state,'DROP');
  h.setNow(12300);g.onJump(1,12300);assert.equal(g.state,'SETTLE');
});
test('知识抢答原倒计时优先且全错轮未撞齐不启动等待',()=>{
  const h=create(),g=h.game;g.gameMode=1;g.dropStart=10000;g.correctPos=[];
  h.setNow(15000);g.onJump(1,15000);h.setNow(15300);h.timers[0].fn();
  assert.equal(g.answerWaitUntil,undefined);assert.equal(g.state,'DROP');
  h.setNow(16000);g.onJump(0,16000);assert.equal(g.state,'SETTLE');assert.equal(g.answered[0],false);
});

test('等待截止由帧更新触发，暂停期间局内时间冻结',()=>{
  let wall=10000;const nodes={};
  const context={QUIZ_MODE:1,CFG:{ANSWER_MS:6000},performance:{now:()=>wall},$:id=>nodes[id]||=( {style:{}} )};
  const methods=vm.runInNewContext(`({${method('update')},${method('gameNow')}})`,context);
  const g={...methods,state:'DROP',gameMode:1,dropStart:10000,answerWaitUntil:12000,revealed:true,paused:false,pauseOffset:0,settle(){this.state='SETTLE'}};
  wall=11000;g.paused=true;g.pauseStarted=wall;wall=15000;g.update(g.gameNow());assert.equal(g.state,'DROP');
  g.pauseOffset=4000;g.paused=false;wall=15999;g.update(g.gameNow());assert.equal(g.state,'DROP');
  wall=16000;g.update(g.gameNow());assert.equal(g.state,'SETTLE');
});

test('有序图组保留重复图、分组边界与缺图回退',()=>{
  const context={window:{},BANK_IMAGES:new Map([['a','green'],['b','purple']]),document:{createElement:()=>({children:[],setAttribute(){},addEventListener(){},appendChild(im){this.children.push(im)}})}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/stem-layout.js'),'utf8'),context);
  const groups=[['a','b','a'],['b','a']];
  const parsed=context.window.StemLayout.parse({stem:'图中有几个？',pic:{groups}});
  assert.deepEqual(Array.from(parsed.groups,x=>x.separator?'|':x.id),['a','b','a','|','b','a']);
  const make=vm.runInNewContext(source.slice(source.indexOf('function makeOptionGroup('),source.indexOf('// 洗牌（Fisher-Yates）',source.indexOf('function makeOptionGroup(')))+';makeOptionGroup',context);
  assert.deepEqual(make(groups.flat(),'交替').children.map(im=>im.src),['green','purple','green','purple','green']);
  assert.equal(make(Array(12).fill('a'),'十二').children.length,12);
  assert.equal(make(['a','missing'],'兜底'),null);
});

test('空跳达到原型箱体中线并在落地后提示',()=>{
  let now=1000;const nodes=()=>({style:{},dataset:{},append(){},setAttribute(){},querySelector(){return nodes();},set innerHTML(v){},set textContent(v){}});
  const context={window:{},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>now},Math};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  const game=new context.window.Page06Selection(nodes(),['a','b','c'],2,()=>{});game.target=()=>null;game.jump(0);
  now+=174;game.tick(now);assert.ok(game.track.every(({el})=>!['press','hit'].includes(el.dataset.state)));
  now+=100;game.tick(now);assert.equal(game.picks[0],null);
  now+=110;game.tick(now);assert.equal(game.jumps[0],null);assert.equal(game.groups[0].miss.hidden,false);
  game.jump(0);assert.ok(game.jumps[0]);
});

test('选科碰撞箱随玩家状态显示与隐藏',()=>{
  let now=1000;const nodes=()=>({style:{},dataset:{},append(){},setAttribute(){},querySelector(){return nodes();},set innerHTML(v){},textContent:''});
  const context={window:{},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>now},Math};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  const game=new context.window.Page06Selection(nodes(),['chinese','math','science'],2,()=>{});
  assert.ok(game.groups.every(g=>g.icon.hidden));
  game.target=()=>({id:'math',index:1,x:game.positions[0]});game.jump(0);now+=174;game.tick(now);
  assert.equal(game.track[1].el.dataset.state,'press');
  now+=45;game.tick(now);assert.equal(game.track[1].el.dataset.state,'hit');
  now+=725;game.tick(now);assert.ok(game.track[1].el.hidden);
  assert.equal(game.groups[0].name.textContent,'数学');
  game.confirm();game.paint(now);assert.ok(game.groups.every(g=>!g.icon.hidden));
  assert.ok(game.track.every(({el})=>el.hidden));
});

test('有效撞中选科砖在碰撞瞬间播放S21，空跳不播且不重复',()=>{
  let now=1000;const calls=[];const nodes=()=>({style:{},dataset:{},append(){},setAttribute(){},querySelector(){return nodes();},set innerHTML(v){},set textContent(v){}});
  const context={window:{GameAudio:{effect:name=>calls.push(name)}},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>now},Math};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  const game=new context.window.Page06Selection(nodes(),['chinese','math','science'],2,()=>{});
  game.target=()=>({id:'math',index:1,x:game.positions[0]});game.jump(0);
  now+=173;game.tick(now);assert.deepEqual(calls,['confirm']);
  now+=1;game.tick(now);assert.deepEqual(calls,['confirm','brick']);
  game.tick(now+50);game.tick(now+300);assert.deepEqual(calls,['confirm','brick']);
  const missCalls=[];const missContext={window:{GameAudio:{effect:name=>missCalls.push(name)}},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>now},Math};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),missContext);
  const miss=new missContext.window.Page06Selection(nodes(),['chinese','math','science'],2,()=>{});
  miss.target=()=>null;miss.jump(0);now+=174;miss.tick(now);
  assert.deepEqual(missCalls,['confirm','miss']);
});

test('选科按实际人数补齐且只交接一次',()=>{
  let now=1000;const nodes=()=>({style:{},dataset:{},append(){},querySelector(){return nodes();},setAttribute(){},set innerHTML(v){},set textContent(v){}});
  const root=nodes(),context={window:{},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>now},Math};
  const script=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8');vm.runInNewContext(script,context);
  for(const count of [2,3,4]){
    const results=[],game=new context.window.Page06Selection(root,['chinese','math','science','morals','extra'],count,x=>results.push(x));
    game.confirm();assert.equal(game.picks.length,count);assert.equal(new Set(game.picks.map(p=>p.subject)).size,1);
    now+=3849;game.tick(now);assert.equal(results.length,0);now+=1;game.tick(now);game.tick(now+1);assert.equal(results.length,1);assert.equal(results[0].length,count);
    const partial=new context.window.Page06Selection(root,['chinese','math','science','morals','extra'],count,()=>{});
    partial.picks[0]={subject:'chinese',source:'manual'};partial.confirm();assert.equal(partial.picks[0].subject,'chinese');assert.equal(new Set(partial.picks.map(p=>p.subject)).size,count);
    assert.throws(()=>new context.window.Page06Selection(root,['chinese'],count,()=>{}),/科目不足/);
    const flight=new context.window.Page06Selection(root,['chinese','math','science','morals','extra'],count,()=>{});
    // 确认前起跳必须等到碰撞判定，已命中的箱子不得重复占用。
    flight.entries[0]=(flight.left-flight.positions[0])/flight.speed+174;
    flight.jump(0);flight.confirm();assert.equal(flight.picks.filter(Boolean).length,0);
    now+=174;flight.tick(now);assert.equal(flight.picks[0].subject,'chinese');
    assert.equal(flight.picks[0].source,'manual');assert.equal(new Set(flight.picks.map(p=>p.subject)).size,count);
    const allManual=new context.window.Page06Selection(root,['chinese','math','science','morals','extra'],count,()=>{});
    // 分别命中不同箱后，不按确认键也能自动进入结果。
    for(let i=0;i<count;i++){
      allManual.entries[i]=(allManual.left-allManual.positions[i])/allManual.speed+(now-allManual.startAt)+174;
      allManual.jump(i);now+=174;allManual.tick(now);now+=410;allManual.tick(now);
    }
    now+=570;allManual.tick(now);assert.equal(allManual.phase,'result');
    assert.equal(allManual.picks.filter(p=>p.source==='manual').length,count);
  }
});

test('选科交接等待素材时保留结果画面，失败可返回',async()=>{
  const start=source.slice(source.indexOf('  async start(P, mode, selectionStage = null, replay = false) {'),source.indexOf('\n  /* ---------- 建立玩家分数牌',source.indexOf('  async start(P, mode, selectionStage = null, replay = false) {'))).trim().replace(/,$/,'');
  const nodes=Object.fromEntries(['ui','menu','result'].map(id=>[id,{style:{}}]));
  let resolveLoad,rejectLoad,alerts=0;
  const pending=new Promise((resolve,reject)=>{resolveLoad=resolve;rejectLoad=reject;});
  const context={crypto:require("node:crypto"),EntryGuide:{load:async()=>true},RunWings:{load:async()=>{}},Page07Streak:{load:async()=>{}},QUIZ_MODE:1,window:{reviewPlayer:seat=>String(seat+1)},CFG:{ROUND_CHOICES:[12,24,48],ROUNDS:12},QuizLake:{reset(){},prepare(n){assert.equal(n,12)}},$:id=>nodes[id],BirdSequences:{loadOpening:()=>pending,loadPlayers:()=>Promise.resolve()},loadQuizFont:()=>Promise.resolve(),loadGameplayBackground:()=>Promise.resolve(),Wonder:{load:()=>Promise.resolve()},console:{error(){}},alert:()=>alerts++};
  const run=vm.runInNewContext(`({${start}}).start`,context);
  const game={state:'MENU',toMenu(){this.state='MENU';}};
  const waiting=run.call(game,2,1,{});
  assert.equal(game.state,'LOADING');assert.notEqual(nodes.menu.style.display,'none');assert.equal(nodes.ui.style.visibility,'hidden');
  game._startId++;game.state='MENU';resolveLoad();await waiting;assert.equal(game.state,'MENU');
  let rejectSecond;context.BirdSequences.loadOpening=()=>new Promise((_,reject)=>{rejectSecond=reject;});
  const failed=run.call(game,2,1);rejectSecond(new Error('offline'));await failed;
  assert.equal(game.state,'MENU');assert.equal(nodes.ui.style.visibility,'');assert.equal(alerts,1);
  assert.match(source,/BirdSequences\.loadOpening\(this\.config\(\)\.players\)/);
});

test('选科引导采用原型选字字体并保留动画节拍',()=>{
  const font=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/assets/ui/page-06/guide-select.woff2'));
  assert.equal(font.subarray(0,4).toString(),'wOF2');
  assert.match(source,/@font-face\{font-family:P06GuideSelect;[^}]*unicode-range:U\+9009/);
  assert.match(source,/\.p06-title-hit \.p06-title-select\{font-family:P06GuideSelect/);
  assert.match(source,/animation:p06-guide-hop 1\.92s infinite/);
  assert.match(source,/animation:p06-guide-hit 1\.92s infinite/);
});

test('选科动作引导在手动命中后收起，未命中及重新进入保持引导',()=>{
  let now=1000;const stage={style:{},dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:1920,height:1080})};
  const nodes=()=>({style:{},dataset:{},append(){},querySelector(s){return s==='.p06-stage'?stage:nodes();},setAttribute(){},set innerHTML(v){},set textContent(v){}});
  const context={window:{},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>now},Math};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  const game=new context.window.Page06Selection(nodes(),['a','b','c','d','e'],2,()=>{});
  assert.equal(stage.dataset.guide,'true');const started=game.startAt;
  game.target=()=>null;game.jump(0);now+=174;game.tick(now);assert.equal(stage.dataset.guide,'true');assert.equal(game.startAt,started);
  now+=410;game.tick(now);game.target=()=>({id:'a',index:0,x:game.positions[0]});game.jump(0);now+=174;game.tick(now);assert.equal(stage.dataset.guide,'false');
  const next=new context.window.Page06Selection(nodes(),['a','b','c','d','e'],2,()=>{});assert.equal(stage.dataset.guide,'true');next.confirm();next.tick(now);assert.equal(stage.dataset.guide,'false');
});

test('选科开场与循环首尾保持同一间距，运动不回跳',()=>{
  const nodes=()=>({style:{},dataset:{},append(){},querySelector(){return nodes();},setAttribute(){},set innerHTML(v){},set textContent(v){}});
  const context={window:{},BirdSequences:selectionIdle,document:{createElement:nodes},performance:{now:()=>1000},Math};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  for(const count of [5,6,7]){
    const game=new context.window.Page06Selection(nodes(),Array.from({length:count},(_,i)=>String(i)),4,()=>{});
    const gap=game.travel*game.speed/count;
    const positions=()=>game.entries.map((_,i)=>game.trackX(i,0)).filter(x=>x!==null).sort((a,b)=>a-b);
    const initial=positions();
    for(let i=1;i<initial.length;i++)assert.ok(Math.abs(initial[i]-initial[i-1]-gap)<1e-7);
    // 模拟多轮入场与出场，包括帧率不稳时的较大时间步长。
    let previous=new Map();
    for(let t=0;t<game.travel*3;t+=31.7){
      game.advance(t);
      const visible=game.entries.map((_,i)=>({i,x:game.trackX(i,t)})).filter(v=>v.x!==null).sort((a,b)=>a.x-b.x);
      for(let i=1;i<visible.length;i++)assert.ok(Math.abs(visible[i].x-visible[i-1].x-gap)<1e-6,`科目数 ${count}，时间 ${t}`);
      for(const v of visible)if(previous.has(v.i)&&previous.get(v.i).entry===game.entries[v.i])assert.ok(v.x>=previous.get(v.i).x-1e-7,'同次运行的箱体不应向左回跳');
      previous=new Map(visible.map(v=>[v.i,{x:v.x,entry:game.entries[v.i]}]));
    }
  }
});

test('角色按独立坐标与时间完成起跳和下落',()=>{
  const frames=[], draws=[];
  const real=vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/bird-sequences.js'),'utf8')+';BirdSequences');
  const context={QUIZ_MODE:1,Wonder:{winDropMs:800},BirdSequences:{...real,frame:(...args)=>{frames.push(args);return {};}},ctx:{drawImage:(...args)=>draws.push(args)}};
  const draw=vm.runInNewContext(`({${method('drawAnimal')}}).drawAnimal`,context);
  const game={state:'DROP',answered:[true],jumpAt:[1000],blocks:[{isCorrect:true}],playerX:()=>640};
  const check=(now,action,bottom,scale)=>{draw.call(game,0,now);const args=draws.pop(),size=162.4*scale;assert.equal(frames.pop()[0],action);assert.ok(Math.abs(args[2]+size-bottom)<1e-7);assert.ok(Math.abs(args[3]-size)<1e-7);};
  const verify=(t,key,y)=>check(t,key,y,real.scale(0,key));
  for(const ok of [true,false]){
    const up=ok?'success-up':'fail-up', down=ok?'success-down':'fail-down';
    game.blocks[0].isCorrect=ok;game.state='DROP';
    const peak=ok?345.96:540.5, from=real.fallOrigin(0,ok,peak), to=real.grounded(0,down);
    verify(1000,up,real.grounded(0,up));verify(1500,up,peak);verify(2500,up,peak);
    game.state='SETTLE';game.fallAt=3000;verify(3000,down,from);
    verify(3250,down,from+(to-from)*(ok?real.successFallProgress(0,312.5):250/430));
    verify(ok?3799:3880,down,to);if(ok)verify(3800,'idle',real.grounded(0,'idle'));
  }
});

test('真实倍率在知识抢答和其他玩法绘制路径保持一致',()=>{
  const js=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/bird-sequences.js'),'utf8');
  const real=vm.runInNewContext(js+';BirdSequences');
  const draws=[];
  const context={QUIZ_MODE:1,BirdSequences:{...real,frame:(action)=>({action})},ctx:{drawImage:(...a)=>draws.push(a)},Wonder:{displayBird:()=>({action:'fail-up',elapsed:499,bottom:540}),drawBird:(ctx,img,x,y,size)=>draws.push([img,x,y,size,size])}};
  const draw=vm.runInNewContext(`({${method('drawAnimal')}}).drawAnimal`,context);
  for(let i=0;i<4;i++){
    const game={state:'DROP',gameMode:1,answered:Array(4).fill(true),jumpAt:Array(4).fill(1000),blocks:Array.from({length:4},()=>({isCorrect:false})),playerX:()=>640};
    draw.call(game,i,1500);const quiz=draws.pop();game.gameMode=3;draw.call(game,i,1500);const other=draws.pop();
    assert.equal(quiz[3],162.4*real.scale(i,'fail-up'));assert.equal(other[3],quiz[3]);
    assert.equal(quiz[1]+quiz[3]/2,640);assert.equal(other[1]+other[3]/2,640);
  }
});

test('错误撞砖使用正式配置的300ms',()=>{
  assert.match(source,/BIRD_IMPACT:\s*\{success:300,\s*fail:300\}/);
});

test('调试页默认参数和完整预览使用已确认的失败动作',()=>{
  const debug=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/bird-debug.html'),'utf8');
  const base=debug.match(/^const base=.*$/m)[0];
  const defs=debug.match(/^const definitions=.*$/m)[0];
  const functions=['singleDefaults','singleDuration','singlePose','pose'].map(name=>debug.match(new RegExp('^function '+name+'\\([^\\n]+','m'))[0]).join('\n');
  const api=vm.runInNewContext(`${defs}\n${base}\n${functions}\n({base,singleDefaults,pose})`);
  assert.equal(api.base.failRise,335); assert.equal(api.base.failHeight,135.1); assert.equal(api.base.failImpact,300); assert.equal(api.base.failFall,250);
  const actions={}; for(const id of ['fail-up','fail-down']) actions[id]=api.singleDefaults(id);
  assert.equal(actions['fail-up'].startY,675.6); assert.equal(actions['fail-up'].endY,540.5); assert.equal(actions['fail-up'].scale,1.33);
  assert.equal(actions['fail-down'].startY,563.5); assert.equal(actions['fail-down'].endY,663.6); assert.equal(actions['fail-down'].scale,1.24);
  const p={...api.base,actions}; assert.equal(api.pose(p,'fail',335).y,540.5); assert.equal(api.pose(p,'fail',9000).y,563.5); assert.equal(api.pose(p,'fail',9250).y,663.6);
});

test('知识抢答个人落地与三秒阅读并行，未答不等待',()=>{
  for (const count of [2,3,4]) {
    const h=create(),g=h.game;g.gameMode=1;
    g.blocks=Array.from({length:count},(_,i)=>({isCorrect:i===0,el:{classList:{remove(){}}}}));
    g.answered=Array(count).fill(false);g.jumpAt=Array(count).fill(-9999);g.moods=Array(count).fill('idle');
    g.settle();assert.equal(g.fallEnd,13000);
    g.state='DROP';g.answered[0]=true;g.jumpAt[0]=10900;g.settle();assert.equal(g.fallEnd,13200);
    g.state='DROP';g.answered[0]=false;g.answered[1]=true;g.jumpAt[1]=9999;g.settle();assert.equal(g.fallEnd,13000);
  }
});
test('PAGE-07 / PAGE-09 四角色答对下落匹配素材接地帧，30/60Hz 均在一帧内接地和切换待机',async()=>{
  const block=source.slice(source.indexOf('const Wonder = (() => {'),source.indexOf('\n/* ============================================================\n   游戏主对象'));
  class Image { set src(url){ this.url=url; queueMicrotask(()=>this.onload()); } }
  const birds=vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/bird-sequences.js'),'utf8')+';BirdSequences',{Image,setTimeout,clearTimeout});
  await birds.load();
  const api=vm.runInNewContext(block+';Wonder',{ $:()=>({getContext:()=>({})}),CFG:{W:1280,H:720},BirdSequences:birds });
  const fall=1800-api.impactMs;
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
  const team=vm.runInNewContext('const window={};'+source.slice(source.indexOf('window.teamBirdPose='),source.indexOf('/* 成绩卡按玩家 ID'))+';window.teamBirdPose',{BirdSequences:birds,Wonder:api});
  for(const [i,[release,contact]] of [[2,20],[3,11],[1,13],[2,11]].entries()){
    const hold=release*800/24, land=contact*800/24;
    const pose=ms=>api.birdPose(414,api.impactMs,fall+ms,true,i);
    const frameAt=ms=>{
      const {action,elapsed}=pose(ms);
      return path.basename(birds.frame(action,elapsed,action==='idle',i).url);
    };
    // 原片 24 帧按 1.25 倍速播放，每个帧区间取中点，覆盖滞空、位移及接地后继续收势。
    for(let n=0;n<24;n++){
      const ms=(n+.5)*800/24;
      assert.equal(pose(ms).action,'success-down');
      assert.equal(frameAt(ms),`frame_${String(n).padStart(4,'0')}.png`);
    }
    assert.equal(frameAt(0),'frame_0000.png');
    assert.equal(frameAt(land+.001),'frame_'+String(contact).padStart(4,'0')+'.png');
    for(const n of [0,release,contact-1,contact,23]){
      const age=(n+.5)*800/24;
      const a=team(i,'idle',0,fall+age,true);
      const b=api.birdPose(407,0,fall+age,true,i);
      near(a.y+a.size/2,b.bottom*1.5);
      assert.equal(a.action,'success-down');
      if(n>=contact)near(a.dx,0);
    }
    assert.equal(frameAt(799.999),'frame_0023.png');
    assert.equal(frameAt(800),'frame_0000.png');
    const start=pose(0).bottom, end=birds.grounded(i,'success-down');
    assert.ok(start<end);
    for(const ms of [0,hold,(hold+land)/2,land-.001]){
      const p=pose(ms), t=Math.max(0,(ms-hold)/(land-hold));
      assert.equal(p.action,'success-down');
      near(p.elapsed,ms*1.25);
      near(p.bottom,start+(end-start)*t*t*(2.5-1.5*t));
    }
    for(const ms of [land,land+1,799.999]){
      const p=pose(ms);
      assert.equal(p.action,'success-down');
      near(p.bottom,end);
    }
    assert.equal(pose(800).action,'idle');
    near(pose(800).elapsed,0);
    for(const hz of [30,60]){
      const tick=1000/hz;
      const samples=Array.from({length:hz+2},(_,n)=>n*1000/hz);
      for(const [target,check] of [[hold,p=>p.bottom>start+1e-7],[land,p=>p.bottom>=end-1e-7],[800,p=>p.action==='idle']]){
        const first=samples.find(ms=>check(pose(ms)));
        assert.ok(first>=target-1e-7 && first<=target+tick+1e-7,`角色${i+1} ${hz}Hz 节点 ${target}ms 实际 ${first}ms`);
      }
    }
  }
});
test('角色轨迹命中前不泄露对错，按个人时钟落地',()=>{
  const block=source.slice(source.indexOf('const Wonder = (() => {'),source.indexOf('\n/* ============================================================\n   游戏主对象'));
  const canvas={getContext:()=>({clearRect(){}})};
  const sequences=vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/bird-sequences.js'),'utf8')+';BirdSequences');
  const api=vm.runInNewContext(block+';Wonder',{ $:()=>canvas, CFG:{W:1280,H:720},BirdSequences:sequences,Math,Map,WeakMap });
  const impact=api.impactMs,hold=1000-impact,fall=1800-impact;
  const before=api.birdPose(414,impact/2,null,false),beforeOther=api.birdPose(414,impact/2,null,true);
  assert.equal(JSON.stringify(before),JSON.stringify(beforeOther));
  // 起跳首帧和落地末帧的可见脚底与待机一致；碰箱前后头壳仍贴箱底。
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
  for(let i=0;i<4;i++){
    const unit=k=>162.4*sequences.scale(i,k)/256;
    const head=[41,29,55,58][i];
    near(api.birdPose(414,0,null,true,i).top+([256,255,253,254][i]-head)*unit('success-up'),661.6);
    for(const ok of [true,false]){
      const up=ok?'success-up':'fail-up',down=ok?'success-down':'fail-down-quiz', at=ok?fall:hold;
      const anchor=ok?head:[81,54,44,39][i];
      near(api.birdPose(414,impact,0,ok,i).top,414);
      const before=api.birdPose(414,impact,at-.001,ok,i), first=api.birdPose(414,impact,at,ok,i);
      if(ok){
        near(before.top+([88.6,85.7,74.1,62.5][i]-anchor)*unit(up),342);
        near(first.bottom+([93.3,90.1,75.9,61.5][i]-256)*unit(down),342);
        near(([119,134,125,128][i]-128)*unit(up),first.dx+([124,129,128,122][i]-128)*unit(down));
      }else{
        near(first.bottom-[4,4,4,5][i]*unit(down),616);
      }
      let previous=first.bottom;
      for(let age=0;age<(ok?800:1000);age+=10){
        const pose=api.birdPose(414,impact,at+age,ok,i);
        assert.ok(pose.bottom>=previous-1e-7 && pose.bottom<=sequences.grounded(i,down)+1e-7);
        previous=pose.bottom;
      }
      const duration=ok?800:1000;
      const last=api.birdPose(414,impact,at+duration-1,ok,i), idle=api.birdPose(414,impact,at+duration,ok,i);
      near(last.bottom-(ok?1:[4,4,4,5][i])*unit(down),ok?661.6:616);
      assert.equal(idle.action,ok?'idle':'sad-idle');
      near(idle.bottom-(ok?[9,2,3,2]:[9,3,2,2])[i]*unit(idle.action),661.6);
    }
  }
  assert.equal(api.birdPose(414,impact,hold-1,false).action,'fail-up');
  assert.equal(api.birdPose(414,impact,hold,false).action,'fail-down-quiz');
  assert.equal(api.birdPose(414,impact,hold+999,false).action,'fail-down-quiz');
  assert.equal(api.birdPose(414,impact,hold+1000,false).action,'sad-idle');
  assert.equal(api.landingMs(false),2000);
  assert.equal(api.birdPose(414,impact,fall-1,true).action,'success-up');
  assert.equal(api.birdPose(414,impact,fall+799,true).action,'success-down');
  assert.equal(api.birdPose(414,impact,fall+800,true).action,'idle');
  assert.equal(api.landingMs(true),2600);
  const box={cx:300,cy:350,w:160,h:100},release={side:1,angle:.1,ramp:100,halfLane:120};
  assert.equal(api.missedPose(box,hold,release).y,350);
  const pose=api.missedPose(box,hold+215,release);assert.ok(pose.y>350);assert.ok(pose.angle>0);assert.ok(api.missedPose(box,hold+855,release).alpha<1e-12);
});

test('统一下落按已作答角色中最长动作等待',()=>{
  // 正确 800ms，错误 1000ms，混合取最长，无人作答不等待下落。
  for (const [answered, expected] of [[[true,false,false],800],[[false,true,false],1000],[[true,true,false],1000],[[false,false,false],0]]) {
    const h=create(),g=h.game; g.answered=answered; g.settle();
    assert.equal(g.fallEnd-g.fallAt,expected);
  }
});

test('无人起跳时不等待下落，有迟起跳则等待表演',()=>{
  const h=create(),g=h.game; g.settle(); assert.equal(g.fallAt,13000); assert.equal(g.fallEnd,13000);
  const h2=create(),g2=h2.game; g2.answered[0]=true; g2.jumpAt[0]=12000; h2.setNow(10500); g2.settle(); assert.equal(g2.fallAt,13500); assert.equal(g2.fallEnd,14300);
  // 迟到的失败动作在结果阅读结束后仍需播满 1000ms。
  const h3=create(),g3=h3.game; g3.answered[1]=true; g3.jumpAt[1]=12900; g3.settle(); assert.equal(g3.fallAt,13400); assert.equal(g3.fallEnd,14400);
});

test('开场在各自登场前定格首帧并保持登场坐标',()=>{
  const frames=[], elements={};
  const element=id=>elements[id] ||= {style:{}};
  const context={Math,QUIZ_MODE:1,$:element,scoreLayer:{style:{}},BirdSequences:{scale:()=>1,frame:(...a)=>{frames.push(a);return {src:a.join(':')}}}};
  const update=vm.runInNewContext(`({${method('update')}}).update`,context);
  const bird={style:{},src:''};
  const game={gameMode:1,state:'OPENING',openingStart:0,openingTimeline:{rollStart:350,rollEnd:350,jumpStart:4000,jumpEnd:4200,revealAt:5400,entranceStarts:[1000]},openingLayer:{style:{}},openingBirds:[bird],playerX:()=>640};
  update.call(game,0);assert.equal(element('bottomBar').style.transform,'translateY(104px)');assert.equal(context.scoreLayer.style.transform,'translateY(104px)');assert.equal(game.openingLayer.style.opacity,'0');assert.ok(!bird.style.transform.includes('NaN'));
  update.call(game,230);assert.equal(element('bottomBar').style.transform,'translateY(0px)');
  update.call(game,4400);assert.equal(element('questionBar').style.visibility,'hidden');
  update.call(game,4680);assert.equal(element('questionBar').style.opacity,'1');assert.equal(element('qRound').style.opacity,'0');
  update.call(game,4900);assert.equal(element('qRound').style.opacity,'1');
  update.call(game,999);assert.deepEqual(frames.pop(),['entrance',0,false,0]);const before=bird.style.transform;assert.equal(bird.style.width,'162.4px');assert.ok(before.endsWith(`, ${616-162.4}px)`));
  const debug=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/bird-debug.html'),'utf8');const defaults=debug.match(/^function singleDefaults\([^\n]+/m)[0];const entrance=vm.runInNewContext(`${defaults}\nsingleDefaults('entrance')`);assert.equal(entrance.startY,616);assert.equal(entrance.endY,616);assert.equal(entrance.scale,1);
  update.call(game,1000);assert.deepEqual(frames.pop(),['entrance',0,false,0]);assert.equal(bird.style.transform,before);
  update.call(game,3999);assert.deepEqual(frames.pop(),['entrance',2999,false,0]);
  update.call(game,4000);assert.deepEqual(frames.pop(),['entrance',3000,false,0]);assert.equal(bird.style.width,'162.4px');
  update.call(game,4100);assert.deepEqual(frames.pop(),['entrance',3100,false,0]);assert.ok(!bird.style.transform.endsWith(`, ${616-162.4}px)`));
  update.call(game,4200);assert.deepEqual(frames.pop(),['idle',0,true,0]);
  update.call(game,4284);assert.deepEqual(frames.pop(),['idle',84,true,0]);
  // 旧脚本可能仍在浏览器缓存中：缺少 scale 时也不能阻塞开场。
  delete context.BirdSequences.scale;
  assert.doesNotThrow(()=>update.call(game,1000));assert.equal(bird.style.width,'162.4px');
  assert.match(source, /bird-sequences\.js\?v=\d+(?:\.\d+)?/);
});

test('答题飘分向两侧偏移，显示两秒并保留颜色',()=>{
  assert.match(source,/animation:floatUp 2s ease-out forwards/);
  for(const random of [0,0.999]) for(const correct of [true,false]) {
    const timers=[],created=[],layer={appendChild(e){created.push(e)}};
    const sv={parentElement:{classList:{toggle(){}}}};
    const context={QUIZ_MODE:1,Math:Object.assign(Object.create(Math),{random:()=>random}),CFG:{W:1280,SCORE_RIGHT:10,SCORE_WRONG:-5,FINAL_MULT:2},performance:{now:()=>0},$:id=>id.startsWith('sv')?sv:null,GameAssets:{question:()=>''},Sfx:{right(){},wrong(){},combo(){}},floatLayer:layer,document:{createElement:()=>({style:{},offsetWidth:70,remove(){this.removed=true}})},setTimeout:(fn,ms)=>timers.push({fn,ms})};
    const apply=vm.runInNewContext(`({${method('applyAnswer')}}).applyAnswer`,context);
    const block={el:{classList:{remove(){},add(){}},appendChild(){}}};
    const game={gameNow:()=>0,gameTimeout:(fn,ms)=>timers.push({fn,ms}),blocks:[block],combo:[0],correctGot:[0],scores:[0],moods:[],iconAt:[],iconMood:[],state:'DROP',playerX:()=>640,comboMult:()=>1,isSprint:()=>false};
    apply.call(game,0,correct);timers.find(t=>t.ms===120).fn();const ft=created[0], center=Number.parseFloat(ft.style.left)+35;
    assert.ok(random===0?center<=535:center>=745);assert.equal(ft.className,`floatTxt ${correct?'good':'bad'}`);assert.equal(ft.textContent,correct?'+10':'-5');
    const removal=timers.find(t=>t.ms===2000);assert.ok(removal);removal.fn();assert.equal(ft.removed,true);
  }
});

test('待机循环及逐帧尾帧检查不影响单次动作',()=>{
  const debug=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/bird-debug.html'),'utf8');
  const line=name=>debug.match(new RegExp('^function '+name+'\\([^\\n]+','m'))[0];
  const defs=debug.match(/^const definitions=.*$/m)[0], base=debug.match(/^const base=.*$/m)[0];
  const code=[defs,base,...['singleDefaults','singleDuration','singlePose','pose','draw','stepFrame'].map(line)].join('\n');
  const frames=[],nodes={info:{},mode:{value:'idle'}};
  const context={Math,ready:true,brick:null,deck:null,playback:{mode:'idle',elapsed:0,running:true,last:0},ctx:{clearRect(){},fillRect(){},drawImage(){}},BirdSequences:{frame:(...args)=>{frames.push(args);return {}}},$:id=>nodes[id],validate:()=>context.params};
  const api=vm.runInNewContext(`${code}\n({singleDefaults,singlePose,draw,stepFrame,definitions})`,context);
  const actions={};for(const id of Object.keys(api.definitions))actions[id]=api.singleDefaults(id);
  const p=context.params={...vm.runInNewContext(base+'\nbase'),actions};
  for(const t of [999,1000,2250]){const s=api.singlePose(p,'idle',t);assert.equal(s.loop,true);assert.equal(s.done,false);assert.equal(s.time,t);}
  assert.equal(api.singlePose(p,'success-up',500).done,true);assert.equal(api.singlePose(p,'entrance',3000).done,true);
  context.playback.elapsed=1250;api.draw(p);assert.equal(frames.pop()[1],1250);assert.equal(context.playback.running,true);
  api.stepFrame(1);assert.equal(context.playback.frameIndex,4);assert.equal(context.playback.running,false);
  context.playback.showLastFrame=true;context.playback.frameIndex=null;api.draw(p);const last=frames.pop();assert.equal(last[2],true);assert.equal(Math.floor(last[1]*12/1000),11);
  actions.idle.rate=2;const s=api.singlePose(p,'idle',1100);assert.equal(Math.floor(s.time*actions.idle.rate*12/1000)%12,2);
});

test('知识抢答仅列出2至4人，组队竞答只允许两人或四人',()=>{
  const modes=source.match(/const LOBBY_MODES = \[[\s\S]*?\n\];/)[0];
  const api=vm.runInNewContext(`${modes}\n({modes:LOBBY_MODES,options:({${method('options')}}).options})`);
  const quiz={mode:1,current:()=> 'players'};
  assert.deepEqual(Array.from(api.options.call(quiz),x=>x[0]),[2,3,4]);
  assert.equal(api.modes[3].name,'组队竞答');assert.equal(api.modes[3].defaultPlayers,2);
  assert.deepEqual(Array.from(api.options.call({...quiz,mode:3}),x=>x.slice(0,2).join(':')),['2:1对1','4:2对2']);
  assert.deepEqual([...api.modes[3].steps],['players','grade','ready']);
  assert.equal(api.modes[0].name,'错题回顾');assert.equal(api.modes[2].fixedPlayers,1);
  const defaults=vm.runInNewContext(source.match(/configs: LOBBY_MODES\.map\([^\n]+/)[0].replace(/^configs: /,'').replace(/,$/,''),{LOBBY_MODES:api.modes});
  assert.deepEqual(Array.from(defaults,x=>x.players),[1,2,1,2]);
  const lobby=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/lake-lobby.js'),'utf8');
  assert.match(lobby,/组队竞答<span class="lake-ready-title-subtitle">/);assert.doesNotMatch(lobby,/合伙竞答/);
});

test('调试底栏与正式底栏底部及高度一致',()=>{
  const debug=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/bird-debug.html'),'utf8');
  const css=source.match(/#stage\.quiz-active #bottomBar\{height:(\d+)px/);const deck=debug.match(/ctx\.drawImage\(deck,385,(\d+),510,(\d+)\)/);
  assert.ok(css&&deck);assert.equal(Number(deck[2]),Number(css[1]));assert.equal(Number(deck[1])+Number(deck[2]),720);
});

test("syncGuideHit plays once per guide-hit animation iteration", () => {
  const context = {window:{},document:{hidden:false}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  const game = Object.create(context.window.Page06Selection.prototype);
  let progress = 0.29;
  let iteration = 0;
  let plays = 0;
  game.stage = { dataset: { guide: "true" } };
  game.guideTile = {
    getAnimations: () => [{
      playState: "running", animationName: "p06-guide-hit",
      effect: { getComputedTiming: () => ({ progress, currentIteration: iteration }) }
    }]
  };
  context.window.GameAudio = { effect: (name) => { assert.equal(name, "brick"); plays++; } };
  context.document.hidden = false;

  game.syncGuideHit();
  assert.equal(plays, 0);
  progress = 0.30;
  game.syncGuideHit();
  game.syncGuideHit();
  assert.equal(plays, 1, "repeated frames in one hit window play once");

  iteration = 1;
  game.syncGuideHit();
  assert.equal(plays, 2, "the next iteration plays once");
  game.syncGuideHit();
  assert.equal(plays, 2);
});

test("syncGuideHit ignores hidden, inactive, and missing animations", () => {
  const context = {window:{},document:{hidden:false}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/page06-selection.js'),'utf8'),context);
  const game = Object.create(context.window.Page06Selection.prototype);
  let plays = 0;
  game.stage = { dataset: { guide: "true" } };
  game.guideTile = {
    getAnimations: () => [{
      playState: "running", animationName: "p06-guide-hit",
      effect: { getComputedTiming: () => ({ progress: 0.4, currentIteration: 0 }) }
    }]
  };
  context.window.GameAudio = { effect: () => { plays++; } };

  context.document.hidden = true;
  game.syncGuideHit();
  context.document.hidden = false;
  game.stage.dataset.guide = "false";
  game.syncGuideHit();
  game.stage.dataset.guide = "true";
  game.guideTile.getAnimations = () => [];
  game.syncGuideHit();
  assert.equal(plays, 0);
});

test('组队复用知识抢答暂停面板，断流禁止恢复，退出要求二次确认',()=>{
 const nodes={},events=[];
 const el=id=>nodes[id]||={focus(){},querySelector:()=>el('title')};
 const panel=vm.runInNewContext(source.slice(source.indexOf('const PausePanel ='),source.indexOf('window.teamPausePanel='))+';PausePanel',{$:el,GameAudio:{effect(){}}});
 const team={isConnected:true,focus(){},contentWindow:{page09Mode:{finishPause:exit=>events.push(exit)}}};
 panel.open(team,true);panel.select(false);assert.deepEqual(events,[]);
 panel.open(team);panel.select(true);assert.equal(el('pauseExit').textContent,'确认退出');
 panel.select(false);assert.deepEqual(events,[false]);
 panel.open(team);panel.select(true);panel.select(true);assert.deepEqual(events,[false,true]);
 panel.open();assert.equal(el('pauseExit').textContent,'退出游戏');assert.equal(el('title').textContent,'游戏暂停');
});
