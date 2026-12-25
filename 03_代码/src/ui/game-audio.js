'use strict';
// 正式音频统一管理；音乐跨页面保持，事件音允许多人并发。
window.GameAudio = (() => {
  const root = 'assets/shared/audio/';
  const tracks = {lobby:'B01.ogg', entry:'B02-Entry.ogg', quiz:'B03-Quiz-Bed-Loop.ogg?v=1.166', result:'B04-Celebration.ogg'};
  const sounds = {move:'S01-Move.ogg', confirm:'S02-Confirm.ogg', back:'S03-Back.ogg', ready:'S04-Ready.ogg', timeup:'S05-TimeUp.ogg', champion:'S06-Champion.ogg', score:'S07-Score.ogg?v=1.195', correct:'S08-Correct.ogg?v=1.195', incorrect:'S09-Incorrect.ogg', miss:'S10-Miss.ogg', cancelEnergy:'S11-CancelEnergy.ogg', collect:'S12-Collect.ogg', glove:'S14-Glove.ogg', revive:'S15-Revive.ogg', noCorrect:'page07-v16-S19-Answer-Timeout.ogg?v=1.195', closeTimeout:'page07-v16-S17-No-Correct-Answer.ogg?v=1.195', closePerfect:'page07-v16-S18-Perfect-Answer.ogg?v=1.195', countdown:'S20-Countdown-3s.ogg?v=1.195', brick:'S21-Duang.ogg'};
  let music = null, mode = null, paused = false, generation = 0, flow = null, flowUsers = 0, voiceActive = false;
  function musicVolume(name) { return (name === 'quiz' ? .85 : .22) * (voiceActive ? .35 : 1); }
  function voice(on) { voiceActive = !!on; if (music && mode) music.volume = musicVolume(mode); }
  const active = new Set(), fading = new Map(), flowElements = new WeakSet();
  function fadeOut(el) {
    if (!el) return;
    const start = el.volume, began = Date.now();
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - began) / 350);
      el.volume = start * (1 - progress);
      if (progress >= 1) { clearInterval(timer); fading.delete(el); el.pause(); el.currentTime = 0; }
    }, 25);
    fading.set(el, timer);
  }
  function clearFades(kind = null) {
    for (const [el, timer] of fading) {
      if (kind && (flowElements.has(el) ? 'flow' : 'music') !== kind) continue;
      clearInterval(timer); el.pause(); el.currentTime = 0; fading.delete(el);
    }
  }
  function play(el, onFailure) { try { const p = el.play(); if (p && p.catch) p.catch(() => { if (onFailure) onFailure(); }); } catch (_) { if (onFailure) onFailure(); } }
  function effect(name, ui = false) {
    if (!sounds[name] || (paused && !ui)) return;
    const el = new Audio(root + sounds[name]);
    const overlap = [...active].filter(other => other._gameAudioName === name).length;
    el._gameAudioName = name;
    el.volume = .55 / Math.sqrt(overlap + 1);
    const discard = () => active.delete(el);
    const fail = () => { el._gameAudioFailed = true; discard(); };
    if (!paused) active.add(el);
    el.addEventListener('ended', discard, {once:true});
    el.addEventListener('error', fail, {once:true});
    try { const p=el.play(); if(p && p.catch)p.catch(fail); } catch (_) { fail(); }
    return el;   // 返回引用供调用方做提前停止（如 S17 在提示 800ms 时截断）
  }
  // 提前结束时彻底移除音效，避免暂停恢复时重新播放。
  function stopEffect(el) { if (!el) return; active.delete(el); el.pause(); try { el.currentTime = 0; } catch (_) {} }
  // 读题时补启铺底，不重置正在播放的循环，也不抢占大厅或结算音乐。
  function ensureQuiz() {
    if (!paused && (mode === 'entry' || mode === 'quiz')) track('quiz');
  }
  function track(name) {
    if (!tracks[name]) return;
    if (mode === name) { if (music && music.paused && !paused && !music.ended) play(music); return; }
    generation++; clearFades('music'); if (music) { if (paused || music.paused) { music.pause(); music.currentTime = 0; } else fadeOut(music); }
    mode = name; const el = music = new Audio(root + tracks[name]);
    el.loop = name === 'lobby' || name === 'quiz' || name === 'result'; el.volume = musicVolume(name);
    const ticket = generation;
    const entryFallback = () => { if (ticket === generation && mode === 'entry') track('quiz'); };
    if (name === 'entry') { el.addEventListener('ended', entryFallback, {once:true}); el.addEventListener('error', entryFallback, {once:true}); }
    if (!paused) play(el, name === 'entry' ? entryFallback : undefined);
  }
  function beginFlow() {
    flowUsers++;
    if (flow) { const timer=fading.get(flow); if(timer){clearInterval(timer);fading.delete(flow);flow.volume=.3;} return; }
    for(const [el,timer] of fading){if(el.src.endsWith('S13-Flow-Loop.ogg')){clearInterval(timer);fading.delete(el);flow=el;flow.volume=.3;if(!paused&&flow.paused)play(flow);return;}}
    flow = new Audio(root + 'S13-Flow-Loop.ogg'); flowElements.add(flow); flow.loop = true; flow.volume = .3;
    if (!paused) play(flow);
  }
  function endFlow() {
    flowUsers = Math.max(0, flowUsers - 1);
    if (!flowUsers && flow) { const old = flow; flow = null; if (paused) old.pause(); else fadeOut(old); }
  }
  function discardEffects() { for (const el of active) { el.pause(); try { el.currentTime = 0; } catch (_) {} } active.clear(); if (flow) flow.pause(); flow = null; flowUsers = 0; }
  function stop() { generation++; clearFades(); if (music) { music.pause(); music.currentTime = 0; } music = null; mode = null; voiceActive = false; discardEffects(); }
  function pause() { paused = true; clearFades(); if (music) music.pause(); if (flow) flow.pause(); for (const el of active) el.pause(); }
  function resume() {
    paused = false;
    const current = music, ticket = generation;
    if (current && mode === 'entry' && current.ended) track('quiz');
    else if (current && !current.ended) play(current, mode === 'entry' ? () => { if (ticket === generation && music === current && mode === 'entry') track('quiz'); } : undefined);
    if (flow) play(flow); for (const el of active) play(el);
  }
  function leave() { discardEffects(); clearFades(); paused = false; voice(false); }
  return {effect, stopEffect, track, ensureQuiz, stop, pause, resume, leave, beginFlow, endFlow, voice};
})();
