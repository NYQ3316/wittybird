// Only the teaching paper is animated here. The game owns the opening clock.
const EntryGuide=(()=>{
 const layer=document.createElement('canvas');
 layer.width=1920;
 layer.height=1080;
 layer.id='guide242';
 layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
 const ctx=layer.getContext('2d');
 const imgs=[];
 let loading;
 async function image(path){
   const img=new Image();
   img.src='assets/'+path+'.png';
   await img.decode();
   return img;
 }
 async function prepare(){
   const [parts]=await Promise.all([
     Promise.all(['box','clock','paper','chip0','chip1','chip2','chip3','chip4','chip5']
       .map(name=>image('quiz29/'+name)).concat(
         Array.from(['站立','蓄力','跳跃','摆臂'],pose=>image('shared/ui/question/guide/引导小人_'+pose)),
         image('shared/ui/question/quiz-mark-correct'))),
     BirdSequences.loadGuide(), RunWings.load()
   ]);
   const [clock,left,right,body]=RunWings.guideImages();
   if(![clock,left,right,body].every(img=>img.naturalWidth))return false;
   const frames=(action,count)=>Array.from({length:count},(_,i)=>
     BirdSequences.frame(action,(i+.5)*1000/BirdSequences.fps,false,0));
   imgs.push(null,clock,null,left,right,body,...parts.slice(0,9),
     ...frames('success-up',12),...frames('success-down',24),...parts.slice(9));
   return true;
 }
 function load(){
   return loading ||= prepare().catch(error=>{
     loading=null;
     console.warn('操作引导加载失败，保留原开场',error);
     return false;
   });
 }
function person(c,mode,u){
const jump=mode==='jump',lift=jump?Math.sin(Math.PI*limit((u-.2)/.6,0,1)):0;
let pose=0,side=1;
if(jump)pose=lift>.05?2:u>.085&&u<.815?1:0;
else if(u>=0){pose=3;side=Math.floor(u*2)%2?-1:1}
c.fillStyle='#21436421';c.beginPath();c.ellipse(0,1,82-24*lift,9,0,0,7);c.fill();
const i=imgs.length-5+pose,h=imgs[i].height*.66;
if(side<0){c.save();c.beginPath();c.rect(-90,-h*.61,180,h*.61);c.clip();c.scale(-1,1);stamp(i,0,-h/2,h);c.restore();c.save();c.beginPath();c.rect(-90,-h,180,h*.41);c.clip();stamp(i,0,-h/2,h);c.restore()}else stamp(i,0,-h/2-110*lift,h)
}const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
function pill(x,y,w,h,c){if(w<=0)return;ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,h/2);ctx.fill()}
function stamp(i,x,y,h,sx=1){let im=imgs[i],w=h*im.width/im.height*sx;ctx.drawImage(im,x-w/2,y-h/2,w,h)}
function pull(t,x,power){const pulse=0,n=1,units=[{v:power,pos:0}];ctx.save();
 const phase=t*19,by=342,lead=x+124+5*n+9*Math.sin(phase)-pulse*13;
 ctx.globalAlpha*=power;
 if(power){
  ctx.beginPath();ctx.moveTo(x,250);ctx.quadraticCurveTo(x+60,314+4*Math.sin(phase),lead,by);
  ctx.lineTo(lead+Math.max(0,...units.filter(b=>b.v).map(b=>b.pos))*95,by)
  ctx.lineCap='round';for(const [c,w] of [['#fffbed',12],['#b06123',7],['#fbbc50',4]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
 }
 ctx.save();ctx.translate(x,245-pulse*4);
 ctx.rotate(.12+.045*Math.sin(phase));
 stamp(1,0,0,103+pulse*8,1+n*.025+.024*Math.sin(phase));ctx.restore();
 units.forEach((b,i)=>{
  if(!b.v)return;
  let p=phase-i*1.02,scale=b.v*(1+.09*Math.sin(Math.PI*b.v));
  ctx.save();ctx.translate(lead+95*b.pos,by+9*Math.sin(p-.7)-pulse*6);ctx.scale(scale,scale);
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
function draw(t){
let c=ctx,j=t<3.2,u=j?t%1.6/1.6:t-3.2;
c.save();
c.shadowColor='#85502b55';c.shadowBlur=20;c.shadowOffsetY=12;
c.drawImage(imgs[8],0,0,940,60,220,46,1480,478);c.shadowColor='transparent';c.drawImage(imgs[8],0,60,940,110,220,524,1480,106);c.restore();
c.save();
// Reserve the ribbon and a margin for moving debris.
if(j){c.translate(960,119);c.scale(.84,.84);c.translate(-960,0)}
else c.translate(0,36);
c.save();
c.translate(1320,550);c.scale(1.22,1.22);person(c,j?'jump':'arm',j?u:(u-.72)/.72);c.restore();
c.save();
for(let x of [925,975]){c.lineCap='round';c.lineJoin='round';c.strokeStyle='#d7ad68';c.lineWidth=15;c.beginPath();c.moveTo(x,300);c.lineTo(x+30,330);c.lineTo(x,360);c.stroke()}
if(j){
let v=Math.min(1,Math.max(0,(u-.2)/.6)),y=Math.sin(v*Math.PI),d=(u-.491)*1.6;
stamp(15+(v<.5?Math.round(v*22):12+Math.round((v-.5)*46)),593,421-92*y,260);
if(d<0||(t<1.6&&u>.88)){c.save();if(d>0)c.globalAlpha*=(u-.88)/.12;stamp(6,593,143,147);c.restore()}
else{c.save();c.globalAlpha*=Math.max(0,1-d*2.2);
for(let i=0;i<6;i++){let k=i%2?1:-1;c.save();c.translate(593+k*(42+d*(210+i*53)),145+(i-2)*14-220*d+950*d*d);c.rotate(k*(d*8+i));stamp(9+i,0,0,48);c.restore()}c.restore();if(d>.035){c.save();c.globalAlpha*=(t>=1.6?1:limit((.61-d)*9,0,1));stamp(imgs.length-1,593,142,132+20*Math.sin(Math.PI*limit((d-.035)/.18,0,1)));c.restore()}}
}else{
c.translate(315,275);c.scale(1.43,1.43);c.translate(0,-245);
stamp(7,0,245,32);pill(24,239,360,12,'#d7d9cd');let x=384-230*limit((u-.20)/.84,0,1);
pill(24,239,x-24,12,'#359684');if(u>=1.04)pull(u,x,1)
}c.restore();c.restore()}
function paintGuide(ctx, ms, paint) {
  if (!ctx || typeof paint !== "function") return;

  const W = 1920;
  const H = 1080;
  const x = 220;
  const y = 46;
  const w = 1480;
  const h = 584;
  const t = Number.isFinite(ms) ? ms : 0;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (v) => {
    v = clamp(v, 0, 1);
    return v * v * (3 - 2 * v);
  };

  function drawPage(sec, alpha, offsetY, transform) {
    ctx.save();
    ctx.globalAlpha *= clamp(alpha, 0, 1);
    ctx.translate(x + w / 2, y + offsetY + h / 2);
    if (transform) {
      ctx.translate(transform.dx || 0, transform.dy || 0);
      ctx.rotate(transform.rotate || 0);
      ctx.scale(1, transform.scaleY || 1);
    }
    ctx.translate(-w / 2, -h / 2);

    ctx.translate(-x,-y);
    if(transform){
      const p=transform.peel;
      ctx.beginPath();ctx.moveTo(x,y+0.09*h*p);ctx.lineTo(x+w*p,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.closePath();ctx.clip();
    }
    paint(sec);ctx.restore()
  }
  function tear(sec,phase){
    const peel=smooth(phase/.34),fall=smooth((phase-.30)/.70);
    drawPage(sec,1-fall,300*fall,{peel,rotate:(-3*peel-8*fall)*Math.PI/180,scaleY:1-.22*fall})
  }
  if(t>=0&&t<400)drawPage(0,1,-(h+y)*(1-smooth(t/400)));
  else if(t>=400&&t<4400)drawPage(clamp((t-400)/1000,0,3.199),1,0);
  else if(t>=4400&&t<5000){drawPage(3.2,1,0);tear(3.199,(t-4400)/600)}
  else if(t>=5000&&t<9600)drawPage(clamp((t-5000)/1000+3.2,3.2,7),1,0);
  else if(t>=9600&&t<10400)tear(7,(t-9600)/800);
  if(t>=0&&t<9800){
    ctx.save();
    ctx.globalAlpha=1-smooth((t-9600)/200);
    ctx.translate(960,70-630*(1-smooth(t/400)));
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);ctx.fillStyle='#206962';ctx.beginPath();
      ctx.moveTo(189,-24);ctx.lineTo(275,-24);ctx.lineTo(256,10);ctx.lineTo(275,44);ctx.lineTo(189,44);ctx.fill();ctx.restore();
    }
    ctx.beginPath();ctx.roundRect(-223,-48,446,92,16);ctx.fillStyle='#164e50';ctx.fill();
    ctx.beginPath();ctx.roundRect(-223,-52,446,90,16);ctx.fillStyle='#237d71';ctx.fill();
    ctx.beginPath();ctx.roundRect(-215,-44,430,74,11);ctx.lineWidth=2;ctx.strokeStyle='#98d5b6';ctx.setLineDash([7,6]);ctx.stroke();
    ctx.font='900 54px "WittyBird Game Sans Extended","Microsoft YaHei",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff9df';ctx.globalAlpha*=smooth(Math.abs(t-4690)/105);ctx.fillText(t<4690?'看对答案就跳':'摆臂延长时间',0,-5);
    ctx.restore();
  }
  ctx.restore()
}

 function show(ms){
   if(ms<0 || ms>=10400){layer.remove();return;}
   if(!layer.isConnected)document.getElementById('ui').append(layer);
   paintGuide(ctx,ms,draw);
 }
 return {load,show,clear:()=>layer.remove()};
})();
