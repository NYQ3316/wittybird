'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../../03_代码/src');
const asset=path.join(root,'assets/shared/ui/question/page07-streak-v51');
const manifest=JSON.parse(fs.readFileSync(path.join(asset,'manifest.json'),'utf8'));
const anchors=JSON.parse(fs.readFileSync(path.join(asset,'anchors.json'),'utf8'));
const js=fs.readFileSync(path.join(root,'ui/page07-streak.js'),'utf8').replace("import(new URL(root + 'fx-reference.mjs?v=1.190', document.baseURI).href)",'getModule()');
function fixture(){
 const drawn=[]; let images=0; const c={clearRect(){},save(){},scale(){},restore(){}};
 class Image {set src(v){this.url=v;images++;queueMicrotask(()=>this.onload())}}
 const api=vm.runInNewContext(js+';Page07Streak',{
  getModule:async()=>({createPage07FX:()=>({background(l){drawn.push(['background',l])},seat(l,i,front){drawn.push(['seat',i,front])},foreground(l){drawn.push(['foreground',l])}})}),
  document:{getElementById:()=>({getContext:()=>c})}, Image,
  fetch:async url=>({ok:true,json:async()=>url.includes('manifest')?manifest:anchors}),
  Wonder:{impactMs:1000/30,displayBird:(g,i)=>g.pose?.[i] || null}, BirdSequences:{scale:()=>1}, QUIZ_MODE:'quiz', CFG:{SPRINT_RATIO:.25}
 });
 const g={P:4,round:9,rounds:12,gameMode:'quiz',state:'DROP',combo:[0,0,0,0],correctGot:[0,0,0,0],jumpAt:[1000,1000,1000,1000],answered:[false,false,false,false],playerX:i=>256*(i+1),isSprint:k=>k>=3&&k<=5};
 return {api,g,drawn,getImages:()=>images};
}
test('逐席失败、未答、错后鼓励与精确档位使用真实结果',async()=>{
 const {api,g,getImages}=fixture(); await api.load();assert.equal(getImages(),46);api.reset(4);
 g.answered[0]=true; api.answer(g,0,false,{n:2,nextSprint:false},-5,1,1);
 api.answer(g,0,true,{n:0,nextSprint:false},10,1,1);
 let lanes=api.lanes(g,1100);assert.equal(lanes[0].correct,false);assert.equal(lanes[0].delta,-5);assert.equal(lanes[1].hit,false);
 api.nextRound(4);g.answered.fill(false);g.answered[1]=true;g.combo[1]=2;g.correctGot[1]=2;api.answer(g,1,true,{n:1,nextSprint:false},10,1,1);assert.equal(api.lanes(g,1100)[1].lv,2);
 api.nextRound(4);g.answered.fill(false);g.answered[0]=true;g.combo[0]=1;g.correctGot[0]=1;api.answer(g,0,true,{n:0,nextSprint:false},10,1,1);assert.equal(api.lanes(g,1100)[0].encouraged,true);
 api.nextRound(4);g.combo[0]=2;g.correctGot[0]=2;api.answer(g,0,true,{n:1,nextSprint:false},10,1,1);lanes=api.lanes(g,1100);assert.equal(lanes[0].encouraged,false);assert.equal(lanes[0].lv,2);assert.equal(lanes[0].after.nextSprint,true);
 for(const [n,tier] of [0,0,2,3,3,5,5,5,8,8,8,8,8].entries()){
  if(!n)continue;
  api.nextRound(4);
  for(let i=0;i<4;i++){
   g.combo[i]=n;api.answer(g,i,true,{n:n-1,nextSprint:false},15,1.5,1);
   const lane=api.lanes(g,1100)[i];assert.equal(lane.lv,tier);assert.equal(lane.after.n,n);
  }
 }
});
test('决胜标签只在决胜回合且具备个人倍率资格时显示',()=>{
 const {api,g}=fixture();api.reset(4);g.correctGot[0]=2;
 for(const round of [0,7,8]) {g.round=round; assert.equal(api.lanes(g,1100)[0].st.nextSprint,false)}
 for(const round of [9,10,11]) {g.round=round; assert.equal(api.lanes(g,1100)[0].st.nextSprint,true)}
 g.correctGot[0]=0;assert.equal(api.lanes(g,1100)[0].st.nextSprint,false);
});
test('起跳预留高档通道但撞击前不显示结果',async()=>{
 const {api,g}=fixture();await api.load();api.reset(4);g.blocks=[{isCorrect:true},{isCorrect:false},{isCorrect:true},{isCorrect:true}];
 g.combo=[4,7,4,4];g.answered=[true,true,false,true];g.jumpAt=[1000,1000,1000,1200];
 const l=api.lanes(g,1100);assert.equal(l[0].zoneN,5);assert.equal(l[0].zoneAge,100);assert.equal(l[0].hit,false);assert.equal(l[0].active,false);
 assert.equal(l[1].zoneN,0);assert.equal(l[2].zoneN,0);assert.equal(l[3].zoneAge,-100);
 g.combo[0]=5;api.answer(g,0,true,{n:4,nextSprint:false},15,1.5,1);assert.equal(api.lanes(g,1100)[0].zoneN,5);
});

test('高档通道同时与错峰加入均从当前分区平滑收束',async()=>{
 const {page07Zones}=await import(pathToFileURL(path.join(asset,'fx-reference.mjs')).href);
 const lanes=ages=>ages.map((age,i)=>({x:384*(i+1),zoneAge:age,zoneN:age<0?0:5}));
 let z=page07Zones(lanes([200,-1,-1,-1]));assert.deepEqual(z[0],{l:36,r:1884});
 z=page07Zones(lanes([200,0,0,0]));assert.equal(z[0].r,1884);assert.equal(z[1].l,576);assert.equal(z[2].r,1344);
 z=page07Zones(lanes([250,50,50,50]));assert.equal(z[0].r,1230);
 z=page07Zones(lanes([300,100,100,100]));assert.equal(z[0].r,576);assert.equal(z[3].l,1344);
 const before=page07Zones(lanes([250,50,-1,-1]))[0].r;
 const same=page07Zones(lanes([250,50,0,-1]))[0].r;assert.equal(before,same);
 assert.deepEqual(page07Zones([6,7,9,12].map((zoneN,i)=>({zoneN,zoneAge:300,x:384*(i+1)}))),page07Zones(lanes([300,300,300,300])));
 const dynamic=page07Zones([{x:500,zoneAge:200,zoneN:5},{x:1280,zoneAge:200,zoneN:8}]);assert.equal(dynamic[0].r,890);assert.equal(dynamic[1].l,890);
});

test('真实参考绘制覆盖四色档位、人数、托护及错峰',async()=>{
 const {createPage07FX}=await import(pathToFileURL(path.join(asset,'fx-reference.mjs')).href);
 const gradient={addColorStop(){}};
 const ctx=new Proxy({globalAlpha:1,createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const images=Object.fromEntries(Object.keys(manifest.images).map(k=>[k,{}]));
 const old=global.Path2D;global.Path2D=class {moveTo(){} lineTo(){} quadraticCurveTo(){} closePath(){}};
 try {
  const fx=createPage07FX(ctx,images,anchors);
  for(const count of [2,3,4])for(const lv of [2,3,5,8])for(const ms of [0,150,300,450,600,750,900,1080,1200,1320,1450,1500]){
   const lanes=Array.from({length:count},(_,i)=>({i,x:1920*(i+1)/(count+1),hit:true,active:true,ms:ms-i*30,effectMs:ms-i*30,supportMs:ms-i*30,before:{n:lv-1},after:{n:lv,nextSprint:false},st:{n:lv,nextSprint:false},correct:true,lv,delta:10,cm:1,sm:1,encouraged:i===0,b:{action:'success-up',n:8,key:`${i}_success-up_8`,size:244,y:650}}));
   fx.background(lanes);for(let i=0;i<count;i++){fx.seat(lanes,i,false);fx.seat(lanes,i,true)}fx.foreground(lanes);
  }
  for(let i=0;i<4;i++){const lane={i,x:384*(i+1),hit:true,active:true,ms:1200,supportMs:1233,before:{n:2},after:{n:0,nextSprint:false},st:{n:0,nextSprint:false},correct:false,lv:0,delta:-5,cm:1,sm:1,b:{action:'fail-down-quiz',n:5,key:`${i}_fail-down-quiz_5`,size:244,y:700}};const lanes=Array.from({length:4},(_,j)=>j===i?lane:{...lane,i:j,x:384*(j+1),hit:false,active:false});fx.background(lanes);fx.seat(lanes,i,false);fx.foreground(lanes)}
 } finally {global.Path2D=old}
});
test('标签使用正式贴图及原点锚定，旧绘制底板不再调用',async()=>{
 const {createPage07FX}=await import(pathToFileURL(path.join(asset,'fx-reference.mjs')).href);
 const calls=[],ctx=new Proxy({globalAlpha:1,drawImage(im,...args){calls.push([im.key,...args])}},{get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const keys=['labelHit8','labelSingle8','labelDouble8','labelStar1','labelStar2','labelStar3','labelCombo','labelFinal','labelPreview'];
 const images=Object.fromEntries(keys.map(key=>[key,{key}]));
 const fx=createPage07FX(ctx,images,anchors);
 const lane={i:0,x:384,hit:true,active:true,ms:200,before:{n:7},after:{n:8,nextSprint:true},st:{n:8,nextSprint:true},correct:true,lv:8,delta:30,cm:1.5,sm:2};
 const texts=[];ctx.fillText=text=>texts.push(text);
 fx.foreground([{...lane,after:{n:12},st:{n:12}}]);assert.ok(texts.includes('12'));assert.ok(calls.some(c=>c[0]==='labelHit8'));
 calls.length=0;fx.foreground([lane]);
 for(const key of ['labelHit8','labelStar1','labelStar2','labelStar3','labelCombo','labelFinal'])assert.ok(calls.some(c=>c[0]===key),key);
 calls.length=0;fx.foreground([{...lane,ms:1150}]);assert.ok(calls.some(c=>c[0]==='labelSingle8'));
 calls.length=0;fx.foreground([lane]);
 assert.deepEqual(calls.find(c=>c[0]==='labelHit8').slice(1),[-83,-39,166,80]);
 calls.length=0;fx.foreground([{...lane,active:false,lv:0,st:{n:12,nextSprint:true}}]);
 assert.deepEqual(calls.find(c=>c[0]==='labelDouble8').slice(1),[-54,-25,108,52]);
 assert.deepEqual(calls.find(c=>c[0]==='labelPreview').slice(1),[-68,-23,136,46]);
});
test('特效使用当前角色帧坐标、独立时间、按需延长及收尾',async()=>{
 const {api,g}=fixture();await api.load();api.reset(4);g.combo[2]=5;g.correctGot[2]=5;g.jumpAt[2]=2000;g.answered[2]=true;g.pose=[null,null,{action:'success-up',elapsed:800,bottom:400}];
 api.answer(g,2,true,{n:4,nextSprint:true},30,1.5,2);let l=api.lanes(g,2000);assert.equal(l[2].active,false);assert.equal(l[2].st.n,4);assert.equal(l[2].b.key,'2_success-up_19');assert.equal(l[2].b.y,478.2);
 l=api.lanes(g,2500);assert.equal(l[2].active,true);assert.equal(l[2].st.n,5);assert.equal(api.extraHold(2,1766),0);assert.equal(api.extraHold(2,900),600);assert.equal(api.endAt(2),2000+1000/30+1500);
 api.nextRound(4);assert.equal(api.endAt(2),0);
});

test('V4.10 加减分同为 72px，描边 10px',async()=>{
 const {createPage07FX}=await import(pathToFileURL(path.join(asset,'fx-reference.mjs')).href);
 const calls=[];
 const ctx=new Proxy({globalAlpha:1,strokeText(str){calls.push([str,this.font,this.lineWidth])}},{get:(o,k)=>k in o?o[k]:()=>{}});
 const fx=createPage07FX(ctx,{},anchors);
 for(const delta of [10,-5]){
   const state={n:0};
   fx.foreground([{i:0,x:384,hit:true,active:true,ms:350,before:state,after:state,st:state,correct:delta>0,lv:0,delta,cm:1,sm:1}]);
 }
 for(const score of ['+10','-5'])assert.ok(calls.some(([s,font,w])=>s===score&&font.startsWith('900 72px ')&&w===10));
});
