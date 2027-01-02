// PAGE-07 uses a 1920-wide design space inside a scaled 1280 stage.
const RunWings = (() => {
 const canvas=document.createElement('canvas');
 canvas.id='runWings';
 canvas.width=1920; canvas.height=560;
 canvas.style.cssText='position:absolute;left:0;top:0;width:100%;height:auto;pointer-events:none;z-index:5';
 document.getElementById('ui').append(canvas);
 const ctx=canvas.getContext('2d');
 const names=['闹钟_受力','闹钟_回补', ...Array.from('黄绿蓝紫', c=>['左翼','右翼','身体'].map(k=>c+'鸟_'+k)).flat()];
 const imgs=[null];
 let ready=false, loading, current, units, last;
 function load(){
   return loading ||= Promise.all(names.map(name=>{
     const image=new Image();
     imgs.push(image);
     image.src='assets/shared/ui/question/run/'+name+'.png?v=1.243';
     return image.decode();
   })).then(()=>{ready=true}).catch(()=>console.warn('跑赢时间图层加载失败'));
 }
 function clear(){
   canvas.hidden=true;
   ctx.clearRect(0,0,canvas.width,canvas.height);
   current=null;
 }
 clear();
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
function pill(x,y,w,h,c){if(w<=0)return;ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,h/2);ctx.fill()}
function stamp(i,x,y,h,sx=1){let im=imgs[i],w=h*im.width/im.height*sx;ctx.drawImage(im,x-w/2,y-h/2,w,h)}
 function draw(s,now){
   if(!ready)return;
   if(current!==s){
     current=s; last=now;
     units=s.ids.map(()=>({v:0,pos:0}));
   }
   const dt=Math.max(0,now-last)/1000,t=(now-s.startMs)/1000;
   last=now;
   const age=(now-s.awardAt)/1000,back=age<1.18 && s.bonus>s.baseBonus;
   if(!s.running.some(Boolean)&&!back&&!units.some(b=>b.v)){
     if(!canvas.hidden)clear();
     return;
   }
   canvas.hidden=false;
   ctx.clearRect(0,0,canvas.width,canvas.height);
   const stage=canvas.getBoundingClientRect(),scale=1920/stage.width;
   if(!Number.isFinite(scale))return;
   const track=document.getElementById('timeTrack').getBoundingClientRect();
   const x=(document.getElementById('timeFill').getBoundingClientRect().right-stage.left)*scale;
   ctx.save();
   ctx.translate(0,(track.top+track.height/2-stage.top)*scale-245);
 let n=0;
 units.forEach((b,i)=>{
  const on=s.running[i];if(on){b.used=true;if(!b.v)b.pos=n;b.pos+=(n-b.pos)*(1-Math.exp(-16*dt));n++}
  b.v=s.done[i]?0:limit(b.v+(on?1:-1)*dt*6,0,1)
 });
 const power=Math.max(...units.map(u=>u.v)),pulse=back?Math.sin(Math.PI*Math.min(1,age/.42)):0;
 if(!power&&!back){ctx.restore();return;}
 if(back){
  const w=(s.bonus-s.baseBonus)*track.width*scale/s.durationMs;
  ctx.save();ctx.globalAlpha=limit((1.18-age)*3,0,1);
  pill(x-w,237,w,16,'#08ac87');pill(x-w+2,239,Math.max(0,w-4),6,'#77f5cb');ctx.restore()
 }
 const phase=t*16,by=342,lead=x+113+5*n+3*Math.sin(phase)-pulse*13;
 ctx.globalAlpha=back?1:power;
 if(power){
  ctx.beginPath();ctx.moveTo(x,250);ctx.quadraticCurveTo(x+60,314+4*Math.sin(phase),lead,by);
  ctx.lineTo(lead+Math.max(0,...units.filter(b=>b.v).map(b=>b.pos))*95,by)
  ctx.lineCap='round';for(const [c,w] of [['#fffbed',12],['#b06123',7],['#fbbc50',4]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
 }
 ctx.save();ctx.translate(x,245-pulse*4);
 ctx.rotate(back?pulse*-.26:.12+.045*Math.sin(phase));
 stamp(back?2:1,0,0,76+pulse*8,back?1:1+n*.025+.024*Math.sin(phase));ctx.restore();
 if(back&&age<.65){
  ctx.save();ctx.translate(x,245);ctx.fillStyle='#ffcf38';ctx.lineWidth=2.5;ctx.strokeStyle='#fff';
  for(const [dx,dy] of [[-61,-24],[57,-28],[-50,39]]){
    const v=Math.sin(age/.65*Math.PI);ctx.save();ctx.translate(dx*(.8+.4*v),dy);ctx.scale(v,v);ctx.beginPath();
    for(let i=0;i<8;i++){let r=i%2?4:14;ctx.lineTo(r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4))}
    ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
  }ctx.restore()
 }
 units.forEach((b,i)=>{
  if(!b.v)return;
  let p=phase-i*1.02,scale=b.v*(1+.09*Math.sin(Math.PI*b.v));
  ctx.save();ctx.translate(lead+95*b.pos,by+3*Math.sin(p-.7)-pulse*6);ctx.scale(scale,scale);
  ctx.shadowColor='rgba(255,255,255,.95)';ctx.shadowBlur=3;
  const w=imgs[5+i*3].width/240*89;
  stamp(5+i*3,0,0,89);
  for(let j=0;j<2;j++){
   const d=j?1:-1,px=d*(w/2-16),py=[7,10,8,5][i];
   ctx.save();ctx.translate(px,py);ctx.rotate(d*(.34+.89*Math.sin(p)));
   ctx.translate(-px,-py);stamp(3+i*3+j,0,0,89);ctx.restore()
  }
  ctx.restore()
 });
 ctx.restore()
}
 return {draw,clear,load, guideImages:()=>[imgs[1],...imgs.slice(3,6)]};
})();

// The adapter binds device identities to opaque match IDs. Input timestamps use performance.now().
window.QuizRunning=Object.freeze({
 ids:()=>Game.runIds?.slice() || [],
 input(event){
   if(!event || !Number.isFinite(event.timestamp) || Game.paused || Game.state!=='DROP' || !Game.runClock)return;
   Game.runClock.input({...event,timestamp:event.timestamp-Game.pauseOffset},Game.gameNow());
 },
 reset(){Game.runClock?.resetTracking(Game.gameNow());}
});

function syncRunAudio(game,clock,now){
 const audio=game.countdownAudio || Sfx.getTimerEl();
 if(clock.awardAt!==-Infinity && game.lastAward!==clock.awardAt && clock.bonus>clock.baseBonus){
   game.lastAward=clock.awardAt;
   if(now-clock.awardAt<420) Sfx.tone(880,.11,0,'sine',.08);
 }
 if(!audio || audio.ended || audio._gameAudioFailed)return;
 try {
   audio.preservesPitch=false;
   audio.playbackRate=Math.max(.4,Math.min(1,clock.rate));
   if(audio===game.countdownAudio){
     // A single three-second clip. Hold on rollback until the clock catches up, never replay a beat.
     const ahead=audio.currentTime*1000-(3000-clock.remaining);
     if(ahead>60){audio.pause();audio.runHeld=true;}
     else if(audio.runHeld && ahead<=0){audio.runHeld=false;audio.play().catch(()=>{});}
     if(ahead < -150 && audio.readyState>=2)audio.currentTime=(3000-clock.remaining)/1000;
   }
 }catch{/* Media support never gates play. */}
}
