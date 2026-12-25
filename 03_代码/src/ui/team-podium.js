// PAGE-30 V2.3: only a completed match can mount the podium.
window.TeamPodium = (() => {
const raw=window.TeamPodiumAssets;
function podiumFrame(age, length) {
  if (!Number.isFinite(age) || !Number.isFinite(length) || length <= 0) return 0;
  return Math.floor(Math.max(0, age) * 24 / 1000) % Math.floor(length);
}

// 末次鼓掌从各自的展翅或合掌衔接帧开始，帧号从零算起。
const clapStart=[54,49,58,64];
function podiumPose(age,i,win,tie,frames){
 const idle='idle'+i, first=(win?'entrance':'applause')+i;
 if(tie)return [idle,podiumFrame(age,frames[idle].length)];
 const frame=Math.floor(Math.max(0,age)*24/1000), length=frames[first].length;
 if(frame<length)return [first,frame];
 if(win)return [idle,(frame-length)%frames[idle].length];
 const start=clapStart[i];
 return [first,start+(frame-length)%(length-start)];
}

// Alpha >= 128 的动作尾帧 [可见高度, 底部留白]，每段动作固定缩放，保留起伏。
const podiumTails={
 entrance:[[342,0],[327,1],[341,0],[318,2]],
 idle:[[300,1],[294,1],[293,1],[293,2]],
 applause:[[284,0],[285,0],[280,0],[278,1]]
};
function podiumScale(i,action){
 const [height,pad]=podiumTails[action][i];
 return {scale:278/height,pad};
}
function paperTime(t) {
  if (!Number.isFinite(t) || t < 1060) return 0;
  return (t - 1060) % 3000;
}
function buildResult(g){
 if(!['red','blue','draw'].includes(g?.result)) return null;
 const scores={red:(g.players[0].correct+g.players[1].correct)*10,blue:(g.players[2].correct+g.players[3].correct)*10};
 const winner=g.result;
 return {winner,title:winner==='red'?'红队获胜':winner==='blue'?'蓝队获胜':'双方平局',scores};
}
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>x*x*(3-2*x),ramp=(t,a,b)=>smooth(clamp((t-a)/(b-a)));
function load(url){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(Error('图像载入失败'));im.src=url})}

// Warm the compressed frames during play with limited parallelism.
// The final draw selects four sequences using the actual result.
let preload;
const frameImages=new Map();
function frameImage(url){
 if(!frameImages.has(url))frameImages.set(url,load(url).catch(err=>{frameImages.delete(url);throw err}));
 return frameImages.get(url);
}
let warming=false;
async function warmFrames(){
 if(warming)return;
 warming=true;
 const queue=Object.values(raw.frames).flat().map(([url])=>url);
 await Promise.all(Array.from({length:3},async()=>{
   while(queue.length){
    const url=queue.shift();
    try{await frameImage(url)}catch{ /* retry on demand only */ }
   }
 }));
}
function warm(){
 if(!preload)preload=Promise.all(Object.entries(raw.assets).map(async ([key,url])=>[key,await load(url)])).then(Object.fromEntries).catch(err=>{preload=null;throw err});
 return preload;
}
async function mount(g,canvas,send){
 const result=buildResult(g);
 if(!result)return;
 const mode=['red','blue','draw'].indexOf(result.winner);
 const mark=document.createElement('canvas');
 mark.width=canvas.width;mark.height=canvas.height;
 mark.getContext('2d').drawImage(canvas,0,0);
 const ctx=canvas.getContext('2d'),F={};
 const tasks=[];
 for(let i=0;i<4;i++){
  const actions=mode===2?['idle']:mode===(i>>1)?['entrance','idle']:['applause'];
  for(const action of actions){
   const key=action+i;
   F[key]=[];
   raw.frames[key].forEach(([url,dx,lift],n)=>tasks.push(async()=>{F[key][n]=[await frameImage(url),dx,lift]}));
  }
 }
 const [A]=await Promise.all([warm(),...Array.from({length:10},async()=>{while(tasks.length)await tasks.shift()()})]);
 const controls=document.getElementById('podium');
 const actions=[...controls.querySelectorAll('.action')];
 for(const b of actions){
  for(const [name,img] of [['cold',A.normal],['hot',A.focus]]){
   const el=img.cloneNode();el.className=name;el.alt='';b.prepend(el);
  }
 }
 const gesture=window.A2Gesture?.mount(controls.querySelector('.pose'),true);
 controls.hidden=false;
 let enabled=false,chosen=1,sent=false,held=false,holdID=0;
 function select(i,focus=true){
  chosen=i;
  actions.forEach((el,j)=>{if(j===i)el.dataset.chosen='true';else delete el.dataset.chosen;});
  if(focus)actions[i].focus({preventScroll:true});
 }
 function reset(){
  cancelAnimationFrame(holdID);held=false;gesture?.(false,0);
 }
 function activate(i){
  if(!enabled||sent||document.hidden)return;
  sent=true;reset();send(i?'team-rematch':'team-close');
 }
 function raiseHands(both){
  if(!both||!enabled||sent||document.hidden){reset();return}
  if(held)return;
  held=true;select(1);gesture?.(true,0);
  const start=performance.now(),ms=window.page30Pose.holdMs;
  const duration=Number.isFinite(ms)&&ms>0?ms:1000;
  function progress(now){
   if(!held||sent)return;
   const p=clamp((now-start)/duration);
   gesture?.(true,p);
   if(p>=1)activate(1);else holdID=requestAnimationFrame(progress);
  }
  holdID=requestAnimationFrame(progress);
 }
 window.page30Pose.setBothHandsUp=raiseHands;
 window.addEventListener('blur',reset);
 window.addEventListener('pagehide',reset);
 document.addEventListener('visibilitychange',reset);
 actions.forEach((el,i)=>{
   el.onclick=()=>activate(i);
   el.onpointerenter=()=>{if(enabled&&!held)select(i,false)};
   el.onfocus=()=>{if(enabled)select(i,false)};
 });
 window.addEventListener('keydown',event=>{
   const k=event.key;
   if(!['ArrowLeft','ArrowRight','Enter',' '].includes(k))return;
   event.preventDefault();
   if(!enabled||event.repeat||sent||held)return;
   if(k.startsWith('Arrow'))select(k==='ArrowLeft'?0:1);else activate(chosen);
 });
 select(1,false);

function put(im,x,y,w=im.width,h=im.height,alpha=1){if(alpha<=0)return;ctx.globalAlpha=clamp(alpha);ctx.drawImage(im,x,y,w,h);ctx.globalAlpha=1}
function centered(im,x,y,s,a){const w=im.width*s,h=im.height*s;put(im,x-w/2,y-h/2,w,h,a)}
// 预先固定每张彩纸的运动参数，拖动进度或重播时，同一时刻的构图一致。
const paper=(()=>{
 let seed=3051;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const colors=['#ff6358','#ffce40','#fff0a1','#48d9c3','#ff8a50','#68b5ff','#ff779f'];
 return Array.from({length:156},(_,i)=>({side:i%2?1:-1,delay:rand()*105,travel:175+rand()*365,height:205+rand()*238,peak:.44+rand()*.27,fall:1.1+rand()*.83,drift:rand()*30+7,phase:rand()*6.28,spin:rand()*9+4,w:6+rand()*6,h:11+rand()*13,color:colors[Math.floor(rand()*colors.length)],front:i%5===0}));
})();
function scatter(t,front){
 if(mode===2||t<1060)return;
 t=1060+paperTime(t);
 const middle=mode===0?556:1364;
 for(const p of paper){
  if(p.front!==front)continue;
  const u=(t-1060-p.delay)/1000;if(u<0)continue;
  const q=u/p.peak,v=Math.max(0,u-p.peak),f=p.phase+u*p.spin;
  // 直接从肩部外侧展开两束扇面，无装置、无引线、无发射动画。
  const x=middle+p.side*(410-p.travel*(1-Math.exp(-2.8*u)))+p.drift*Math.sin(f*.64);
  const y=524-p.height*(q<1?q*(2-q):1)+395*(v/p.fall)**1.48+9*Math.cos(f);
  const alpha=ramp(u,0,.05)*(1-ramp(y,453,540))*(1-ramp(u,1.63,2.42))*(1-ramp(105-y,0,56));
  if(alpha<=0||Math.abs(x-middle)>430)continue;
  if(front&&y>177&&Math.abs(Math.abs(x-middle)-149)<104)continue;
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(f*.79);ctx.scale(.16+.84*Math.abs(Math.sin(f)),1);ctx.fillStyle=p.color;
  ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.fillStyle='rgba(255,255,255,.34)';ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h*.22);ctx.restore();
 }
}
const tie=mode===2,begin=tie?360:490,done=tie?910:1000,head=tie?940:1290,score=tie?1260:1800,keys=tie?1630:2450;
 let championPlayed=false,scorePlayed=false;
 function podiumAudio(ms){
  if(!tie&&!championPlayed&&ms>=begin){championPlayed=true;window.parent?.GameAudio?.effect('champion');}
  if(!scorePlayed&&ms>=score){scorePlayed=true;window.parent?.GameAudio?.effect('score');}
 }
function draw(t){
  ctx.setTransform(canvas.width/1920,0,0,canvas.height/1080,0,0);

 const fade=ramp(t,begin-175,begin+180);put(A.bg,0,0);scatter(t,false);
 for(let k=0;k<2;k++){
  const win=mode===k,x=204+k*808,y=win?527:616,p=clamp((t-begin)/(done-begin)),up=1-(1-p)**3;
  if(!p)continue;
  const dy=(1-up)*(win?330:241)-(tie?0:9*Math.sin(Math.PI*p)**2),alpha=ramp(p,0,.53);
  put(A.shade,x-19,798,742,74,alpha*up);put(A['plate'+mode+k],x,y+dy,704,win?322:233,alpha);
  for(let j=0;j<2;j++){
   const idx=2*k+j,cx=x+352+(j?1:-1)*(win?149:132);
   const [key,count]=podiumPose(t-done,idx,win,tie,F);
   const [bird,dx,lift]=F[key][count];put(A.shade,cx-93,y+10+dy,186,24,alpha*.55*(1-lift/120));
   const {scale,pad}=podiumScale(idx,key.slice(0,-1));
   const w=bird.width*scale,h=bird.height*scale;
   put(bird,cx+dx*scale-Math.floor(w/2),y+21+dy-h+pad*scale-lift,w,h,alpha);
  }

  const q=ramp(t,score,score+310);
  if(q){
   ctx.save();ctx.globalAlpha=q;
   ctx.font='900 82px Quiz,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=k?'#1657A4':'#AD3532';
   ctx.fillText((k?result.scores.blue:result.scores.red)+' 分',x+352,y+(win?134:104)+dy+12*(1-q),520);
   ctx.restore();
  }
  if(win){let a=ramp(t,done+80,done+350);put(A.spark,x+5,y-306,84,43,a);put(A.spark,x+620,y-216,84,43,a)}
 }
 scatter(t,true);
 const h=ramp(t,head,head+250),z=tie?1:1-.23*(1-h)+.05*Math.sin(h*Math.PI);
 centered(A['title'+mode],958,101.5+(1-h)*15,z,h);
 if(!tie)for(const [j,[x,y,n,w]] of [[630,125,3,16],[660,87,1,37],[695,56,2,20],[1241,83,1,39],[1282,53,2,21],[1266,124,3,16]].entries()){
  const a=ramp(t,head+100+j*32,head+380+j*32),im=A['tw'+n];centered(im,x,y,w/im.width*a*(1+.13*Math.sin((t-head)/130+j)),a)
 }

  put(mark,0,0,1920,1080,1-fade);
 const a=ramp(t,keys,keys+220);for(const b of actions){b.style.opacity=a;b.style.transform=`translateY(${(1-a)*12}%)`;b.disabled=a<1;b.style.pointerEvents=a<1?'none':'auto'}

  if(a===1&&!enabled){enabled=true;select(1)}
 }
 const start=performance.now();
 let lastFrame=0;
 function tick(now){
  if(sent||!canvas.isConnected)return;
  const ms=Math.max(0,now-start),frame=Math.floor(ms*24/1000);
  if(!enabled||frame!==lastFrame){
   lastFrame=frame;
   podiumAudio(ms);
   draw(ms);
  }
  requestAnimationFrame(tick);
 }
 draw(0);requestAnimationFrame(tick);
}
window.page30Pose={holdMs:1000,setBothHandsUp(){}};
return {buildResult,mount,warm,warmFrames};
})();
