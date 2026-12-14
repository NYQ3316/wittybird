'use strict';
// 角色资源、时间轴与加载失败重试的回归检查。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../03_代码/src');
const source = fs.readFileSync(path.join(root, 'ui/bird-sequences.js'), 'utf8');
const specs = {idle:[12,0,4], 'sad-idle':[12,0,4], entrance:[36,1,3], 'success-up':[6,0,4], 'fail-up':[6,0,4], 'success-down':[6,0,4], 'fail-down':[6,0,4], 'fail-down-quiz':[12,0,4]};
function harness(fail) {
  const attempts = new Map(); let active = 0, max = 0;
  class Image {
    set src(url) {
      this._src = url; attempts.set(url, (attempts.get(url) || 0) + 1);
      max = Math.max(max, ++active);
      queueMicrotask(() => { active--; if (url === fail && attempts.get(url) === 1) this.onerror(); else this.onload(); });
    }
    get src() { return this._src; }
  }
  const context = vm.createContext({Image, setTimeout, clearTimeout});
  vm.runInContext(source, context);
  return {api:vm.runInContext('BirdSequences', context), attempts, max:()=>max};
}
test('96 张正式序列帧存在', () => {
  let total = 0;
  for (const [name, [count, first, digits]] of Object.entries(specs)) for (let i=0;i<count;i++) {
    const file = path.join(root, 'assets/characters/naonao-sequences', name === 'idle' ? 'idle-12' : name === 'sad-idle' ? 'sad-idle-12' : name === 'fail-down-quiz' ? 'fail-down-12' : name.endsWith('-up') || name.endsWith('-down') ? name + '-6' : name, `frame_${String(first+i).padStart(digits,'0')}.png`);
    assert.ok(fs.existsSync(file), file); total++;
  }
  assert.equal(total, 96);
});
test('按人数计算入局时间，结果阅读与动作并行', () => {
  const {api} = harness();
  for (let count=1;count<=4;count++) {
    const t=api.opening(count); assert.equal(t.entranceStarts.length,count);
    for(let i=0;i<count;i++) assert.equal(t.entranceStarts[i],3350+350*i);
    assert.equal(t.jumpStart,3350+350*(count-1)+3000);
    assert.equal(t.jumpEnd,t.jumpStart+450); assert.equal(t.revealAt,t.jumpEnd+1200);
  }
  for(const x of [0,5,-1,1.5,NaN,'2',null]) assert.throws(()=>api.opening(x));
  assert.equal(api.settleAt(1000,[]),4000);
  assert.equal(api.settleAt(1000,[2500,5000]),5000);
  assert.equal(api.settleAt(1000,[3000]),4000);
});
test('加载共享缓存，失败可重试，最多并发八张，12fps 定格及循环', async () => {
  const fail='assets/characters/naonao-sequences/idle-12/frame_0000.png';
  const h=harness(fail); await assert.rejects(h.api.load()); await h.api.load();
  assert.equal(h.attempts.size,96); assert.equal(h.attempts.get(fail),2); assert.ok(h.max()<=8);
  assert.match(h.api.frame('sad-idle',999,true).src,/sad-idle-12\/frame_0011\.png$/);
  assert.match(h.api.frame('sad-idle',1000,true).src,/sad-idle-12\/frame_0000\.png$/);
  assert.match(h.api.frame('fail-down-quiz',999).src,/fail-down-12\/frame_0011\.png$/);
  for (let i=0;i<4;i++) assert.equal(h.api.frame('idle',0,false,i).src, fail);
  assert.match(h.api.frame('idle',0).src,/frame_0000\.png$/);
  assert.match(h.api.frame('idle',84).src,/frame_0001\.png$/);
  assert.match(h.api.frame('idle',999,true).src,/frame_0011\.png$/);
  assert.match(h.api.frame('idle',1000,true).src,/frame_0000\.png$/);
  assert.match(h.api.frame('idle',1000).src,/frame_0011\.png$/);
  assert.match(h.api.frame('success-up',0).src,/frame_0000\.png$/);
  assert.match(h.api.frame('success-up',500).src,/frame_0005\.png$/);
  assert.match(h.api.frame('success-down',0).src,/success-down-6\/frame_0000\.png$/);
  assert.match(h.api.frame('success-down',417).src,/frame_0005\.png$/);
  assert.match(h.api.frame('success-down',500).src,/frame_0005\.png$/);
  assert.match(h.api.frame('success-down',2000).src,/frame_0005\.png$/);
  for (const action of ['fail-up','fail-down']) {
    assert.match(h.api.frame(action,0).src,new RegExp(action+'-6/frame_0000\\.png$'));
    assert.match(h.api.frame(action,417).src,/frame_0005\.png$/);
    assert.match(h.api.frame(action,2000).src,/frame_0005\.png$/);
  }
  assert.throws(()=>h.api.frame('missing',0));
});
