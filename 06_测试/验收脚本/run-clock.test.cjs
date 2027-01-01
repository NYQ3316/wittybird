const test = require('node:test');
const assert = require('node:assert/strict');
const RunClock = require('../../03_代码/src/ui/run-clock.js');

const config = {
  rates: [1, 0.85, 0.7, 0.55, 0.4],
  graceMs: 300,
  threshold: 7000,
  awardMs: 1000,
  awardDurationMs: 420,
  capMs: 2000,
};

function clock(startMs = 0, durationMs = 10_000, ids = ['a', 'b'], overrides = {}) {
  return new RunClock(startMs, durationMs, ids, { ...config, ...overrides });
}

function heartbeat(c, nowMs, playerId, extra = {}) {
  c.input({
    playerId,
    isRunning: true,
    trackingValid: true,
    timestamp: nowMs,
    ...extra,
  }, nowMs);
}

test('uses the default rates, grace, threshold, award, and cap', () => {
  const c = new RunClock(0, 10_000, ['a', 'b']);
  assert.deepEqual(c.rates, [1, 0.85, 0.7, 0.55, 0.4]);
  assert.equal(c.bonus, 0);
  assert.deepEqual(c.running, [false, false]);
  assert.deepEqual(c.done, [false, false]);
  assert.deepEqual(c.awardAt, -Infinity);
});

test('advances remaining time and finishes at timeout', () => {
  const c = clock(100, 500);
  c.advance(350);
  assert.equal(c.remaining, 250);
  c.advance(700);
  assert.equal(c.remaining, 0);
  assert.ok(!c.running.some(Boolean));
  c.advance(900);
  assert.equal(c.remaining, 0);
});

test('counts player-milliseconds after grace and applies rates', () => {
  const c = clock(0, 20_000, ['a', 'b']);
  for (let t = 0; t <= 10_000; t += 100) {
    heartbeat(c, t, 'a');
    heartbeat(c, t, 'b');
  }
  assert.ok(c.bonus > 0);
  assert.ok(c.bonus <= 2000);
  assert.equal(Math.abs(c.rate - .7) < .001, true);
});

test('ignores stale and non-running heartbeats', () => {
  const c = clock(0, 20_000, ['a']);
  heartbeat(c, 500, 'a');
  c.input({ playerId: 'a', isRunning: false, trackingValid: true, timestamp: 600 }, 600);
  heartbeat(c, 400, 'a');
  assert.equal(c.running[0], false);
  assert.equal(c.bonus, 0);
});

test('submission during an award freezes that player and completes finitely', () => {
  const c = clock(0, 30_000, ['a', 'b']);
  for (let t = 0; t <= 3_600; t += 100) {
    heartbeat(c, t, 'a');
    heartbeat(c, t, 'b');
  }
  assert.ok(c.bonus > 0);
  assert.equal(c.submit(0, 3_700), true);
  assert.equal(c.done[0], true);
  assert.equal(c.submit(0, 3_800), false);

  for (let t = 3_800; t <= 30_000; t += 100) {
    heartbeat(c, t, 'b');
    c.advance(t);
  }
  assert.ok(Number.isFinite(c.bonus));
  assert.ok(c.bonus <= 2000);
  c.advance(60000);
  assert.equal(c.remaining, 0);
});

test('caps bonus and records award start times', () => {
  const c = clock(0, 60_000, ['a', 'b', 'c']);
  for (let t = 0; t <= 50_000; t += 100) {
    for (const id of ['a', 'b', 'c']) heartbeat(c, t, id);
  }
  assert.ok(c.bonus <= 2000);
  assert.ok(Number.isFinite(c.awardAt));
  assert.ok(c.bonus > 1999.99);
});

test('resetTracking clears active tracking without rewinding game time', () => {
  const c = clock(0, 10_000, ['a']);
  heartbeat(c, 500, 'a');
  c.resetTracking(700);
  assert.equal(c.running[0], false);
  const remaining = c.remaining;
  c.advance(700);
  assert.equal(c.remaining, remaining);
  heartbeat(c, 600, 'a');
  assert.equal(c.running[0], false);
});

test('one to four runners can still submit after the original deadline, then time runs out', () => {
  for (let n=1;n<=4;n++) {
    const ids=['a','b','c','d'].slice(0,n);
    const c=new RunClock(0,7000,ids);
    for(let t=0;t<=7200;t+=100) for(const id of ids) heartbeat(c,t,id);
    assert.ok(Math.abs(c.rate-(1-.15*n))<.001);
    assert.ok(c.submit(0,7200));
    const granted=c.bonus;
    heartbeat(c,7300,'a');
    assert.equal(c.running[0],false);
    c.advance(7500);
    assert.equal(c.bonus,granted);
    c.advance(30000);
    assert.equal(c.remaining,0);
  }
});

test('unknown, delayed and future signals cannot start a run, tracking loss clears it',()=>{
  const c=clock();
  heartbeat(c,400,'other');
  heartbeat(c,500,'a',{timestamp:100});
  heartbeat(c,500,'a',{timestamp:501});
  assert.ok(!c.running.some(Boolean));
  heartbeat(c,600,'a');
  heartbeat(c,650,'a',{trackingValid:false});
  assert.ok(!c.running.some(Boolean));
  heartbeat(c,700,'b');
  c.advance(1000);
  assert.ok(!c.running.some(Boolean));
});

test('submission exactly on contribution threshold takes priority',()=>{
  const c=clock();
  for(let t=0;t<3500;t+=100) for(const id of c.ids) heartbeat(c,t,id);
  c.submit(0,3500);
  c.advance(3600);
  assert.equal(c.bonus,0);
  assert.equal(c.running[1],true);
});
