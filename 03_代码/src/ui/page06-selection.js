'use strict';
// PAGE-06：以原型坐标运行，所有状态随本次选科实例销毁。
const P06_BASE = 'assets/ui/page-06/v36/';
function p06Ease(t) { t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t); }
// 相对全遮挡交接点，选科与开赛共用同一条时间轴。
function p06Clouds(images,ms) {
  const keys=[[-500,1090,1120,1780],[-200,520,550,1175],[0,20,50,660],
    [150,-165,-135,460],[450,-765,-735,-155],[700,-1200,-1200,-600]];
  const k=keys.findIndex(row=>row[0]>=ms);
  images.forEach((el,i)=>{
    el.hidden=k<=0;
    if(k<=0)return;
    const a=keys[k-1],b=keys[k],p=(ms-a[0])/(b[0]-a[0]);
    el.style.transform='translateY('+(a[i+1]+p*(b[i+1]-a[i+1]))+'px)';
  });
}
const P06_LABELS = {
  chinese:{text:'语文',size:34}, math:{text:'数学',size:34}, english:{text:'英语',size:34},
  science:{text:'科学',size:34}, extra:{text:'课外知识',size:31},
  morals:{text:'道德与法治',size:28}, computer:{text:'计算机与AI',size:28}
};
window.Page06Selection = class {
  constructor(root, ids, count, done, avatars=[]) {
    if (!Array.isArray(ids) || ids.length < count || new Set(ids).size !== ids.length) {
      throw new Error('可选科目不足或存在重复，无法完成无放回补选');
    }
    this.root = root; this.ids = ids; this.count = count; this.done = done;
    this.startAt = performance.now(); this.positions = Array.from({length:count},(_,i)=>960+(i-(count-1)/2)*384);
    this.picks = Array(count).fill(null); this.jumps = Array(count).fill(null); this.caught = Array(count).fill(null);
    this.phase = 'playing'; this.confirming = false; this.completedPicks = false;
    this.missLandedAt = Array(count).fill(-Infinity);
    // 保留旧轨道跨度和判定窗口，飞翼宽度只用于绘制。
    this.speed = .154; this.left = -115; this.travel = (1920+222+8)/this.speed;
    // 同一间距贯穿开场和循环；确保每箱完全离开右侧后才从左侧重入。
    const gap = this.travel*this.speed/ids.length;
    this.entries = ids.map((_,i)=>(this.left-(960+(i-(ids.length-1)/2)*gap))/this.speed);
    this.lastEntry = this.entries[0];
    root.innerHTML = `<div class="p06-stage"><img class="p06-background" src="${P06_BASE}lake.png" alt="">
      <h1 class="p06-title" aria-label="跳跃选科">${[...'跳跃选科'].map(c=>c==='选'
        ? '<span class="p06-title-hit"><span class="p06-title-select">'+this.glyph(c)+'</span><span class="p06-guide"><img class="p06-guide-bird" alt="" src="'+P06_BASE+'guide.webp"></span></span>'
        : this.glyph(c)).join('')}</h1>
      <div class="p06-rail"></div><div class="p06-birds"></div><div class="p06-clouds"></div><div class="p06-seats"></div></div>`;
    // 保留原有鼠标/触屏跳跃能力，点击玩家所在区域，不增加可见按钮。
    root.querySelector('.p06-stage').onclick = event => {
      if (this.phase !== 'playing') return;
      const rect = this.stage.getBoundingClientRect();
      const x = (event.clientX-rect.left)*1920/rect.width;
      const y = (event.clientY-rect.top)*1080/rect.height;
      if (y < 700 || y > 1060) return;
      let nearest = -1, distance = 160;
      this.positions.forEach((position,i)=>{const d=Math.abs(position-x);if(d<distance){distance=d;nearest=i;}});
      if (nearest >= 0) this.jump(nearest);
    };
    this.guideTile = root.querySelector('.p06-title-select');
    this.stage = root.querySelector('.p06-stage'); this.title = root.querySelector('.p06-title');
    const image = (parent,src)=>{const el=document.createElement('img');el.className='p06-sprite';el.draggable=false;el.alt='';el.src=src;parent.append(el);return el;};
    this.initView(root,image,avatars);
    BirdSequences.loadJump?.(count).then(()=>{this.jumpReady=true;}).catch(()=>{});
    BirdSequences.loadIdle(count).then(()=>{this.idleReady=true;})
      .catch(error=>console.warn('选科待机加载失败，保留正式首帧',error));
    this.paint(this.startAt);
  }
  // 箱体离屏后按队列重新入场，时间计算不受掉帧影响。
  advance(elapsed) {
    const remaining=this.entries.filter(x=>x!==null).length;if(!remaining)return;
    for(;;){let index=-1,exit=Infinity;this.entries.forEach((entry,i)=>{if(entry!==null&&entry+this.travel<exit){index=i;exit=entry+this.travel;}});if(exit>elapsed)break;this.lastEntry=Math.max(exit,this.lastEntry+this.travel/remaining);this.entries[index]=this.lastEntry;}
  }
  trackX(i,elapsed) {const entry=this.entries[i];return entry===null||elapsed<entry||elapsed>=entry+this.travel?null:this.left+(elapsed-entry)*this.speed;}
  target(i,at) {const boxes=this.ids.map((id,index)=>({id,index,x:this.trackX(index,at-this.startAt)})).filter(b=>b.x!==null).sort((a,b)=>a.x-b.x);let hit=null,distance=Infinity;boxes.forEach((b,n)=>{const gap=Math.min(n?b.x-boxes[n-1].x:Infinity,n+1<boxes.length?boxes[n+1].x-b.x:Infinity);const spacing=Number.isFinite(gap)?gap:this.travel*this.speed/this.ids.length;const tolerance=Math.min(186,128+.62*Math.max(0,spacing-222),spacing*.55),dx=Math.abs(b.x-this.positions[i]);if(dx<=tolerance&&(!hit||dx<distance||(dx===distance&&b.index>hit.index))){hit=b;distance=dx;}});return hit;}
  jump(i) {if(this.phase!=='playing'||this.confirming||i<0||i>=this.count)return;const now=performance.now();this.resolve(now);if(this.phase==='playing'&&!this.picks[i]&&!this.jumps[i]){this.missLandedAt[i]=-Infinity;this.jumps[i]={at:now,checked:false};window.GameAudio?.effect('confirm');}}
  confirm() {if(this.phase!=='playing'||this.confirming)return;this.confirming=true;this.resolve(performance.now());}
  // 已起跳玩家先完成撞击，再按未占用科目无放回补齐。
  resolve(now) {
    if(this.phase!=='playing')return;
    const due=this.jumps.map((j,i)=>j&&!j.checked&&j.at+174<=now?{j,i}:null).filter(Boolean).sort((a,b)=>a.j.at-b.j.at||a.i-b.i);
    for(const {j,i} of due){j.checked=true;const at=j.at+174;this.advance(at-this.startAt);const hit=this.target(i,at);if(hit&&!this.picks[i]){window.GameAudio?.effect('brick');this.picks[i]={subject:hit.id,source:'manual'};this.caught[i]={...hit,at};this.jumps[i]=null;this.entries[hit.index]=null;}else if(!hit){window.GameAudio?.effect('miss');}}
    this.jumps.forEach((j,i)=>{if(j&&j.checked&&now>=j.at+384){this.missLandedAt[i]=j.at+384;this.jumps[i]=null;}});
    if(this.confirming&&!this.completedPicks&&!this.jumps.some(j=>j&&!j.checked)){
      const used=this.picks.filter(Boolean),pool=this.ids.filter(id=>!used.some(p=>p.subject===id));
      if(!used.length){const id=pool[Math.floor(Math.random()*pool.length)];this.picks=this.picks.map(()=>({subject:id,source:'auto'}));}
      else this.picks.forEach((p,i)=>{if(!p)this.picks[i]={subject:pool.splice(Math.floor(Math.random()*pool.length),1)[0],source:'auto'};});
      this.completedPicks = true;
    }
    if(this.picks.every(Boolean)&&!this.jumps.some(Boolean)&&!this.caught.some(hit=>hit&&now<hit.at+770)){
      const manual=this.picks.filter(p=>p.source==='manual').length;
      this.ending={at:now,manual}; this.phase='result';
      const title=manual===this.count?'科目已选定':manual?'科目已补齐':'已抽中科目';
      this.title.setAttribute('aria-label',title);
      this.title.innerHTML=[...title].map(c=>this.glyph(c)).join('');
    }
  }
  glyph(c) {return `<img src="${P06_BASE}title/${c}.webp" alt="${c}">`;}
  place(el,x,y,w,h) {
    el.style.width=w+'px';el.style.height=h+'px';el.style.transform=`translate3d(${x-w/2}px,${y}px,0)`;
  }
  // 跟随标题砖的实际动画进度，30% 顶起，62% 回位。掉帧不追播。
  syncGuideHit() {
    if (document.hidden || this.stage.dataset.guide !== 'true') return;
    const animation = this.guideTile?.getAnimations?.().find(item => item.animationName === 'p06-guide-hit');
    if (!animation || animation.playState !== 'running') return;
    const {progress,currentIteration} = animation.effect.getComputedTiming();
    if (progress == null || progress < .30 || progress >= .62 || currentIteration == null) return;
    if (this.lastGuideHit === currentIteration) return;
    this.lastGuideHit = currentIteration;
    window.GameAudio?.effect('brick');
  }
  paintIdle(g,i,pose,now) {
    if(this.idleReady){
      const src=BirdSequences.frame('idle',now-this.startAt,true,i).src;
      if(g.bird.src!==src)g.bird.src=src;
    }
    // 1280 逻辑画布转换到选科的 1920 舞台。
    const size=162.4*1.5*(pose.bh/200)*BirdSequences.scale(i,'idle');
    this.place(g.bird,pose.x,pose.foot-size*BirdSequences.footRow(i,'idle')/256,size,size);
  }
  initView(root,image,avatars) {
    this.rail=root.querySelector('.p06-rail');
    this.birds=root.querySelector('.p06-birds');
    this.seats=root.querySelector('.p06-seats');
    this.clouds=[0,1,2].map(i=>image(root.querySelector('.p06-clouds'),P06_BASE+'cloud'+i+'.png'));
    this.track=this.ids.map(id=>{
      const el=image(this.rail,P06_BASE+'normal/'+id+'.png');
      el.className='p06-sprite p06-wing';
      el.dataset.state='normal';
      return {id,el};
    });
    const span=(parent,cls,text='')=>{
      const el=document.createElement('span');
      el.className='p06-sprite p06-'+cls;el.textContent=text;parent.append(el);return el;
    };
    this.groups=this.positions.map((x,i)=>{
      const bird=image(this.birds,BirdSequences.idleStart(i));
      const fallback=window.GameAssets?.question('quiz-avatar-'+(i+1)) || 'assets/shared/ui/question/quiz-avatar-'+(i+1)+'.png';
      const avatar=image(this.seats,avatars?.[i]||fallback);
      avatar.onerror=()=>{avatar.onerror=null;avatar.src=fallback;};
      avatar.className='p06-sprite p06-avatar';
      const frame=image(this.seats,P06_BASE+'frame.webp');
      frame.className='p06-sprite p06-avatar-frame';
      this.place(frame,x,969,82,82);
      const plate=span(this.seats,'plate');
      const icon=image(this.seats,P06_BASE+'icons/'+this.ids[0]+'.png');
      icon.className='p06-sprite p06-icon';
      const stars=Array.from({length:6},()=>span(this.rail,'star','✦'));
      this.place(avatar,x,969,82,82);
      this.place(plate,x,966,169,89);
      return {bird,avatar,frame,plate,icon,stars,name:span(this.seats,'name'),miss:span(this.birds,'miss','？')};
    });
  }
  paintRail(now) {
    const playing=this.phase==='playing',elapsed=now-this.startAt;
    if(playing)this.advance(elapsed);
    const windows=this.positions.map((_,i)=>playing&&!this.confirming&&!this.picks[i]&&!this.jumps[i]?this.target(i,now+174):null);
    this.track.forEach(({id,el},i)=>{
      const hit=this.caught.find(h=>h?.index===i);
      const age=hit?now-hit.at:-1;
      const x=hit?hit.x:this.trackX(i,elapsed);
      el.hidden=!playing||x===null||age>=220;
      if(el.hidden)return;
      const state=hit?(age<45?'press':'hit'):windows.some(w=>w?.index===i)?'lit':'normal';
      if(el.dataset.state!==state){
        el.src=P06_BASE+state+'/'+id+'.png';
        el.dataset.state=state;
      }
      el.style.opacity=String(1-Math.max(0,(age-160)/60));
      this.place(el,Math.round(x),Math.round(545-79.5-40*p06Ease(age/120)),272,159);
    });
  }
  paintActor(g,i,now,t) {
    const hit=this.caught[i],jump=this.jumps[i],x=this.positions[i];
    const age=hit?now-hit.at:-1;
    const seated=t<3020&&(t>=0||age>=470);
    const miss=(now-this.missLandedAt[i])/700;
    g.miss.hidden=t>=0||miss<0||miss>=1;
    if(!g.miss.hidden){
      this.place(g.miss,x,657-8*miss,88,84);
      g.miss.style.opacity=String(Math.min(1,(1-miss)/.3));
    }
    if(seated){
      if(!g.sitting)g.bird.src='assets/characters/sit/'+i+'.png';
      g.sitting=true;
      this.place(g.bird,x,765,181*[107/181,107/180,113/180,129/181][i],181);
      return;
    }
    if(g.sitting){g.sitting=false;g.bird.src=BirdSequences.idleStart(i);}
    let foot=946,p=null;
    if(t>=3020){
      const r=Math.min(1,Math.max(0,(t-3250)/540));
      foot-=354*Math.sin(r*Math.PI/2);p=.14+.86*r;
    }else if(jump||hit){
      p=(hit?age+174:now-jump.at)/644;
      if(jump?.checked)p=174/644+(1-174/644)*(now-jump.at-174)/210;
      foot-=165*Math.sin(Math.PI*p)+[6,-10,8,18][i]*p06Ease(p*644/174)*(1-p06Ease((p*644-174)/120));
    }
    if(p===null||!this.jumpReady)return this.paintIdle(g,i,{x,foot,bh:200},now);
    const frame=BirdSequences.frame('success-up',Math.round((i<2?11:23)*p)*1000/24+.01,false,i);
    if(g.bird.src!==frame.src)g.bird.src=frame.src;
    const size=243.6*BirdSequences.scale(i,'success-up');
    this.place(g.bird,x,foot-size*BirdSequences.footRow(i,'success-up')/256,size,size);
  }
  paintPick(g,i,now,t) {
    const pick=this.picks[i],caught=this.caught[i],x=this.positions[i];
    const age=caught?now-caught.at:-1;
    g.stars.forEach((star,n)=>{
      star.hidden=age<60||age>=270;
      if(star.hidden)return;
      const spread=n%3-1;
      star.style.fontSize=28*Math.sin(Math.PI*(age-60)/210)+'px';
      this.place(star,caught.x+(n<3?-1:1)*(144-Math.abs(spread)*24),454+spread*62,32,32);
    });
    g.plate.hidden=age<570||t>=140;
    // 展开时整块底板以角色为中心，收起后头像与边框一起回中。
    const expanded=g.plate.hidden?0:p06Ease((age-570)/170)*(1-p06Ease(t/140));
    if(expanded!==g.expanded){
      g.expanded=expanded;
      g.plate.style.opacity=String(expanded);
      for(const el of [g.avatar,g.frame])this.place(el,x-35.5*expanded,969,82,82);
    }
    const iconX=x+36.5;
    g.icon.hidden=!pick||(t<0&&age<160)||t>=2850;
    g.name.hidden=t<0||t>=2850;
    if(g.icon.hidden)return;
    if(g.subject!==pick.subject){
      g.subject=pick.subject;
      g.icon.src=P06_BASE+'icons/'+g.subject+'.png';
      g.name.textContent=P06_LABELS[g.subject]?.text||g.subject;
    }
    if(t<0){
      const p=p06Ease((age-220)/150),v=p06Ease((age-220)/550);
      const size=61+58*p-69*v;
      g.icon.style.opacity=String(p06Ease((age-160)/60));
      this.place(g.icon,caught.x+(iconX-caught.x)*v+135*Math.sin(Math.PI*v),484-106*p+632*v-size/2,size,size);
      return;
    }
    const progress=p06Ease(t/500),u=1-progress,fade=1-p06Ease((t-2500)/350);
    const startX=pick.source==="manual"?iconX:x,startY=1010,endX=960+(i-(this.count-1)/2)*300,endY=414;
    const controlX=startX+235,controlY=startY-300;
    const cx=u*u*startX+2*u*progress*controlX+progress*progress*endX;
    const cy=u*u*startY+2*u*progress*controlY+progress*progress*endY;
    const size=50+78*progress**2;
    this.place(g.name,endX,502,300,64);
    g.name.style.opacity=String(fade*Math.max(0,(progress-.8)*5));
    g.icon.style.opacity=String(fade);
    this.place(g.icon,cx,cy-size/2,size,size);
  }
  paint(now) {
    const t=this.ending?now-this.ending.at:-1;
    this.paintRail(now);
    this.groups.forEach((g,i)=>{
      this.paintActor(g,i,now,t);
      this.paintPick(g,i,now,t);
    });
    this.stage.dataset.phase=this.phase;
    this.stage.dataset.guide=String(this.phase==='playing'&&!this.picks.some(p=>p?.source==='manual'));
    this.title.style.opacity=String(1-p06Ease((t-2500)/350));
    p06Clouds(this.clouds,t-3850);
  }
  tick(now) {
    if(this.phase==='finished')return;
    this.resolve(now);
    if(this.phase==='playing'&&!this.caught.some(Boolean))this.syncGuideHit();
    this.paint(now);
    if(this.phase==='result'&&now>=this.ending.at+3850){
      this.phase='finished';
      this.done(this.picks.map(p=>p.subject));
    }
  }
};
