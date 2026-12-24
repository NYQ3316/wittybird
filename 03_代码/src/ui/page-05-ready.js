/* PAGE-05 体感准备 C 轻盈玻璃取景窗 V1.7：正式游戏接入版。
   时序、逐层坐标与状态规则取自定版动态试玩稿；全部贴图取自 UIoutput 定版库 05 slots。
   模拟取景人形不属于定版资产，取景窗内按「无人空景 + 举手蓝绿填充 + 正式角色」实现。
   识别信号统一来自局前按键，由 Lobby 桥接，不调用摄像头。 */
const Page05Ready = (() => {
  'use strict';
  const BASE = './assets/ui/lobby-v11/';
  const NAMES = ['闹闹', '皮皮', '聪聪', '乐乐'];
  // 1 人（升学挑战/错题回顾）取舞台中心 960；2/3/4 人按定版库 centerX。
  const CENTER_X = {1:[960], 2:[690,1230], 3:[523,960,1397], 4:[375,765,1155,1545]};
  const STATES = ['请入场', '站位识别中', '请举手', '保持举手', '已准备', '暂离画面', '已取消'];
  // 与 V1.7 simulationMs 一致（60Hz 帧折算毫秒）。
  const HOLD = 1000, GRACE = 1200, STABLE = 250, ENTRY = 1000/6, REJECT = 1000/15, COOLDOWN = 750, BEAT = 180, REVEAL = 240;
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const midpoint = ([a,b]) => (a+b)/2;
  const LAYER = './assets/ui/lobby-v11/';
  const img = (key, cls, left, top, base = BASE) => `<img class="p05-${cls}" src="${base}${key}?v=1.152" alt="" draggable="false" style="left:${left}px;top:${top}px">`;
  const text = (value, cls, x, y, w, h, size, color, shadow='none', left=false) => `<span class="p05-copy ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${size}px;color:${color};text-shadow:${shadow};transform:translate(${left ? '0' : '-50%'},-50%)">${value}</span>`;

  // 席位识别状态机：与试玩稿 ReadySimulation 逐步等价。
  class Simulation {
    constructor(n) { this.reset(n); }
    reset(n) {
      this.n = n;
      const bands = {
        1: [[.42,.58]],
        2: [[.325,.45],[.55,.675]],
        3: [[.25,.375],[.425,.575],[.625,.75]],
        4: [[.2,.325],[.35,.475],[.525,.65],[.675,.8]]
      }[n];
      this.people = bands.map((band,id) => ({id, x:midpoint(band), present:false, raised:false, crossed:false, crossedSince:null, cooldownUntil:0}));
      this.slots = bands.map(band => ({band, center:midpoint(band), ...this.empty()}));
    }
    empty() { return {state:'waiting', candidate:null, seen:null, since:null, bound:null, lockedAt:null, lost:null}; }
    release(s) { Object.assign(s, this.empty(), {center:midpoint(s.band)}); }
    reject(p,s,now) { p.cooldownUntil = now + COOLDOWN; p.raised = false; this.release(s); }
    progress(s,now) { return s.bound !== null ? 1 : s.since === null ? 0 : clamp((now-s.since)/HOLD,0,1); }
    tick(now) {
      for (const p of this.people) {
        if (p.present && p.crossed) p.crossedSince ??= now; else p.crossedSince = null;
        if (p.cooldownUntil && now >= p.cooldownUntil) p.cooldownUntil = 0;
      }
      const confirmed = p => p.crossedSince !== null && now - p.crossedSince >= REJECT;
      const bound = new Set();
      for (const s of this.slots) {
        if (s.bound === null) continue;
        const p = this.people[s.bound];
        if (p.present) {
          if (confirmed(p)) { this.reject(p,s,now); continue; }
          s.state = 'locked'; s.lost = null; s.center = clamp(p.x,.08,.92); bound.add(p.id); continue;
        }
        s.lost ??= now;
        if (now - s.lost < GRACE) { s.state = 'grace'; bound.add(p.id); continue; }
        this.release(s);
      }
      for (const s of this.slots) {
        if (s.bound !== null) continue;
        const [a,b] = s.band, mid = midpoint(s.band);
        const eligible = p => p.present && p.x >= a && p.x <= b && !bound.has(p.id) && now >= p.cooldownUntil;
        const previous = this.people[s.candidate];
        const p = previous && eligible(previous) ? previous : this.people.filter(q => eligible(q) && !q.crossed).sort((q,r) => Math.abs(q.x-mid)-Math.abs(r.x-mid) || q.id-r.id)[0];
        if (!p) { this.release(s); continue; }
        if (s.candidate !== p.id) { s.candidate = p.id; s.seen = now; s.since = null; }
        if (confirmed(p)) { this.reject(p,s,now); continue; }
        if (now - s.seen < STABLE) { s.state = 'marking'; continue; }
        if (!p.raised || p.crossed || now - s.seen < STABLE + ENTRY) { s.state = 'readyPose'; s.since = null; continue; }
        s.since ??= now;
        if (now - s.since >= HOLD) { s.state = 'locked'; s.bound = p.id; s.lockedAt = now; s.center = clamp(p.x,.08,.92); bound.add(p.id); }
        else s.state = 'recognizing';
      }
    }
    get complete() { return this.slots.every(s => s.state === 'locked'); }
  }
  const showPose = (s,now) => s.bound === null || now - s.lockedAt < BEAT;
  const phase = (s,t) => s.state === 'grace' ? 5 : s.state === 'locked' ? (showPose(s,t) ? 3 : 4) : ({waiting:0,marking:1,readyPose:2,recognizing:3})[s.state];

  // 正式体感输入只有玩家键：一次按键 = 入场并举手；锁定后再按 = 离框（暂离→取消）。
  function act(p, what) {
    if (what === 'enter') { p.present = true; p.raised = true; p.crossed = false; }
    else if (what === 'out') { p.present = false; p.raised = false; p.crossed = false; }
  }

  // host 传入 1280×720 的局前容器；内部 1920×1080 舞台等比缩放，坐标与试玩稿一致。
  function mount(host, count, onComplete, onState, mode='知识抢答') {
    const stage = document.createElement('div');
    stage.className = 'p05-stage';
    stage.innerHTML = img('campus.png','campus',0,0,LAYER) +
      text(mode,'p05-heading',101,102,245,58,48,'#122670','none',true) +
      text('体感准备','p05-heading',101,176,500,90,72,'#102959','none',true) +
      img('guide-remote-up.png','guide',117,995,LAYER) + img('guide-reject.png','guide',1559,995,LAYER) +
      text('按上键可更换角色','p05-hint',289,1018,244,52,30,'#fff','0 1px 1.6px #12374a, 2px 1px 1.6px #12374a, -2px 1px 1.6px #12374a, 0 3px 1.6px #12374a, 0 -1px 1.6px #12374a') +
      text('抱臂取消准备','p05-hint',1695,1018,184,52,30,'#fff','0 1px 1.6px #12374a, 2px 1px 1.6px #12374a, -2px 1px 1.6px #12374a, 0 3px 1.6px #12374a, 0 -1px 1.6px #12374a');
    const slots = [];
    CENTER_X[count].forEach((x,i) => {
      const slot = document.createElement('button');
      slot.type = 'button'; slot.className = 'p05-slot'; slot.dataset.index = String(i);
      slot.setAttribute('role','radio'); slot.setAttribute('aria-checked','false');
      slot.setAttribute('aria-label',`${i+1}P ${NAMES[i]} 请入场`);
      slot.style.left = (x-158)+'px';
      slot.innerHTML = img('shade.png','shade',-32,-32) + img('frost'+x+'.png','frost',0,0) +
        img('glass.png','glass',0,0) + img('av'+i+'.png','avatar',100,11) +
        img('empty.png','feed',14,139) + (mode==='知识抢答' ? '<i class="a2-ready" style="position:absolute;left:13.587px;top:367.679px;width:288.825px;height:288.825px"></i>' : img('blue.png','blue',85,452) + img('green.png','green',85,452)) +
        img('ready'+i+'.png','actor',Math.floor((316-[104,108,108,130][i])/2),643-[219,215,212,189][i]) +
        text(STATES[0],'p05-status',158,692,260,70,36,'#152E4C','0 1px 5px #fff') + img('check.png','check',14,657);
      if(i===2&&mode==='知识抢答')slot.querySelector('.p05-avatar').src='./assets/ui/page-05/congcong-a2.png';
      stage.append(slot);
      slots.push({slot, feed:slot.querySelector('.p05-feed'), blue:slot.querySelector('.p05-blue'), green:slot.querySelector('.p05-green'),
        actor:slot.querySelector('.p05-actor'), word:slot.querySelector('.p05-status'), check:slot.querySelector('.p05-check')});
    });
    host.replaceChildren(stage);
    for(const u of slots){
      u.icon=u.slot.querySelector('.a2-ready');
      if(u.icon)u.gesture=window.A2Gesture.mount(u.icon);
    }
    const sim = new Simulation(count);
    let now = 0, last = 0, completed = false, raf = 0, alive = true, pressed = new Set();

    function swap(node,key) { const src = BASE+key+'.png'; if (node.getAttribute('src') !== src) node.src = src; }
    function paint(u,k,pct,elapsed) {
      const H = 199, filled = Math.round(H*clamp(pct,0,1)), isRole = k === 4 || k === 5;
      u.actor.hidden = !isRole;
      if(u.icon){
        u.icon.hidden=isRole;
        u.gesture(k===3,pct);
      }else{
      u.blue.hidden = isRole || filled === H; u.green.hidden = isRole || filled === 0;
      u.blue.style.clipPath = `inset(0 0 ${filled}px 0)`; u.green.style.clipPath = `inset(${H-filled}px 0 0 0)`;
      }
      const q = k === 5 ? 1 : 1-(1-clamp(elapsed/REVEAL,0,1))**3;
      u.actor.style.transform = `scale(${.97+.03*q})`; u.actor.style.opacity = String(.65+.35*q);
    }
    function draw() {
      let allReady = true;
      sim.slots.forEach((s,i) => {
        const p = sim.people[i], u = slots[i];
        const k = now < p.cooldownUntil ? 6 : phase(s,now), pct = sim.progress(s,now);
        if (k !== 4 && k !== 3) allReady = false;
        u.feed.hidden = false; // 无摄像头取景，定版无人空景常驻。

        swap(u.actor,(k === 5 ? 'away' : 'ready')+i);
        paint(u,k,pct,now-s.lockedAt-BEAT);
        u.word.textContent=STATES[k]; u.word.style.left=(158+(k===4?22:0))+'px'; u.check.hidden = k !== 4;
        const title = k === 6 ? STATES[6] : p.crossed ? '抱臂中' : k === 3 ? '举手 '+Math.round(pct*100)+'%' : STATES[k];
        u.slot.setAttribute('aria-label',`${i+1}P ${NAMES[i]} ${title}`);
        u.slot.setAttribute('aria-checked',String(k === 3 || k === 4));
        u.slot.dataset.state = ['waiting','marking','readyPose','recognizing','locked','grace','cooldown'][k];
      });
      if (onState) onState(sim,now);
      if (!completed && allReady && sim.complete) {
        completed = true;
        if (onComplete) onComplete();
      }
    }
    function frame(t) {
      if (!alive) return;
      if (last) { now += clamp(t-last,0,100); sim.tick(now); draw(); }
      last = t; raf = requestAnimationFrame(frame);
    }
    function press(i) {
      if (!alive || !Number.isInteger(i) || i < 0 || i >= sim.n) return null;
      const p = sim.people[i], locked = sim.slots[i].bound !== null || sim.slots[i].state === 'locked';
      const action = locked ? 'out' : 'enter';
      act(p, action);
      sim.tick(now); draw();
      return action;
    }
    function focus(i) {
      const node = slots[i]?.slot; if (node) node.focus({preventScroll:true});
    }
    function destroy() { alive = false; cancelAnimationFrame(raf); stage.remove(); }
    stage.addEventListener('click',event => {
      const node = event.target.closest('.p05-slot'); if (node) press(Number(node.dataset.index));
    });
    raf = requestAnimationFrame(frame); draw();
    return {press, focus, destroy, get complete() { return completed; }, get size() { return sim.n; }, get engine() { return sim; }};
  }
  return {mount, Simulation, CENTER_X, STATES, act};
})();
