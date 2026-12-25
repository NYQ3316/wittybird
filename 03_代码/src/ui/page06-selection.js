'use strict';
// PAGE-06：以原型坐标运行，所有状态随本次选科实例销毁。
// 箱体改为「空箱底板 + 独立科目图标 + 实时文字」三层。底板按轨道显示尺寸 222×179 输出，
// 原 494×400 稿的字号 76/68/62 与坐标按 222/494 等比换算为 34/31/28，舞台观感不变。
const P06_LABELS = {
  chinese:{text:'语文',size:34}, math:{text:'数学',size:34}, english:{text:'英语',size:34},
  science:{text:'科学',size:34}, extra:{text:'课外知识',size:31},
  morals:{text:'道德与法治',size:28}, computer:{text:'计算机与AI',size:28}
};
window.Page06Selection = class {
  constructor(root, ids, count, done) {
    if (!Array.isArray(ids) || ids.length < count || new Set(ids).size !== ids.length) {
      throw new Error('可选科目不足或存在重复，无法完成无放回补选');
    }
    this.root = root; this.ids = ids; this.count = count; this.done = done;
    this.startAt = performance.now(); this.positions = Array.from({length:count},(_,i)=>960+(i-(count-1)/2)*384);
    this.picks = Array(count).fill(null); this.jumps = Array(count).fill(null); this.caught = Array(count).fill(null);
    this.slots = Array(count).fill(null); this.phase = 'playing'; this.confirming = false; this.completedPicks = false;
    this.missLandedAt = Array(count).fill(-Infinity); this.pickOrder = [];
    // 按参考稿校准箱底与鸟头的 128px 间距。
    this.speed = .154; this.width = 222; this.height = 222*380/470; this.top = 635-this.height;
    this.left = -115; this.travel = (1920+222+8)/this.speed;
    // 同一间距贯穿开场和循环；确保每箱完全离开右侧后才从左侧重入。
    const gap = this.travel*this.speed/ids.length;
    this.entries = ids.map((_,i)=>(this.left-(960+(i-(ids.length-1)/2)*gap))/this.speed);
    this.lastEntry = this.entries[0];
    root.innerHTML = '<div class="p06-stage"><img class="p06-background" src="assets/shared/backgrounds/lake-day-stage.png" alt=""><h1 class="p06-title">跳跃<span class="p06-title-hit"><span class="p06-title-select">选</span><span class="p06-guide" aria-hidden="true"><img class="p06-guide-bird" alt="" draggable="false" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABwAAAA8BAMAAACHj8eRAAAAMFBMVEUDBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz0DBz31VHRYAAAAEHRSTlMAESIzRFVmd4iZqrvM3e7/dpUBFQAAAV1JREFUeNp90r1KA0EUhuF3JybiTxHEziZegOINKLGzEXIBglpZWJgLsLCxjd6BsRC0MrYWJoilioJgGdDCQiFBMD+6m89iZrOzCJ7uYebMnDlnINjV+ybDWJQUFWMFTUnqxMxKklRyzFk+OmYsu1YmqtqcODl3e1aXtJDcNdKMzzIAYRkKCbmM91kO8CLYbkrRSd6pYq9+tl6Vi2uvSkmDIrAzpF4JMmFyZjTNnLy44Nxnj5bPyJAqyDR8hqbqs2/y6c3tVHJ69Q/b/1Bptsydz6sg1/e4jP+kHjCecA9gLdaNzVi3+nJTKCQDMUA+TdeBH3db3eY6jsUnHwJwELMLMJqUUfYXpR5B9tt/gsn6D9xITwET+qpBpe8G3jl6A4LChGXVNdk0JSkcdnxGko6TL6qPexWHnzDgacn7k0r2QWb/E2Br5fQBYF5SY1LSCxiYBdoAU+D6XspKqsEv/LwhQvXBcesAAAAASUVORK5CYII="></span></span>科</h1><div class="p06-rail"></div><div class="p06-birds"></div><div class="p06-boxes"></div><div class="p06-seats"></div></div>';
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
    const asset = name=>'assets/ui/page-06/'+name+'.png?v=1.148';
    const setBoxState = (box,state,id) => {
      const key = state+'|'+id;
      if (box.key === key) return;
      box.key = key;
      box.base.src = asset(state === 'lit' ? 'empty-lit' : state === 'selected' ? 'empty-selected' : 'empty-normal');
      box.icon.src = asset('subjects/'+id);
      const label = P06_LABELS[id];
      box.label.textContent = label ? label.text : id;
      box.label.style.fontSize = (label ? label.size : 28)+'px';
      // 规格：常态/照亮 #203957，已选 #FFFDF0；照亮只改纸袋光效，不改字号与位置。
      box.label.style.color = state === 'selected' ? '#FFFDF0' : '#203957';
    };
    const makeBox = (parent,id,state) => {
      const rootBox = document.createElement('div');rootBox.className='p06-sprite p06-box-group';parent.append(rootBox);
      const art = document.createElement('div');art.className='p06-box-art';rootBox.append(art);
      const base = document.createElement('img');base.className='p06-box-base';base.draggable=false;base.alt='';art.append(base);
      const icon = document.createElement('img');icon.className='p06-box-icon';icon.draggable=false;icon.alt='';art.append(icon);
      const label = document.createElement('span');label.className='p06-box-label';art.append(label);
      const box = {root:rootBox,art,base,icon,label,key:''};
      setBoxState(box,state,id);
      return box;
    };
    this.setBoxState = setBoxState;
    // V1.5 箱子素材改为分层：轨道常态与照亮态各由空箱底板 + 独立图标 + 实时文字组成。
    this.track = ids.map(id=>({normal:makeBox(root.querySelector('.p06-rail'),id,'normal'),lit:makeBox(root.querySelector('.p06-rail'),id,'lit')}));
    this.groups = Array.from({length:count},(_,i)=>({bird:image(root.querySelector('.p06-birds'),BirdSequences.idleStart(i)),box:makeBox(root.querySelector('.p06-boxes'),ids[0],'normal'),seat:document.createElement('div'),miss:document.createElement('span')}));
    this.groups.forEach(g=>{g.seat.className='p06-seat';g.seat.innerHTML='<span class="p06-seat-empty">+</span>';root.querySelector('.p06-seats').append(g.seat);g.miss.className='p06-miss';g.miss.textContent='？';g.miss.setAttribute('aria-hidden','true');root.querySelector('.p06-birds').append(g.miss);});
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
  // 中央等待队列按席位顺序平滑重排。
  slotX(slot,now) {const t=Math.max(0,Math.min(1,(now-slot.at)/300));return slot.from+(slot.to-slot.from)*(t*t*(3-2*t));}
  reflow(now) {const list=this.pickOrder,old=this.slots;this.slots=Array(this.count).fill(null);list.forEach((i,rank)=>{const to=960+(rank-(list.length-1)/2)*232;this.slots[i]={from:old[i]?this.slotX(old[i],now):to,to,at:now};});}
  jump(i) {if(this.phase!=='playing'||this.confirming||i<0||i>=this.count)return;const now=performance.now();this.resolve(now);if(this.phase==='playing'&&!this.picks[i]&&!this.jumps[i]){this.missLandedAt[i]=-Infinity;this.jumps[i]={at:now,checked:false};window.GameAudio?.effect('confirm');}}
  confirm() {if(this.phase!=='playing'||this.confirming)return;this.confirming=true;this.resolve(performance.now());}
  // 已起跳玩家先完成撞击，再按未占用科目无放回补齐。
  resolve(now) {
    if(this.phase!=='playing')return;
    const due=this.jumps.map((j,i)=>j&&!j.checked&&j.at+174<=now?{j,i}:null).filter(Boolean).sort((a,b)=>a.j.at-b.j.at||a.i-b.i);
    for(const {j,i} of due){j.checked=true;const at=j.at+174;this.advance(at-this.startAt);const hit=this.target(i,at);if(hit&&!this.picks[i]){window.GameAudio?.effect('brick');this.picks[i]={subject:hit.id,source:'manual'};this.caught[i]={...hit,at,y:this.top};this.pickOrder.push(i);this.jumps[i]=null;this.entries[hit.index]=null;this.reflow(at);}else if(!hit){window.GameAudio?.effect('miss');}}
    this.jumps.forEach((j,i)=>{if(j&&j.checked&&now>=j.at+384){this.missLandedAt[i]=j.at+384;this.jumps[i]=null;}});
    if(this.confirming&&!this.completedPicks&&!this.jumps.some(j=>j&&!j.checked)){
      const used=this.picks.filter(Boolean),pool=this.ids.filter(id=>!used.some(p=>p.subject===id));
      if(!used.length){const id=pool[Math.floor(Math.random()*pool.length)];this.picks=this.picks.map(()=>({subject:id,source:'auto'}));}
      else this.picks.forEach((p,i)=>{if(!p)this.picks[i]={subject:pool.splice(Math.floor(Math.random()*pool.length),1)[0],source:'auto'};});
      this.completedPicks = true;
    }
    if(this.picks.every(Boolean)&&!this.jumps.some(Boolean)&&!this.caught.some(hit=>hit&&now<hit.at+570)){
      const from=this.positions.map((_,i)=>this.onTrack(i,now)),order=[...this.pickOrder,...this.positions.map((_,i)=>i).filter(i=>!this.pickOrder.includes(i))];this.ending={at:now,from,rank:this.positions.map((_,i)=>order.indexOf(i)),manual:this.picks.filter(p=>p.source==='manual').length};this.phase='result';
      this.title.textContent=this.ending.manual===this.count?'科目已选定':this.ending.manual?'科目已补齐':'已抽中科目';
    }
  }
  // 位置、尺寸与原型统一使用1920×1080坐标；头颈锚点按原图配置。
  risingFoot(age) {const floor=963,contact=835,peak=contact-this.height/2,lift=floor-peak,power=Math.log(Math.asin((floor-contact)/lift)*2/Math.PI)/Math.log(174/274);return floor-lift*Math.sin(Math.PI/2*Math.pow(Math.max(0,Math.min(1,age/274)),power));}
  onTrack(i,now) {
    const hit=this.caught[i],head=[140/220,144/220,137/220,131/220][i],peak=835-this.height/2;
    if(hit){const age=now-hit.at;if(age<100){const foot=this.risingFoot(174+age);return {x:this.positions[i],foot,bh:200,box:{id:hit.id,x:hit.x,y:hit.y+foot-835,w:222},seat:false};}const raw=Math.max(0,Math.min(1,(age-100)/470)),t=raw*raw*(3-2*raw),center=this.slotX(this.slots[i],now),bh=200+(158-200)*t,duck=bh*(1-head)*Math.max(0,Math.min(1,(age-570)/220));return {x:this.positions[i]+(center-this.positions[i])*t,foot:peak+(272-peak)*t-Math.sin(Math.PI*raw)*95+duck,bh,box:{id:hit.id,x:hit.x+(center-hit.x)*t,y:hit.y+peak-835+(272-(hit.y+peak-835))*t,w:222+(178-222)*t},marked:raw===1,seat:false};}
    const jump=this.jumps[i],age=jump?Math.max(0,now-jump.at):0,foot=age<=274?this.risingFoot(age):peak+(963-peak)*Math.pow(Math.max(0,Math.min(1,(age-274)/110)),1.55);return {x:this.positions[i],foot,bh:200,box:null,seat:true,miss:!jump&&now-this.missLandedAt[i]>=0&&now-this.missLandedAt[i]<700?(now-this.missLandedAt[i])/700:null};
  }
  inResult(i,now) {const from=this.ending.from[i],raw=Math.max(0,Math.min(1,(now-this.ending.at)/660)),t=raw*raw*(3-2*raw),x=960+(this.ending.rank[i]-(this.count-1)/2)*266,bh=from.bh+(182-from.bh)*t,head=[140/220,144/220,137/220,131/220][i],box=from.box;return {x:from.x+(x-from.x)*t,foot:from.foot+(512+182*(1-head)-from.foot)*t,bh,box:{id:this.picks[i].subject,x:box?box.x+(x-box.x)*t:x,y:box?box.y+(512-box.y)*t:1090+(512-1090)*t,w:box?box.w+(216-box.w)*t:216},marked:true,seat:false};}
  place(el,x,y,w,h) {
    el.style.width=w+'px';el.style.height=h+'px';el.style.transform=`translate3d(${x-w/2}px,${y}px,0)`;
    // 三层内容固定在 222×179 轨道显示画布，撞击与结果态随箱宽整体缩放。
    const art = el.querySelector && el.querySelector('.p06-box-art');
    if (art) art.style.transform=`scale(${w/222})`;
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
    // 1920 舞台沿用局内基准，保留选中和汇总时的缩放轨迹。
    const size=162.4*1.5*(pose.bh/200)*BirdSequences.scale(i,'idle');
    this.place(g.bird,pose.x,pose.foot-size*BirdSequences.footRow(i,'idle')/256,size,size);
  }
  paint(now) {
    const elapsed=Math.max(0,now-this.startAt);if(this.phase==='playing')this.advance(elapsed);
    const windows=this.positions.map((_,i)=>this.phase==='playing'&&!this.confirming&&!this.picks[i]&&!this.jumps[i]?this.target(i,now+174):null);
    this.track.forEach((item,i)=>{const x=this.phase==='playing'?this.trackX(i,elapsed):null;const lit=x!==null&&windows.some(w=>w&&w.index===i);item.normal.root.hidden=x===null||lit;item.lit.root.hidden=!lit;if(x!==null)this.place(lit?item.lit.root:item.normal.root,x,this.top,222,this.height);});

    this.groups.forEach((g,i)=>{const pose=this.phase==='result'?this.inResult(i,now):this.onTrack(i,now);this.paintIdle(g,i,pose,now);g.miss.hidden=pose.miss==null;if(!g.miss.hidden){this.place(g.miss,pose.x,pose.foot-pose.bh-89-8*pose.miss,88,84);g.miss.style.opacity=String(1-Math.max(0,Math.min(1,(pose.miss-.7)/.3)));}g.seat.hidden=!pose.seat;if(pose.seat)this.place(g.seat,pose.x,975,82,82);g.box.root.hidden=!pose.box;if(pose.box){const box=pose.box;this.setBoxState(g.box,pose.marked?'selected':'normal',box.id);this.place(g.box.root,box.x,box.y,box.w,box.w*380/470);}});
    this.stage.dataset.phase=this.phase;
    this.stage.dataset.guide=String(this.phase==='playing'&&!this.picks.some(p=>p&&p.source==='manual'));
  }
  // 宿主帧循环驱动；阅读结束后只交接一次。
  tick(now) {this.resolve(now);if(this.phase==='playing'&&!this.pickOrder.length)this.syncGuideHit();this.paint(now);if(this.phase==='result'&&now>=this.ending.at+2000){this.phase='finished';this.done(this.picks.map(p=>p.subject));}}
};
