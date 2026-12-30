'use strict';
function reviewMotion(role, api, bird) {
  let startedAt = 0, impactAt = null, correct = false, mood = 'idle';

  function event(name, s, now) {
    if (name === 'question') {
      impactAt = null;
      startedAt = now;
    } else if (name === 'jump') {
      impactAt = s.deadline;
      startedAt = now;
    } else if (name === 'feedback') {
      const result = s.marks.at(-1).result;
      if (result === 'timeout') return;
      correct = result === 'correct';
      mood = correct ? 'idle' : 'sad-idle';
    }
  }

  function paint(now) {
    let hitAge = null;
    if (impactAt !== null) {
      hitAge = now - impactAt;
      if (hitAge < 0) hitAge = Math.max(-1, hitAge / 330) * api.impactMs;
    }
    const pose = api.pose(role, mood, Math.max(0, now-startedAt), hitAge, correct);
    if (bird.src !== pose.image.src) bird.src = pose.image.src;
    bird.style.width = pose.size + 'px';
    bird.style.top = (pose.y - pose.size / 2) + 'px';
    bird.style.transform = 'translateX(' + (pose.dx - pose.size / 2) + 'px)';
    bird.dataset.action = pose.action;
  }
  return {event, paint};
}
