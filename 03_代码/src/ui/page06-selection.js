'use strict';
// PAGE-06：以原型坐标运行，所有状态随本次选科实例销毁。
window.Page06Selection = class {
  constructor(root, ids, count, done) {
    if (!Array.isArray(ids) || ids.length < count || new Set(ids).size !== ids.length) {
      throw new Error('可选科目不足或存在重复，无法完成无放回补选');
    }
    this.root = root; this.ids = ids; this.count = count; this.done = done;
    this.startAt = performance.now(); this.positions = Array.from({length:count},(_,i)=>960+(i-(count-1)/2)*384);
    this.picks = Array(count).fill(null); this.jumps = Array(count).fill(null); this.caught = Array(count).fill(null);
    this.slots = Array(count).fill(null); this.phase = 'playing'; this.confirming = false; this.completedPicks = false;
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
    this.stage = root.querySelector('.p06-stage'); this.title = root.querySelector('.p06-title');
    const image = (parent,src)=>{const el=document.createElement('img');el.className='p06-sprite';el.draggable=false;el.alt='';el.src=src;parent.append(el);return el;};
    const asset = name=>'assets/ui/page-06/'+name+'.png';
    this.track = ids.map(id=>({image:image(root.querySelector('.p06-rail'),asset('boxes-'+id)),highlight:image(root.querySelector('.p06-rail'),asset('paper-highlight'))}));
    this.groups = Array.from({length:count},(_,i)=>({bird:image(root.querySelector('.p06-birds'),asset('bird-'+i)),box:image(root.querySelector('.p06-boxes'),asset('boxes-'+ids[0])),seat:document.createElement('div')}));
    this.groups.forEach(g=>{g.seat.className='p06-seat';g.seat.innerHTML='<span class="p06-seat-empty">+</span>';root.querySelector('.p06-seats').append(g.seat);});
    this.paint(this.startAt);
  }
  // 箱体离屏后按队列重新入场，时间计算不受掉帧影响。
  advance(elapsed) {
    const remaining=this.entries.filter(x=>x!==null).length;if(!remaining)return;
    for(;;){let index=-1,exit=Infinity;this.entries.forEach((entry,i)=>{if(entry!==null&&entry+this.travel<exit){index=i;exit=entry+this.travel;}});if(exit>elapsed)break;this.lastEntry=Math.max(exit,this.lastEntry+this.travel/remaining);this.entries[index]=this.lastEntry;}
  }
  trackX(i,elapsed) {const entry=this.entries[i];return entry===null||elapsed<entry||elapsed>=entry+this.travel?null:this.left+(elapsed-entry)*this.speed;}
  target(i,at) {let hit=null,distance=101;this.ids.forEach((id,n)=>{const x=this.trackX(n,at-this.startAt);if(x===null)return;const dx=Math.abs(x-this.positions[i]);if(dx<=distance){distance=dx;hit={id,index:n,x};}});return hit;}
  // 中央等待队列按席位顺序平滑重排。
  slotX(slot,now) {const t=Math.max(0,Math.min(1,(now-slot.at)/300));return slot.from+(slot.to-slot.from)*(t*t*(3-2*t));}
  reflow(now) {const list=this.caught.map((v,i)=>v?i:-1).filter(i=>i>=0),old=this.slots;this.slots=Array(this.count).fill(null);list.forEach((i,rank)=>{const to=960+(rank-(list.length-1)/2)*232;this.slots[i]={from:old[i]?this.slotX(old[i],now):to,to,at:now};});}
  jump(i) {if(this.phase!=='playing'||this.confirming||i<0||i>=this.count)return;const now=performance.now();this.resolve(now);if(this.phase==='playing'&&!this.picks[i]&&!this.jumps[i]){this.jumps[i]={at:now,checked:false};window.GameAudio?.effect('confirm');}}
  confirm() {if(this.phase!=='playing'||this.confirming)return;this.confirming=true;this.resolve(performance.now());}
  // 已起跳玩家先完成撞击，再按未占用科目无放回补齐。
  resolve(now) {
    if(this.phase!=='playing')return;
    const due=this.jumps.map((j,i)=>j&&!j.checked&&j.at+174<=now?{j,i}:null).filter(Boolean).sort((a,b)=>a.j.at-b.j.at||a.i-b.i);
    for(const {j,i} of due){j.checked=true;const at=j.at+174;this.advance(at-this.startAt);const hit=this.target(i,at);if(hit&&!this.picks[i]){this.picks[i]={subject:hit.id,source:'manual'};this.caught[i]={...hit,at,y:this.top};this.entries[hit.index]=null;this.reflow(at);}else if(!hit){window.GameAudio?.effect('miss');}}
    this.jumps.forEach((j,i)=>{if(j&&j.checked&&now>=j.at+410)this.jumps[i]=null;});
    if(this.confirming&&!this.completedPicks&&!this.jumps.some(j=>j&&!j.checked)){
      const used=this.picks.filter(Boolean),pool=this.ids.filter(id=>!used.some(p=>p.subject===id));
      if(!used.length){const id=pool[Math.floor(Math.random()*pool.length)];this.picks=this.picks.map(()=>({subject:id,source:'auto'}));}
      else this.picks.forEach((p,i)=>{if(!p)this.picks[i]={subject:pool.splice(Math.floor(Math.random()*pool.length),1)[0],source:'auto'};});
      this.completedPicks = true;
    }
    if(this.picks.every(Boolean)&&!this.caught.some(hit=>hit&&now<hit.at+570)){
      const from=this.positions.map((_,i)=>this.onTrack(i,now));this.ending={at:now,from,manual:this.picks.filter(p=>p.source==='manual').length};this.phase='result';
      this.title.textContent=this.ending.manual===this.count?'科目已选定':this.ending.manual?'科目已补齐':'已抽中科目';
    }
  }
  // 位置、尺寸与原型统一使用1920×1080坐标；头颈锚点按原图配置。
  onTrack(i,now) {
    const hit=this.caught[i],head=[140/220,144/220,137/220,131/220][i];
    if(hit){const age=now-hit.at,t=Math.max(0,Math.min(1,age/570)),smooth=t*t*(3-2*t),center=this.slotX(this.slots[i],now),bh=200+(158-200)*smooth,duck=bh*(1-head)*Math.max(0,Math.min(1,(age-570)/220));return {x:this.positions[i]+(center-this.positions[i])*smooth,foot:835+(272-835)*smooth-Math.sin(Math.PI*t)*140+duck,bh,box:{id:hit.id,x:hit.x+(center-hit.x)*smooth,y:hit.y+(272-hit.y)*smooth,w:222+(178-222)*smooth},marked:t===1,seat:false};}
    const jump=this.jumps[i],v=jump?Math.max(0,Math.min(410,now-jump.at)):0,p=v<=174?Math.sin(v/174*Math.PI/2):Math.cos((v-174)/236*Math.PI/2);return {x:this.positions[i],foot:963-(963-200-635)*p,bh:200,box:null,seat:true};
  }
  inResult(i,now) {const from=this.ending.from[i],raw=Math.max(0,Math.min(1,(now-this.ending.at)/660)),t=raw*raw*(3-2*raw),x=960+(i-(this.count-1)/2)*266,bh=from.bh+(182-from.bh)*t,head=[140/220,144/220,137/220,131/220][i],box=from.box;return {x:from.x+(x-from.x)*t,foot:from.foot+(512+182*(1-head)-from.foot)*t,bh,box:{id:this.picks[i].subject,x:box?box.x+(x-box.x)*t:x,y:box?box.y+(512-box.y)*t:1090+(512-1090)*t,w:box?box.w+(216-box.w)*t:216},marked:true,seat:false};}
  place(el,x,y,w,h) {el.style.width=w+'px';el.style.height=h+'px';el.style.transform=`translate3d(${x-w/2}px,${y}px,0)`;}
  paint(now) {
    const elapsed=Math.max(0,now-this.startAt);if(this.phase==='playing')this.advance(elapsed);
    const windows=this.positions.map((_,i)=>this.phase==='playing'&&!this.confirming&&!this.picks[i]&&!this.jumps[i]?this.target(i,now+174):null);
    this.track.forEach((item,i)=>{const x=this.phase==='playing'?this.trackX(i,elapsed):null;item.image.hidden=x===null;item.highlight.hidden=x===null||!windows.some(w=>w&&w.index===i);if(x!==null){this.place(item.image,x,this.top,222,this.height);this.place(item.highlight,x,this.top,222,this.height);}});
    const ratios=[207/440,220/440,221/440,300/437];
    this.groups.forEach((g,i)=>{const pose=this.phase==='result'?this.inResult(i,now):this.onTrack(i,now);this.place(g.bird,pose.x,pose.foot-pose.bh,pose.bh*ratios[i],pose.bh);g.seat.hidden=!pose.seat;if(pose.seat)this.place(g.seat,pose.x,975,82,82);g.box.hidden=!pose.box;if(pose.box){const box=pose.box,key=(pose.marked?'selectedBoxes-':'boxes-')+box.id;if(g.box.dataset.key!==key){g.box.dataset.key=key;g.box.src='assets/ui/page-06/'+key+'.png'+(key==='selectedBoxes-chinese'?'?v=1.68':'');}this.place(g.box,box.x,box.y,box.w,box.w*380/470);}});
    this.stage.dataset.phase=this.phase;
    this.stage.dataset.guide=String(this.phase==='playing'&&!this.picks.some(p=>p&&p.source==='manual'));
  }
  // 宿主帧循环驱动；阅读结束后只交接一次。
  tick(now) {this.resolve(now);this.paint(now);if(this.phase==='result'&&now>=this.ending.at+2000){this.phase='finished';this.done(this.picks.map(p=>p.subject));}}
};
