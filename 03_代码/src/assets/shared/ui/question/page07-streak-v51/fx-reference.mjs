// PAGE-07 V5.1 | Four-seat Canvas reference. No game state or input writes.
// All positions in design pixels, all event ages in ms. See 开发装配规范.md.
// Reconstruct channel transitions from the jumps known at this frame. Group simultaneous
// arrivals and start each transition from the partition actually visible at that instant.
export function page07Zones(lanes){
 const high=lanes.map((v,i)=>({i,x:v.x,age:v.zoneAge ?? v.ms+1000/30,n:v.zoneN ?? (v.hit&&v.correct?v.after.n:0)}))
  .filter(v=>v.n>=5&&v.age>=0).sort((a,b)=>b.age-a.age||a.x-b.x);
 const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const plan=ids=>{const sorted=ids.slice().sort((a,b)=>a.x-b.x),out={};sorted.forEach((v,j)=>{out[v.i]={l:j?(v.x+sorted[j-1].x)/2:36,r:j+1<sorted.length?(v.x+sorted[j+1].x)/2:1884}});return out};
 let members=[],from={},target={},start=0;
 const at=t=>{const a=ease((t-start)/100),out={};for(const k of Object.keys(target)){const p=from[k]||target[k],q=target[k];out[k]={l:p.l+(q.l-p.l)*a,r:p.r+(q.r-p.r)*a}}return out};
 for(let j=0;j<high.length;){const time=-high[j].age,visible=at(time);let end=j+1;while(end<high.length&&Math.abs(high[end].age-high[j].age)<1e-7)end++;
  members.push(...high.slice(j,end));target=plan(members);from={};for(const k of Object.keys(target))from[k]=visible[k]||target[k];start=time;j=end;
 }
 const result=at(0);return lanes.map((_,i)=>result[i]||null);
}

export function createPage07FX(c,images,anchors){
'use strict';
const {trim,leleEarCenters:ears}=anchors;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t);
const WIN_RISE=200,MISS_HOLD=1000,levels=[2,3,5,8],exact=n=>levels.includes(n)?n:0;
let lv=[],level=0,crowded=false,positions=[];
const ease=t=>smooth(clamp(t)),tau=Math.PI*2,pi=Math.PI,xy=i=>positions[i] ?? 384*(i+1),names=['闹闹','皮皮','聪聪','乐乐'];
function image(k,x,y,w,h,a=0,op=1){let im=images[k];if(op<=0)return;c.save();c.translate(x,y);c.rotate(a);c.globalAlpha*=clamp(op);c.drawImage(im,-w/2,-h/2,w,h);c.restore()}
function text(v,x,y,sz,col){c.font='900 '+sz+'px "WittyBird Game Sans", "WittyBird Game Sans Extended", sans-serif';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(v,x,y-sz*.056)}
function wash(x,y,rx,ry,a,b){c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,a);g.addColorStop(.52,b);g.addColorStop(1,'#fff2a400');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
function star(x,y,r,rot=0){c.save();c.translate(x,y);c.rotate(rot);for(let j=0;j<2;j++){c.fillStyle=j?'#fffef1':'#ffad20';let v=r*(j?.73:1);c.beginPath();c.moveTo(0,-v);for(let k=0;k<4;k++){c.quadraticCurveTo(v*.14,-v*.14,v,0);c.rotate(pi/2)}c.closePath();c.fill()}c.restore()}
const paper='#fffffa',berry='#552065',mint='#43e6bc',pink='#ff4689',honey='#ffd944';
function strok(p,w,col){c.lineWidth=w;c.strokeStyle=col;c.stroke(p)}
function line(x,y,u,v,w,col){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
function duo(p,w,col){strok(p,w+7,paper);strok(p,w,col)}
function spark(x,y,r,a,col){if(r<1)return;c.save();c.translate(x,y);c.rotate(a);c.scale(r/30,r/30);let p=new Path2D('M0 -34 Q5 -6 28 0 Q4 5 0 34 Q-5 6 -28 0 Q-5 -5 0 -34Z');strok(p,7,paper);c.fillStyle=col;c.fill(p);c.restore()}
function badge(x,y,scale,rot,sy,col,letter='哈'){if(scale<.01)return;c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale*sy);c.textBaseline='middle';c.textAlign='center';c.font='900 144px "WittyBird Game Sans", "WittyBird Game Sans Extended", sans-serif';c.lineJoin='round';c.strokeStyle=berry;c.lineWidth=28;c.strokeText(letter,0,0);c.lineWidth=23;c.strokeStyle=paper;c.strokeText(letter,0,-7);c.lineWidth=7;c.strokeStyle=berry;c.strokeText(letter,0,-7);let g=c.createLinearGradient(0,-77,0,54);g.addColorStop(0,'#fff6b0');g.addColorStop(.32,col);g.addColorStop(1,col===honey?'#ff8c30':col===mint?'#19bcd7':'#ed3079');c.fillStyle=g;c.fillText(letter,0,-7);c.restore()}
function earPos(v){const b=v.b,k=b.size/256;return ears[b.n].map(([a,h])=>[v.x+(a-128)*k,b.y+(h-128)*k])}
function spring(x,y,d,v,col){c.save();c.translate(x,y);c.scale(d,1);for(let j=0;j<2;j++){let q=new Path2D(),w=19+j*21+9*v,H=25+j*12+13*v;q.moveTo(w,-H);q.quadraticCurveTo(w+21+9*v,0,w,H);duo(q,9-j*2,col)}c.restore()}
const STREAK_BASE=1000,STREAK_EXTRA=300,weak=false,classic=false,previous=false,oldSize=false;
// 前后景共用同一个席位时钟。保持起吹及收尾原速，将新增时间平滑分配在展开阶段。
function streakProgress(ms){
 const age=ms-WIN_RISE;
 const p=Math.max(0,Math.min(1,(age-265)/(395+STREAK_EXTRA)));
 return (age-STREAK_EXTRA*p*p*(3-2*p))/STREAK_BASE;
}
function shape(d,col){const p=new Path2D(d);c.fillStyle=col;c.fill(p)}
function rhythm(X,Y,t,m){for(let i=0;i<5;i++){let h=(12+28*(.52+.48*Math.cos(i*1.7+t*21)))*m;const x=X+i*15;line(x,Y-h,x,Y+h,12,paper);line(x,Y-h,x,Y+h,7,i%2?pink:mint)}}
// 独立编排主造型与跨场层。各段仅控制展开和收束，细节运动继续使用原时钟。
// [起势, 完全展开, 开始收束, 收束结束]，单位为到顶后的毫秒。
const cues49={
 rainbow:[80,335,994,1230], laughs:[82,325,951,1160],
 steam:[112,399,1027,1274],
 crown:[125,334,1038,1230], rocket:[213,322,1115,1255],
 meter:[153,332,1050,1230]
};
function cue49(age,key){
 const [a,b,c,d]=cues49[key];
 return ease((age-a)/(b-a))*(1-ease((age-c)/(d-c)));
}
function track49(age){
 // 单人笑声串的回程须衔接头顶最后一个「哈」。
 const [a,b,c,d]=cues49.laughs;
 if(age<=a)return .102*age/a;
 if(age<=b)return .102+.321*(age-a)/(b-a);
 if(age<=c)return .423+.087*(age-b)/(c-b);
 if(age<=d)return .510+.267*(age-c)/(d-c);
 return .777+.223*(age-d)/(1300-d);
}
function parade(u,motion){
 const a=[];
 for(let j=0;j<10;j++){
  const on=ease((u-.102-.027*j)/.078),off=1-ease((u-.51-.022*j)/.068);
  const z=on*off;if(z<.005)continue;
  const p=ease((u-.102)/.32),q=ease((u-.51)/.267);
  const x=1370-(1200-127*j)*p*(1-q);
  const y=360+12*Math.sin(j*1.54-22*motion)+8*(1-p);
  const k=(.52+.063*Math.cos(2.2*j-24*motion))*z*Math.min(1,p*1.32)*(1-q);
  if(k>.005)a.push({x,y,k,j});
 }
 return a;
}
function disk(x,y,r,col){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()}
function round(x,y,w,h,r,col){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()}
// 乐乐 8 连：按音箱转角、鼓点最大回弹和左右余量确定一对音箱的共同尺寸。
function speakerPose(X,Y,k,kick,bounce){
 const safeLeft=crowded?xy(3)-188:xy(2)+154;
 const half=Math.min(X-safeLeft,1920-X)-10;
 const wide=112+1.12*1.02*(121+168*.115);
 const fit=Math.min(.84,half/wide);
 return {offset:(76+36*k)*fit,cy:Y+(99-kick*14)*k*fit,size:k*bounce*(.94+.08*kick)*fit};
}
function stack(side,x,y,k,pulse,u){
 c.save();c.translate(x,y);c.rotate(side*(.085+.03*pulse));c.scale(side*k,k);c.translate(0,-12*pulse);
 image('cabinet',21,-11,200,290);
 for(let j=0;j<2;j++){let y=j?33:-60,r=j?55:32;disk(0,y,r+6,'#351948');disk(0,y,r+2,j?'#72ffe0':'#ffd666');disk(0,y,r-5,'#6d4397');disk(0,y,r-11,'#261844');c.beginPath();c.arc(0,y,r-8,3.5,5.85);c.lineWidth=4;c.strokeStyle='#d6afff';c.stroke();let a=(j?24:12)*(1+.27*pulse);disk(0,y,a+4,'#0d1630');disk(0,y,a,j?'#25baa5':'#f74786');disk(-2,y-4,a*.85,j?'#7bffdd':'#ff97c4');disk(-a*.35,y-a*.55,a*.22,paper)}
 // 柱形声浪随音箱底边律动，不穿过未答箱，不借用邻座空间。
 for(let j=0;j<3;j++){const h=12+14*(.5+.5*Math.sin(j*1.9+u*41)),x=44+j*23;line(x,171-h,x,171+h,15,paper);line(x,171-h,x,171+h,8,[mint,honey,pink][j])}
 c.restore()}
function bass(f){const {u,X,Y}=f,k=ease((u-.11)/.16)*(1-ease((u-.83)/.155));if(k<=0)return;
 const kick=Math.pow(.5+.5*Math.cos((u-.44)*pi*10),2),bounce=1+.12*Math.sin(pi*clamp((u-.18)/.14));
 c.save();c.globalAlpha*=k;const spread=cue49(f.age,'meter');
 // 上下使用不同半径，亮部在到达题匣和席位裁切线之前自然衰减为透明。
 const rx=crowded?Math.min(X-xy(3)+180,1920-X-8):Math.min(365,1920-X-12);
 const up=Math.max(1,Y-(crowded?429:309)),down=Math.min(315,(crowded?804:904)-Y);
 for(const dir of [-1,1]){
  c.save();c.translate(X,Math.round(Y));c.scale(rx,dir<0?up:down);
  const grad=c.createRadialGradient(0,0,.045,0,0,1);grad.addColorStop(0,'#fff3aee8');grad.addColorStop(.5,'#ffbb5c61');grad.addColorStop(1,'#ffda6400');c.fillStyle=grad;c.fillRect(-1,dir<0?-1:0,2,1);c.restore();
 }
 if(!crowded)for(let j=0;j<24;j++){
  const a=j*tau/24,dx=Math.cos(a),dy=Math.sin(a),rad=(j%2?238:346)*(1+.12*kick)*k;
  const len=Math.min(rad,rx/Math.max(.001,Math.abs(dx)),(dy<0?up:down)/Math.max(.001,Math.abs(dy)*.72));
  const p=new Path2D();p.moveTo(X+60*Math.cos(a-.22),Y+60*Math.sin(a-.22));p.lineTo(X+len*dx,Y+len*.72*dy);p.lineTo(X+60*Math.cos(a+.22),Y+60*Math.sin(a+.22));p.closePath();c.fillStyle=j%2?'#fff2a4':'#ffbd33';c.fill(p)
 }
 if(!crowded)for(let j=0;j<35;j++){let t=j/34,x=68+t*1220,ht=spread*(25+78*(.5+.5*Math.sin(13*t+u*24))**2+kick*25)*(.75+.25*Math.cos(50*t+u*10));if(ht<2)continue;
 for(let n=0;n<Math.min(8,Math.ceil(ht/16));n++){let col=n>5?honey:n>3?pink:mint;round(x-13,735-n*16,26,12,5,'#633d8d');round(x-12,733-n*16,24,10,4,col)}}
 if(!crowded)for(let j=0;j<16;j++){let t=(u*1.85+j*.319)%1,d=j%2?1:-1,x=X+d*(91+t*265),y=Y-73-165*Math.sin(t*pi)+j%3*60;if(y<314||x>1898)continue;c.save();c.translate(x,y);c.rotate(t*7);round(-8,-15,16,30,4,[mint,pink,honey,paper][j%4]);c.restore()}
 const pair=speakerPose(X,Y,k,kick,bounce);for(let d of [-1,1])stack(d,X+d*pair.offset,pair.cy,pair.size,kick,u);
 c.restore()}
function oldEars(f){let {L,ly,R,ry,u}=f;let loud=(.5+.5*Math.cos((u-.20)*pi*9))**2,z=ease((u-.035)/.09)*(1-ease((u-.55)/.19));if(z<=0)return;
 c.save();c.globalAlpha*=z;for(let d of [-1,1]){let x=d<0?L:R,y=d<0?ly:ry;c.save();c.translate(x,y);let k=(.6+.26*loud)*z;c.scale(k,k);spring(0,0,d,loud,d<0?mint:pink);c.restore()}c.restore()}
// 两次独立的弹开与收束，不随连胜次数持续加速。
function wavePose(u,j,side){
 const t=u-.032*j-.013*side;
 const beat=(a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
 const first=beat(.008,.115,.164,.325),second=beat(.294,.398,.492,.716);
 const live=ease((t-.006)/.095)*(1-ease((t-.704)/.185));
 const push=.78*first+second;
 return {live,push,k:live*(.61+.39*push),gap:4+push*6+j*(24+24*push)};
}
function earsOnly(f){
 if(weak)return oldEars(f);
 const {u,L,ly,R,ry}=f;
 // 音箱出场后让出轮廓；三连的右上方留给「哈」。
 const takeover=level===8?ease((u-.13)/.14):0;
 if(takeover>0){c.save();c.globalAlpha*=takeover;oldEars(f);c.restore()}
 if(takeover>=1)return;
 for(let side=0;side<2;side++)for(let j=0;j<2;j++){
  const {live,push,k,gap}=wavePose(u,j,side);if(!live)continue;
  const avoid=side&&level>=3?ease((u-.135)/.125)*(1-ease((u-.64)/.13)):0;
  c.save();c.globalAlpha*=live*(1-takeover);
  c.translate(side?R:L,(side?ry:ly)+avoid*49-7*push);
  c.scale(side?1:-1,1);c.translate(gap,0);c.rotate(.08*(1-push)-avoid*.16);
  image('echo'+side+j,40*k,0,80*k,200*k*(1-.18*avoid));c.restore();
 }
}
function laughToken(f){const {R,ry,u}=f,z=ease((u-.14)/.115)*(1-ease((u-.65)/.13));if(z<=0)return;
 let x=R+99+15*z,y=ry-56-37*z+10*Math.sin(22*u);if(crowded){x+=43;y=Math.max(505,y+33)}badge(x,y,.78*z,.22+.13*Math.sin(17*u),1,honey);spark(x+55,y-63,16*z,.32,mint);spark(x+68,y+42,12*z,.24,pink)}
function returnTrack(f){const {u:motion,X,L,band,age}=f,u=track49(age);
 const p=ease((u-.102)/.32),q=ease((u-.51)/.267);
 const left=1370-1200*p*(1-q),right=1370+q*(X-1370);
 if(!crowded&&u>.085&&u<.78){
  const vis=ease((u-.085)/.09)*(1-ease((u-.667)/.11));
  c.save();c.globalAlpha*=vis;
  for(let n=0;n<2;n++){
   const path=new Path2D();path.moveTo(left,360);
   for(let j=1;j<=60;j++){
    const r=j/60,xx=left+(right-left)*r;
    path.lineTo(xx,360+Math.sin(pi*r)*((n?1:-1)*9+6*Math.sin(xx*.024+motion*18)));
   }
   if(u<=.51)path.quadraticCurveTo(1430,360,L,481);
   else path.quadraticCurveTo(X,360,X,band-25);
   duo(path,6,n?mint:'#be73f8');
  }
  c.restore();
  for(const {x,y,k,j} of parade(u,motion))badge(x,y,k,.16*Math.sin(1.8*j+motion*16),1,[pink,honey,mint][j%3]);
  if(u>.421&&u<.6){const z=Math.sin(pi*(u-.421)/.179);for(let d of [-1,1])spark(left-77,360+32*d,16*z,.25,d<0?mint:honey)}
  if(u>.518){const r=ease((u-.52)/.255),k=.59*ease((u-.518)/.058)*(1-ease((u-.729)/.048));
   badge(170+(X-170)*r,360+10*Math.sin(2*pi*r)+(band-385)*ease((r-.82)/.18),k,.21*Math.sin(12*r),1,mint)}
 }
 if(u>.726){let a=clamp((u-.726)/.274),z=ease(a/.16)*(1-ease((a-.76)/.24)),squash=Math.sin(pi*clamp((a-.07)/.35)),hop=Math.sin(pi*clamp((a-.33)/.59));let height=band-26-46*hop;
 badge(X-4,height,(.54+squash*.21)*z,.13+hop*.44,.87-.52*squash,mint);
 for(let d of [-1,1]){for(let j=0;j<3;j++){let r=(j+1)*.36;let dx=Math.cos(r)*d,dy=-Math.sin(r);let ox=X+dx*82,oy=band+dy*60;line(ox,oy,ox+dx*42*z,oy+dy*42*z,10,paper);line(ox,oy,ox+dx*42*z,oy+dy*42*z,6,j%2?pink:honey)}spark(X+d*135,band+14-hop*24,21*z,d*.3,honey)}}}

function plume(x,y,sz,ang,warm=false){c.save();c.translate(x,y);c.rotate(ang);c.scale(sz,sz);let g=c.createLinearGradient(-15,-76,23,4);g.addColorStop(0,'#fffffe');g.addColorStop(.54,warm?'#fff5aa':'#e3faff');g.addColorStop(1,warm?'#ffbb48':'#7ec6f3');c.fillStyle=g;c.strokeStyle=warm?'#e79636':'#75bce4';c.lineWidth=1.6;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-28,-9,-29,-26,-25,-38);c.lineTo(-16,-33);c.lineTo(-23,-43);c.quadraticCurveTo(-19,-64,15,-86);c.quadraticCurveTo(28,-55,19,-36);c.lineTo(9,-31);c.lineTo(18,-31);c.quadraticCurveTo(16,-5,0,0);c.fill();c.stroke();c.beginPath();c.moveTo(3,10);c.quadraticCurveTo(-9,-31,12,-75);c.lineWidth=3.4;c.strokeStyle='#fff';c.stroke();c.restore()}
function cloud(x,y,scaleY){c.save();c.translate(x,y);c.scale(1,scaleY);c.shadowColor='#357ba143';c.shadowBlur=10;c.shadowOffsetY=6;for(let [dx,dy,r] of [[-97,1,33],[98,1,33],[-64,-11,44],[66,-12,43],[0,3,76],[-39,10,48],[42,11,47]]){let g=c.createRadialGradient(dx-8,dy-r*.38,3,dx,dy,r);g.addColorStop(0,'#ffffff');g.addColorStop(.68,'#f1fbff');g.addColorStop(1,'#b6e2ff');c.fillStyle=g;c.beginPath();c.ellipse(dx,dy,r,r*.68,0,0,tau);c.fill();c.shadowBlur=0;c.shadowOffsetY=0}c.restore()}
function cushion(x,feet,age){let u=age/1000,p=ease(u/.115)*(1-ease((u-.59)/.35));if(!p)return;let press=Math.exp(-(((u-.31)/.102)**2));c.save();c.globalAlpha=p;let y=Math.min(929,feet+11+18*(1-p));wash(x,y-15,175,66,'#e0fcffc2','#cefbff55');cloud(x,y,.84-.29*press);for(let s of [-1,1]){plume(x+s*(96+u*65),y-20-89*u,.67,s*(.7+u*.73));for(let j=0;j<3;j++){c.beginPath();c.fillStyle='#f6fdff';c.arc(x+s*(106+j*18+u*15),y-9-(20+j*14)*u,9-j*2,0,tau);c.fill()}}c.restore()}
function encourage(x,y,ms){const p=ease((ms-94)/190)*(1-ease((ms-925)/390)),q=ease((ms-72)/665);if(!p)return;c.save();c.globalAlpha=p;c.beginPath();c.rect(x-184,300,368,610);c.clip();wash(x,y,175,181,'#fff8b9e0','#ffe57670');for(let s of [-1,1]){let g=c.createLinearGradient(0,y-146,0,y+110);g.addColorStop(0,'#ffbf38');g.addColorStop(.54,'#fffcd0');g.addColorStop(1,'#73d7ff');c.fillStyle=g;c.beginPath();c.moveTo(x,y+111);c.quadraticCurveTo(x+s*173,y+101,x+s*138,y-87);c.quadraticCurveTo(x+s*127,y+80,x,y+111);c.fill();for(let j=0;j<3;j++){let z=ease((ms-110-j*62)/620);plume(x+s*(59+z*(67-j*10)),y+112-z*(195-j*62),.97-j*.14,s*(1.35-z*.96+j*.15),j!==2)}star(x+s*104,y-85-58*q,19,.21*s);star(x+s*151,y-12-70*q,10)}star(x,y-141,25);c.restore()}
function support(v){
 if(!v.active)return;
 const {b,ms,x}=v;
 if(b.action==='fail-down-quiz'){
  const cloudMs=v.supportMs ?? ms;
  c.save();clip(x-188,300,376,680);c.translate(x,0);c.scale(.88,1);cushion(0,b.y+(trim[b.key][1]-128)*b.size/256,cloudMs-MISS_HOLD);c.restore();
 }else if(v.encouraged&&ms>=94&&ms<1315){
  const [t,bt]=trim[b.key],mid=b.y+((t+bt)/2-128)*b.size/256;
  const shared=lv.some(n=>exact(n)>=5);
  c.save();if(shared){c.translate(x,mid+13);c.scale(.97,.8);c.translate(-x,-mid)}
  encourage(x,mid,ms);c.restore();
 }
}
function clip(x,y,w,h){c.beginPath();c.rect(x,y,w,h);c.clip()}
const pulse=(u,a,b)=>ease((u-a)/.107)*(1-ease((u-b)/.14));
function sprite(key,x,y,w,h,z,ang=0){if(z>.005)image(key,x,y,w*z,h*z,ang)}
function seatEffect(i,x,y,u,n,age){const beat=.5+.5*Math.sin(32*u),a=pulse(u,.012,.795),b=pulse(u,.168,.777),k=(n===8?cue49(age,'rocket'):pulse(u,.24,.815))*(1+.055*beat),big=n===8;
 const home=Math.max(590,Math.min(631,y));c.save();c.translate(x,home);wash(0,0,174,172,'#ffffced9','#fff4a838');
 if(i===0){
  for(let d of [-1,1]){c.save();c.scale(d,1);sprite('ribbon',75,69+9*beat,203,107,a*(.85+.14*beat),.39);sprite('sunstar',149,113-20*beat,51,51,a,.6*u);c.restore()}
  if(big)for(let d of [-1,1])sprite('rocket',d*121,4-12*beat,96,196,k,d*.19);
  if(n>=3)sprite('mill',-89,-95,105,105,b,14*u);
  if(u>.75)sprite('puff',27,120,95,76,Math.sin(pi*clamp((u-.75)/.25)),-.15);
 }c.restore()}
// 同屏长带只占题匣与答案箱之间的空隙；错峰时先让勾叉和飞出的答案纸通过。
function highway(i,z,u,lanes){let {l,r}=z;const w=r-l,amount=Math.max(3,Math.min(13,Math.floor(w/106))),x=xy(i),reach=cue49(lanes[i].ms-WIN_RISE,i===0?'rainbow':'laughs');
 if(reach<.015)return;c.save();clip(l+6,301,w-12,119);const mid=(r+l)*.5;let left=x+(l+31-x)*reach,right=x+(r-31-x)*reach;
 function safe(px){let op=1;for(const v of lanes)if(v.active&&v.ms<373)op=Math.min(op,Math.max(ease((Math.abs(px-v.x)-90)/60),ease((v.ms-300)/73)));return op}
 const cy=360;
 if(i===0){const count=Math.ceil(w/309);for(let j=0;j<count;j++){const span=(right-left)/count;c.save();c.globalAlpha*=safe(left+(j+.5)*span);image('ribbon',left+(j+.5)*span,cy,span*1.07,84*reach);c.restore()}}
 for(let j=0;j<amount;j++){const t=(j+.5)/amount,px=left+(right-left)*t,y=cy+8*Math.sin(j*1.68+u*20),a=reach*safe(px)*ease((lanes[i].ms-WIN_RISE-80-135*Math.abs((l+t*w)-x)/w)/105),rot=.18*Math.sin(j+24*u);if(a<.01)continue;
  if(i===0)sprite('sunstar',px,y,69,69,a,rot+u*3);
  if(i===3)badge(px,y,.52*a,rot,1,[pink,honey,mint][j%3]);
 }c.restore()}
// 逐帧取头顶与嘴部在原图内的位置，动画不改角色本身。
// 同一颗泡泡从喙尖长出，拉丝、脱离、上浮，最后顺着风飘走。时间相对于到顶。
const mix42=(a,b,t)=>a+(b-a)*t;
function gumFlight(v,u,j,zone){
 const big=v.lv===8,delay=big?.092:.105,age=u-.012-j*delay;
 if(age<0)return null;
 const b=v.b,k=b.size/256,mx=v.x-(b.n===11?2:0)*k,my=b.y+((b.n===11?104:92)-128)*k;
 const flight=big?.145:.218;
 const rad=[40,31,37,29,36,28][j],inflate=ease(age/.086),peel=clamp((age-.074)/flight),launch=clamp((age-.074-flight)/.362);
 const tail=1-ease((u-.755-j*.023)/.117),r=rad*inflate*tail;
 const baseX=mx-rad*.87*inflate,baseY=my+rad*.45*inflate;
 const left=v.x-zone.l>330,sign=left?-1:1;
 // 先绕过脸颊，在侧上方拐弯。空间不足时沿自己上空向右折返。
 const exitX=v.x-127,exitY=big?333:360;
 const bend=mix42(baseX,exitX,1-(1-peel)**2),rise=mix42(baseY,exitY,peel**1.75);
 const maxDist=left?exitX-zone.l-54:zone.r-exitX-54;
 const dist=Math.max(0,maxDist-j*Math.min(96,maxDist/6));
 const f=1-(1-launch)**1.6,arc=Math.sin(pi*launch);
 const x=bend+sign*f*dist,y=rise+(big?0:13)*arc+launch*(big?0:8*Math.sin(19*u+j*1.3));
 const radius=r*(1+.13*Math.sin(pi*peel))*(1-(big?.42:0)*ease((age-.129)/.09));
 return {x,y,r:radius,mx,my,age,peel,key:['gum','gumAqua','gumHoney','gum','gumAqua','gumHoney'][j]};
}
function gumStream(v,u,zone,lanes){
 const big=v.lv===8;
 for(let j=0;j<(big?3:5);j++){
  const q=gumFlight(v,u,j,zone);if(!q||q.r<.5)continue;
  const {x,y,r,mx,my,peel,key}=q;
  c.save();c.lineCap='round';
  if(peel>0&&peel<.37){const f=1-peel/.37;line(mx,my,x,y,13*f,'#fff8ef');line(mx,my,x,y,8*f,'#fa639c')}
  for(const other of lanes)if(other.i!==1&&other.active&&other.ms<360&&y<414)c.globalAlpha*=Math.max(ease((Math.abs(other.x-x)-75)/65),ease((other.ms-274)/86));
  const squeeze=.16*Math.sin(tau*peel);
  if(peel>.1&&peel<1){const trail= Math.sin(pi*peel),size=16*trail;
   image(key,x+(.56+.32*peel)*r,y+(.24+.88*peel)*r,size,size)}
  image(key,x,y,2*r*(1+squeeze),2*r*(1-squeeze),-.5*peel);c.restore();
 }
}
// 轻雾从护目镜两侧喷出，先短促聚拢，再向上变薄消散。
function mist43(j,x,y,w,h,rot,alpha){if(w>1&&alpha>.002)image('ccMist'+(j%3),x,y,w,h,rot,alpha)}
function side45(u,d){
 const t=u-(d>0?.033:0),on=ease((t-.012)/.16),off=ease((t-.764)/.195);
 return {on,off,life:on*(1-off),drift:ease((t-.175)/.61)}
}
function steam45(v,top,u,k){
 const key='vapor'+v.lv;
 for(const d of [-1,1]){
  const {on,off,life,drift}=side45(u,d);if(life<.001)continue;
  const beat=Math.sin(12*u+.86*d),x=v.x+d*(54*k+40*on+8*drift),y=top+94*k-19*on-16*drift-43*off+3*beat;
  const z=on*(1-.25*off)*(1+.036*beat);
  c.save();c.translate(x,y);c.scale(d,1);
  image(key,-37,21,114*z,94*z,-.34,life*.94);
  image(key,0,0,155*z,142*z,-.16+.05*beat,life);
  const air=ease((u-.105)/.175)*(1-ease((u-.70)/.19));
  image(key,24,-52-27*drift,69*z,59*z,.26,air*.88);
  image(key,40,-89-32*drift,31*z,28*z,-.35,air*.8);c.restore();
 }
}
function steamSides(v,top,u,k){
 if(!previous)return steam45(v,top,u,k);
 const base=top+53*k;
 for(const side of [-1,1])for(let j=0;j<3;j++){
  const p=clamp((u-.012-.218*j-(side===1?.056:0))/.488);if(p===0||p===1)continue;
  const life=ease(p/.21)*(1-ease((p-.48)/.52));
  const ox=v.x+side*(43*k+(oldSize?72:59)*(1-(1-p)**3)+(oldSize?9:6)*Math.sin(p*5.4+j));
  const oy=base-14-122*p*p-13*Math.sin(pi*p)+(oldSize?0:14);
  const r=(37+83*p)*life*(oldSize?1:1.58);
  mist43(j+(side===1?1:0),ox,oy,r*1.25,r*.92,-side*(.22+p*.57),life*.93);
  mist43(j+1,ox-side*(oldSize?29:39),oy+(oldSize?16:23),r*.65,r*.45,-side*.58,life*.82);
  mist43(j,ox+side*17,oy-(oldSize?29:44),r*.36,r*.32,side*.6,life*.73);
 }
}
function sky45(v,zone,u,lanes){
 const x=v.x,age=v.ms-WIN_RISE,[start,full,fade,endAt]=cues49.steam;c.save();clip(zone.l+3,301,zone.r-zone.l-6,119);
 for(const side of [-1,1]){
  const span=side<0?x-zone.l:zone.r-x,count=Math.max(1,Math.ceil((span-112)/103));
  for(let j=0;j<count;j++){
   const f=(j+.5)/count,travel=ease((age-start-108*f)/(full-start-108)),end=ease((age-fade-61*f)/(endAt-fade-61)),life=travel*(1-end);
   if(life<.003)continue;
   const px=x+side*(100+(span-102)*f*travel),y=363+8*Math.sin(j*1.92+u*9+side)+32*(1-travel)-12*end;
   const w=Math.min(139,2*(span-Math.abs(x-px)))*(1-.11*Math.sin(2.71*j)**2);
   let alpha=life;for(const other of lanes)if(other.active&&other.i!==2&&other.ms<365)alpha*=Math.max(ease((Math.abs(px-other.x)-87)/62),ease((other.ms-260)/105));
   image('vapor'+v.lv,px,y,w,Math.min(95,w*.82),side*.09,alpha*.92);
  }
 }c.restore();
}
function steamFlight(v,zone,u,lanes){
 if(!previous)return sky45(v,zone,u,lanes);
 const x=v.x;c.save();clip(zone.l+3,301,zone.r-zone.l-6,119);
 for(const d of [-1,1]){
  const w=(d<0?x-zone.l:zone.r-x),count=Math.max(2,Math.min(10,Math.round(w/96)));
  for(let j=0;j<count;j++){
   const p=clamp((u-.18-.039*j)/.506);if(p===0||p===1)continue;
   const a=ease(p/.15)*(1-ease((p-.66)/.33))*(1-ease((u-.79)/.18));
   const distance=oldSize?94+Math.max(0,w-146)*(1-(1-p)**1.55):112+Math.max(0,w-188)*(1-(1-p)**1.55),px=x+d*distance;
   let alpha=a;for(const other of lanes)if(other.active&&other.i!==2&&other.ms<365)alpha*=Math.max(ease((Math.abs(px-other.x)-87)/62),ease((other.ms-260)/105));
   const y=oldSize?362+11*Math.sin(6*p+j*.6+d)+27*(1-ease(p/.33)):359+6*Math.sin(6*p+j*.6+d)+10*(1-ease(p/.33)),sz=(.72+.15*Math.cos(j*2.18)+p*.25)*Math.min(1,w/390+.22);
   mist43(j,px,y,(oldSize?123:169)*sz,(oldSize?75:103)*sz,-d*.16,alpha*(oldSize?.89:.98));
   mist43(j+1,px-d*34*sz,y+12,(oldSize?64:89)*sz,(oldSize?38:55)*sz,-d*.4,alpha*.58);
  }
 }c.restore()
}
function tuft43(v,top,u,k,front){
 const big=v.lv===8,root=top+17*k,x=v.x,age=v.ms-WIN_RISE;
 const [begin,full,fade,finish]=cues49.crown;
 const strength49=big?ease((age-158)/134)*(1-ease((age-1060)/138)):0;
 const pop=(v.lv>=5?ease((age-116)/135):ease((u-(oldSize?.155:.191))/(oldSize?.157:.143)))*(1-ease((u-.803)/.174));
 const flex=1+.14*Math.sin(pi*clamp(v.lv>=5?(age-182)/148:(u-.239)/.154))+.045*Math.sin(23*u);
 if(!front)steamSides(v,top,u,k);
 if(v.lv<3||pop<.0001)return;
 function lock(id,dx,dy,angle,sx,sy,flip){
  if(sy<.002)return;
  // 羽根锚在镜框上方。外侧羽蓬横展，中央羽限制高度，留出题匣下沿。
  if(!oldSize){
   const outer=Math.abs(dy)>=12;
   const strength=strength49;
   if(outer){sx*=1.43;sy*=1.30;dx*=1.35;dy*=1.2}
   else if(front){sx*=1.67-.19*strength;sy*=1.53-.29*strength;dy-=3;angle+=.065}
   else{sx*=1.77-.31*strength;sy*=1.72-.35*strength;dx*=1.4;angle+=flip*.13}
  }
  c.save();c.translate(x+dx,root+dy);c.rotate(angle);c.scale(flip*sx,sy);image(previous?id:id+v.lv,12,-45,120,116);c.restore()
 }
 const f=strength49;
 if(!front){
  if(big)for(let j=2;j>=1;j--)for(let d of [-1,1]){
   const lag=(j-1)*44+(d>0?28:0);
   const b=ease((age-begin-lag)/(full-begin-72))*(1-ease((age-fade-(2-j)*25)/(finish-fade-25)));
   const wob=.09*Math.sin(22*u-j*1.54+d);
   lock(j===1?'ccCrown':'ccFlick',d*(7+j*4)*b,12*j,d*(.55*j+wob)*b,.95*b,(1.19+j*.045)*b,d);
  }
  lock('ccFlick',-6,2,-.12+.09*Math.sin(22*u-.8),.65*pop,(.69+.32*f)*pop*flex,-1);
  lock('ccSweep',8,6,.48+.095*Math.sin(21*u),.58*pop,(.60+.31*f)*pop,1);
 }else{
  const swing=.121*Math.sin(18*u)+.24*Math.sin(pi*clamp((u-.697)/.2));
  lock('ccCrown',-3,-2,.23+swing,(.72+.29*f)*pop,(.78+.32*f)*pop*flex,1);
 }
}
// 保持每颗泡泡的身份：嘴边充气、沿脸颊上浮、进入分区后依次停在同一条弧线上。
function bubble46(v,zone,u,j){
 const age=u-.006-j*.064;if(age<0)return null;
 const b=v.b,k=b.size/256,mx=v.x-(b.n===11?2:0)*k,my=b.y+((b.n===11?104:92)-128)*k;
 const inflate=ease(age/.055),peel=clamp((age-.05)/.144),fly=clamp((age-.194)/(.297-.037*j));
 const toLeft=v.x-zone.l>330,turn=v.x-127,edge=toLeft?zone.l+54:zone.r-54;
 const step=(edge-turn)/6,finish=edge-j*step;
 const ex=mix42(mx-28*inflate,turn,1-(1-peel)**2),ey=mix42(my+14*inflate,360,peel**1.79);
 const x=mix42(ex,finish,1-(1-fly)**1.6),y=ey+fly*(8*Math.sin(j*1.76+(u+.5*Math.max(0,v.ms-WIN_RISE-490)/1000)*11)+3*Math.sin(j*2.16));
 const hold=1-ease((u-.804-.014*j)/.094),cap=Math.min([46,37,44,36,43,36,40][j],Math.abs(step)*.49);
 const r=inflate*hold*mix42(31,cap,ease((age-.117)/.111));
 return {x,y,r,fly,peel,mx,my,key:['gum','gumHoney','gumAqua','gum','gumHoney','gumAqua','gum'][j]};
}
function stream46(v,zone,u,lanes){
 const row=[];
 for(let j=0;j<7;j++){
  const q=bubble46(v,zone,u,j);if(!q||q.r<.25)continue;
  let opacity=1;for(const a of lanes)if(a.i!==1&&a.active&&a.ms<365&&q.y<420)opacity=Math.min(opacity,Math.max(ease((Math.abs(q.x-a.x)-82)/64),ease((a.ms-260)/105)));
  row.push({...q,opacity,j});
 }
 c.save();c.lineCap='round';
 for(let j=1;j<row.length;j++){
  const a=row[j-1],b=row[j];if(b.fly<.65||Math.abs(a.x-b.x)<a.r+b.r+9)continue;
  const t=.5+.065*Math.sin(u*18+j);image(b.key,mix42(a.x,b.x,t),mix42(a.y,b.y,t)-4,20,20,0,Math.min(a.opacity,b.opacity,ease((b.fly-.65)/.35),a.r/25,b.r/25));
 }
 for(const q of row){const {x,y,mx,my,r,peel,key,opacity}=q;
  if(peel>0&&peel<.46){const t=1-peel/.46;line(mx,my,x,y,11*t,'#ff87b9')}
  const pulse=.12*Math.sin(tau*peel);image(key,x,y,r*2*(1+pulse),r*2*(1-pulse),-.18*peel,opacity);
 }
 c.restore();
}
// 皮皮高档独立计时；节点为 [距顶点毫秒, 原画进度千分值]。飞行和成型分开，收尾沿用原速。
const pipiKeys={
 5:[[0,0],[490,680],[568,758],[1117,817]],
 8:[[0,0],[347,551],[1067,767]],
 row:[[0,0],[490,680],[1104,804]],
 trio:[[0,0],[254,403],[570,737],[1055,755]]
};
function pipiPhase(age,track){
 const nodes=pipiKeys[track];
 for(let j=1;j<nodes.length;j++){
  const [a,x]=nodes[j-1],[b,y]=nodes[j];
  if(age<=b)return (x+(y-x)*(age-a)/(b-a))/1000;
 }
 const [t,u]=nodes[nodes.length-1];return (u+age-t)/1000;
}
function gum46(v,zone,u,lanes){
 const {b,x,lv:n}=v,k=b.size/256,mx=x-(b.n===11?2:0)*k,my=b.y+((b.n===11?104:92)-128)*k;
 const age=v.ms-WIN_RISE;
 if(n===5&&zone)stream46(v,zone,pipiPhase(age,'row'),lanes);
 const t=u-(n===5?.452:.012),a=ease(t/(n===5?.118:.186)),life=1-ease((u-.817)/.158);
 // 造型到位后，耳朵与泡膜仍按真实时间轻摆，不锁帧。
 const wave=n===5?t+.5*Math.max(0,age-490)/1000:t;
 const z=a*life*(1+.047*Math.sin(23*wave)+.061*Math.sin(pi*clamp((t-.096)/.143)));if(z<.003)return;
 const radius=(n===2?68:76)*z,cx=mx-radius*.87,cy=my+radius*.51;
 c.save();clip(x-187,302,374,506);
 if(n>=3)for(const side of [-1,1]){
  const dt=t-(n===5?.081:.152)-(side>0?.052:0),p=ease(dt/(n===5?.095:.125));if(!p)continue;
  const bounce=Math.sin(pi*clamp((dt-.045)/.128)),h=(side<0?116:125)*p*life*(1+.13*bounce+.04*Math.sin(21*wave));
  const ang=(side<0?-.43:.05)+.087*Math.sin(19*wave+side)+side*.14*bounce;
  const baseX=cx+radius*(side<0?-.48:.015),baseY=cy-.57*radius;
  const earX=baseX+Math.sin(ang)*h*.42,earY=baseY-Math.cos(ang)*h*.42;
  image(side<0?'gumHoney':'gumAqua',earX,earY,58*p*life,h,ang);
 }
 image('gum',cx,cy,2*radius,2*radius,0);
 if(n===5&&a>.1){for(let i=0;i<3;i++){const theta=.31+i*.32; spark(cx+radius*.7*Math.cos(theta),cy+radius*.7*Math.sin(theta),z*(i===1?15:8),theta,i===1?honey:paper)}}
 c.restore();
}
function accent(v,front,zone,lanes){
 const {i,b,x,lv:n}=v,high=i===1&&!classic&&(n===5||n===8),age=v.ms-WIN_RISE;
 const u=high?pipiPhase(age,n):streakProgress(v.ms);
 if(!v.active||!n||u<0||u>=1||b.action!=='success-up'||(i!==1&&i!==2))return;
 const k=b.size/256,top=b.y+(trim[b.key][0]-128)*k,beat=Math.sin((high&&n===8?u+.34*Math.max(0,age-347)/1000:u)*27),big=n===8;
 if(i===1&&!classic&&n!==8){if(front)gum46(v,zone,u,lanes);return}
 if(i===1&&front&&n>=5&&zone)gumStream(v,high?pipiPhase(age,'trio'):u,zone,lanes);
 c.save();clip(x-187,302,374,506);
 if(i===1){
  const cx=x+(b.n===11?-2:0)*k,cy=b.y+((b.n===11?104:92)-128)*k;
  const last=big?.299:n===5?.548:.018;
  const blow=ease((u-last)/(n>=5?.094:.19)),grow=big?ease((u-.403)/.148):0,life=1-ease((u-(big?.767:n===5?.828:.74))/(big?.055:n===5?.158:.177));
  const z=blow*(1+.057*beat),dx=cx-52*z*(1-grow),dy=cy+33*z*(1-grow)+(top+119-cy)*grow;
  const radius=(61*z*(1-grow)+(141+3*beat)*grow)*(big?1:life);
  if(front){if(n>=3){for(let side of [-1,1]){let p=ease((u-(n>=5?last+.049:.155)-(side>0?.044:0))/.122)*life;const r=(33+6*grow)*p;
   sprite('gumEar',dx+radius*((side<0?-1:-.51)*(1-grow)+side*.755*grow),dy+radius*((side<0?.43:-.96)*(1-grow)-.81*grow),2*r,2*r,1,side*.13)}}}
  if(front){
   if(grow<1&&radius>1){c.save();c.globalAlpha=(1-grow)**3;sprite('gum',dx,dy,2*radius,2*radius,1);c.restore()}
   if(grow>0&&life>0){c.save();c.globalAlpha=(1-(1-grow)**3)*life;sprite('gumShell',dx,dy,2*radius,2*radius,1);c.restore()}
   if(big&&u>.772){const t=clamp((u-.772)/.208),p=Math.sin(pi*t);c.save();c.globalAlpha=p;sprite('gumPop',x,top+119,350,350,.86+.14*t,0);c.restore();for(let j=0;j<9;j++){const a=j*tau/9,r=108+51*t;sprite(j%2?'gumEar':'gumAqua',x+r*Math.cos(a),top+119+r*Math.sin(a),38,38,p)}}
  }
 }else tuft43(v,top,u,k,front);
 c.restore()}
function effects(lanes,zs){const count=lv.filter(Boolean).length;crowded=count>1;
 for(const v of lanes){const {i,b,x,lv:n}=v,age=v.ms-WIN_RISE,u=streakProgress(v.ms);if(!v.active||!n||u<0||u>=1||b.action!=='success-up')continue;
 const [t,bt]=trim[b.key],y=b.y+((t+bt)/2-128)*b.size/256;
 c.save();c.lineCap='round';c.lineJoin='round';c.globalAlpha=ease(u/.055)*(1-ease((u-.94)/.06));
 if(i===2&&zs[i])steamFlight(v,zs[i],u,lanes);else if(i!==1&&zs[i]&&!(i===3&&!crowded))highway(i,zs[i],u,lanes);
 if(i!==3){clip(x-188,421,376,391);if(i===0)seatEffect(i,x,y,u,n,age)}else{
  level=n;const [[L,ly],[R,ry]]=earPos(v),X=(L+R)/2,Y=(ly+ry)/2,band=b.y+b.size*(4/256-.5),f={u,X,Y,L,ly,R,ry,band,age};
  if(crowded){clip(x-188,421,568,391);if(n===8)bass(f);
   if(n>=5&&track49(age)>.726){c.save();c.translate(0,Math.max(0,532-band));c.scale(1,1);returnTrack(f);c.restore()}if(n>=3)laughToken(f);earsOnly(f)
  }else{clip(0,293,1920,627);if(n===8)bass(f);if(n>=5)returnTrack(f);if(n>=3)laughToken(f);earsOnly(f)}
 }c.restore()}}
function ink(str,x,y,sz,fill,border,width){
 c.save();c.font='900 '+sz+'px "WittyBird Game Sans", "WittyBird Game Sans Extended", sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=border;c.fillStyle=fill;
 const base=y-sz*.056;if(width)c.strokeText(String(str),x,base);c.fillText(String(str),x,base);c.restore()
}
// 标签素材按左上角起算的指定锚点绘制；缺图不回退到程序图形。
function labelImage(key,w,h,px,py){const im=images[key];if(im)c.drawImage(im,-px,-py,w,h)}
const colors50=[[2,'#137997'],[3,'#2352af'],[5,'#a54509'],[8,'#9b2554']];
function tone(n){return colors50[n>=8?3:n>=5?2:n>=3?1:0]}
function tag50(n,x,y,k,alpha){if(n<2||alpha<=.001)return;
 c.save();c.globalAlpha*=alpha;c.translate(x,y);c.scale(k,k);c.rotate(-.055);
 const [tier,dark]=tone(n),wide=n>9;
 labelImage('label'+(wide?'Double':'Single')+tier,wide?108:92,52,wide?54:46,25);
 ink(n+'连',0,0,36,'#fffef8',dark,4);c.restore()
}
function badge50(n,x,y,t,count){
 const [,dark]=tone(n),pop=ease((t-48)/145),depart=ease((t-859)/332);
 const r=pop*(1-depart);if(r<.001)return;
 c.save();c.translate(x-65+depart*180,y+163*depart-11*Math.sin(pi*depart));
 const k=(.66+.34*pop+.094*Math.sin(pi*pop))*(1-.53*depart);c.scale(k,k);c.rotate(-.07);c.globalAlpha*=pop*(1-ease((depart-.64)/.31));
 labelImage('labelHit'+n,166,80,83,39);
 const numeral=String(count);
 ink(numeral,count>=10?-26:-22,-6,count>=10?48:72,'#fffce7',dark,7);ink('连',27,1,48,'#fff',dark,5);
 function labelStar(id,x,y,w,h,px,py,rot,scale=1){c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale);labelImage('labelStar'+id,w,h,px,py);c.restore()}
 labelStar(1,-67,-30,42,55,21,27,-.09,(14+.8*Math.sin(t*.018))/14.8);
 if(n>=5)labelStar(2,64,-30,35,45,18,22,.15);
 if(n===8)labelStar(3,-82,12,26,34,13,17,.2);c.restore()
}
function reward50(v){const {x,ms:t,delta,lv:n,correct,cm,sm}=v;
 const life=ease((t-120)/111)*(1-ease((t-770)/125));if(life<.002)return;
 const y=812+20*(1-life)-8*ease((t-460)/390),isBig=!!n;
 c.save();c.globalAlpha*=life;
 if(!correct){ink(String(delta),x+123,880-32*life,72,'#b93548','#fff9ee',10);c.restore();return}
 const hot=cm>1||sm>1,caption=[cm>1?'连对 ×'+cm:'',sm>1?'决胜 ×2':''].filter(Boolean);
 ink('+'+delta,x+(isBig?89:0),y,72,hot?'#bd5205':'#087355','#fffdf1',10);
 if(caption.length){const both=caption.length===2;
  for(let j=0;j<caption.length;j++){
   const label=caption[j],isFinal=label.startsWith('决'),cx=x+(both?(j?82:-72):0);
   c.save();c.translate(cx,879);labelImage(isFinal?'labelFinal':'labelCombo',isFinal?140:162,46,isFinal?70:81,23);ink(label,0,0,30,isFinal?'#fff3ac':'#ffffff','#fff',0);c.restore();
  }
 }
 c.restore()
}
function feedback(v){const {x,ms:t,active,lv:n,before,after,st}=v;
 const tagX=x+115,tagY=950,burst=active&&n>0;
 if(burst){
  tag50(before.n,tagX,tagY,1,1-ease(t/105));badge50(n,x,792,t,after.n);
  tag50(st.n,tagX,tagY,1+.10*Math.sin(pi*clamp((t-1090)/195)),ease((t-1070)/120));
 }else if(active&&!v.correct){tag50(before.n,tagX,tagY,1,1-ease(t/140))}
 else tag50(st.n,tagX,tagY,1,1);
 // 决胜提示只依赖个人累计正确次数，连对中断不抹除决胜资格。
 if(st.nextSprint){
  const fade=active&&v.correct?ease((t-1040)/135):1;
  c.save();c.globalAlpha*=fade;c.translate(x-94,949);labelImage('labelPreview',136,46,68,23);ink('决胜 ×2',0,0,30,'#fff4b7','#fff',0);c.restore()
 }
 if(active)reward50(v)
}

// Pass the existing world painters as callbacks. Provide lanes sorted by seat, not hit time.
function prepare(lanes){
 positions=lanes.map(v=>v.x);crowded=lanes.filter(v=>v.hit && (!v.correct || v.lv)).length>1;
 lv=lanes.map(v=>v.hit?(v.correct?v.lv:-1):0);
 return page07Zones(lanes);
}
function draw(lanes,world){
 const zs=prepare(lanes);
 c.save();try{
  effects(lanes,zs);world.question();
  for(const v of lanes)world.box(v);
  for(const v of lanes){accent(v,false,zs[v.i],lanes);support(v);world.actor(v);accent(v,true,zs[v.i],lanes)}
  for(const v of lanes)feedback(v);
 }finally{c.restore()}
}
function background(lanes){const zs=prepare(lanes);effects(lanes,zs)}
function seat(lanes,i,front){const zs=prepare(lanes),v=lanes[i];if(!v)return;accent(v,front,zs[i],lanes);if(!front)support(v)}
function foreground(lanes){prepare(lanes);for(const v of lanes)feedback(v)}
return {draw,background,seat,foreground};
}
