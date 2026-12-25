// 两种颁奖场景共用同一束彩纸，调用方控制时钟和舞台坐标。
const drawAwardConfetti=(()=>{
const ramp=(t,a,b)=>{const v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*(3-2*v)};
// 预先固定每张彩纸的运动参数，拖动进度或重播时，同一时刻的构图一致。
const paper=(()=>{
 let seed=3051;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const colors=['#ff6358','#ffce40','#fff0a1','#48d9c3','#ff8a50','#68b5ff','#ff779f'];
 return Array.from({length:156},(_,i)=>({side:i%2?1:-1,delay:rand()*105,travel:175+rand()*365,height:205+rand()*238,peak:.44+rand()*.27,fall:1.1+rand()*.83,drift:rand()*30+7,phase:rand()*6.28,spin:rand()*9+4,w:6+rand()*6,h:11+rand()*13,color:colors[Math.floor(rand()*colors.length)],front:i%5===0}));
})();
return function drawConfetti(ctx,age,front,middle,solo=false){
 if(age<0||age>=2760)return;
 for(const p of paper){
  if(p.front!==front)continue;
  const u=(age-p.delay)/1000;if(u<0)continue;
  const q=u/p.peak,v=Math.max(0,u-p.peak),f=p.phase+u*p.spin;
  // 直接从肩部外侧展开两束扇面，无装置、无引线、无发射动画。
  const x=middle+p.side*(410-p.travel*(1-Math.exp(-2.8*u)))+p.drift*Math.sin(f*.64);
  const y=524-p.height*(q<1?q*(2-q):1)+395*(v/p.fall)**1.48+9*Math.cos(f);
  const alpha=ramp(u,0,.05)*(1-ramp(y,453,540))*(1-ramp(u,1.63,2.42))*(1-ramp(105-y,0,56));
  if(alpha<=0||Math.abs(x-middle)>430)continue;
  if(front&&y>177&&(solo?Math.abs(x-middle)<215:Math.abs(Math.abs(x-middle)-149)<104))continue;
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(f*.79);ctx.scale(.16+.84*Math.abs(Math.sin(f)),1);ctx.fillStyle=p.color;
  ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.fillStyle='rgba(255,255,255,.34)';ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h*.22);ctx.restore();
 }
};
})();
