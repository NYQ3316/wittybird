// PAGE-07 V5.1：宿主适配；状态只在真实撞击事件更新。
const Page07Streak = (() => {
  const root = './assets/shared/ui/question/page07-streak-v51/';
  let pendingLoad, back, bird, front, anchors, history = [], events = [];
  async function load() {
    if (!pendingLoad) pendingLoad = (async () => {
      const [module, manifest, data] = await Promise.all([
        import(new URL(root + 'fx-reference.mjs?v=1.169', document.baseURI).href),
        fetch(root + 'manifest.json').then(r => { if (!r.ok) throw Error('连胜素材清单加载失败'); return r.json(); }),
        fetch(root + 'anchors.json').then(r => { if (!r.ok) throw Error('连胜锚点加载失败'); return r.json(); })
      ]);
      anchors = data;
      const cache = new Map(), images = {};
      // 标签以交付原图和指定锚点装配，不使用旧程序绘制的底板。
      const labels = {};
      for (const n of [2,3,5,8]) {
        labels['labelHit'+n] = {path:`labels/连胜达成·${n}连.png`};
        labels['labelSingle'+n] = {path:`labels/连胜常驻单位·${n}连.png`};
        labels['labelDouble'+n] = {path:`labels/连胜常驻双位·${n}连.png`};
      }
      Object.assign(labels, {labelCombo:{path:'labels/连对倍率.png'}, labelFinal:{path:'labels/决胜倍率.png'}, labelPreview:{path:'labels/决胜预告.png'}});
      for (const n of [1,2,3]) labels['labelStar'+n] = {path:`labels/连胜闪星·${n}.png`};
      await Promise.all(Object.entries({...manifest.images, ...labels}).map(async ([key, item]) => {
        if (!cache.has(item.path)) cache.set(item.path, new Promise((resolve, reject) => {
          const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(Error('连胜素材加载失败：' + item.path)); im.src = root + item.path;
        }));
        images[key] = await cache.get(item.path);
      }));
      back = module.createPage07FX(document.getElementById('streakBack').getContext('2d'), images, anchors);
      bird = module.createPage07FX(document.getElementById('birdLayer').getContext('2d'), images, anchors);
      front = module.createPage07FX(document.getElementById('streakFront').getContext('2d'), images, anchors);
    })().catch(error => { pendingLoad = null; throw error; });
    return pendingLoad;
  }
  function reset(count) { history = Array.from({length:count}, () => false); events = Array(count).fill(null); }
  function nextRound(count) { events = Array(count).fill(null); }
  function answer(game, i, correct, before, delta, cm, sm) {
    if (events[i]) return; // 同一题同一席只消费一次。
    const encouraged = correct && !!history[i];
    history[i] = !correct;
    const after = {n:game.combo[i], nextSprint:game.isSprint(game.correctGot[i] + 1)};
    events[i] = {before, after, correct, delta, cm, sm, encouraged, at:game.jumpAt[i] + Wonder.impactMs,
      lv:correct ? (after.n >= 8 ? 8 : after.n >= 5 ? 5 : after.n >= 3 ? 3 : after.n === 2 ? 2 : 0) : 0};
  }
  // 原定格足够长时不改变时序；若后续演出变长，只延长胜利定格。
  function extraHold(i, fallAfterImpact) {
    const event=events[i];
    const performanceEnd=event?.correct && event.lv ? 200 + 1000 : 0;
    return Math.max(0,performanceEnd-fallAfterImpact);
  }
  function endAt(i) {
    const e=events[i];
    if (!e) return 0;
    return e.at + (e.correct ? Math.max(e.lv ? 1200 : 0, e.encouraged ? 1315 : 0, e.lv ? 1285 : 895) : 1937);
  }
  function lanes(game, now) {
    return Array.from({length:game.P}, (_, i) => {
      const event = events[i], state = {n:game.combo[i] || 0, nextSprint:game.isSprint(game.correctGot[i] + 1)};
      const pose = game.answered[i] ? Wonder.displayBird(game,i,now) : null;
      const action = pose?.action || 'idle', elapsed = pose?.elapsed || 0;
      const count = action === 'success-up' && i >= 2 ? 24 : action === 'success-up' ? 12 : 24;
      const n = Math.min(count-1, Math.floor(Math.max(0,elapsed)*24/1000));
      const size = 162.4 * (BirdSequences.scale?.(i,action) ?? 1) * 1.5;
      const y = ((pose?.bottom ?? 661.6) * 1.5) - size/2;
      const key = `${i}_${action}_${n}`;
      // 决胜标签必须同时处于本局决胜回合及该席位的倍率资格内，不改计分规则。
      const inDecisiveRound = game.round >= game.rounds - Math.max(1, Math.round(game.rounds * CFG.SPRINT_RATIO));
      const visibleState = value => ({...value, nextSprint:inDecisiveRound && value.nextSprint});
      return {i, x:game.playerX(i)*1.5, hit:!!event, active:!!event && now>=event.at,
        ms:event ? now-event.at : -1e9, supportMs:event ? now-event.at + 1000/30 : -1e9, effectMs:event ? now-event.at - (200-200/3) : -1e9,
        // 仅用于已起跳席位的通道预留；计分与可见反馈仍在真实撞击时发生。
        zoneAge:game.answered[i] ? now-game.jumpAt[i] : -1,
        zoneN:game.answered[i] && game.blocks?.[i]?.isCorrect ? (event ? event.after.n : (game.combo[i] || 0)+1) : 0,
        before:visibleState(event?.before || state), after:visibleState(event?.after || state), st:visibleState(event && now>=event.at ? event.after : event?.before || state),
        correct:event?.correct || false, lv:event?.lv || 0, delta:event?.delta || 0,
        cm:event?.cm || 1, sm:event?.sm || 1, encouraged:event?.encouraged || false,
        b:{action,n,key,size,y}};
    });
  }
  function clear() {
    for (const id of ['streakBack','streakFront']) document.getElementById(id).getContext('2d').clearRect(0,0,1280,720);
  }
  function frame(game, now) {
    if (!back || game.gameMode !== QUIZ_MODE || !['REVEAL','DROP','SETTLE'].includes(game.state)) return null;
    const arr=lanes(game,now), c=document.getElementById('streakBack').getContext('2d');
    c.save(); c.scale(2/3,2/3); back.background(arr); c.restore();
    return arr;
  }
  function drawSeat(arr,i,frontSide) {
    if (!arr || !anchors?.trim[arr[i].b.key]) return;
    const c=document.getElementById('birdLayer').getContext('2d'); c.save(); c.scale(2/3,2/3); bird.seat(arr,i,frontSide); c.restore();
  }
  function finish(arr) {
    if (!arr) return;
    const c=document.getElementById('streakFront').getContext('2d'); c.save(); c.scale(2/3,2/3); front.foreground(arr); c.restore();
  }
  return {load, reset, nextRound, answer, lanes, extraHold, endAt, clear, frame, drawSeat, finish};
})();
