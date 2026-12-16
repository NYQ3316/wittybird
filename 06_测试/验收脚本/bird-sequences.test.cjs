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
test('新增角色序列和结算图集尺寸完整', () => {
  const pngSize = file => { const bytes=fs.readFileSync(file); assert.equal(bytes.subarray(1,4).toString(), 'PNG'); return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)]; };
  for (const role of ['pipi','congcong','lele']) {
    const dir=path.join(root,'assets/characters',`${role}-sequences`);
    const counts={idle:12,'sad-idle':role==='lele'?13:12,entrance:36,'success-up':15,'fail-up':6,victory:36,applause:36};
    for (const [action,count] of Object.entries(counts)) {
      const folder=path.join(dir,action);
      const files=fs.readdirSync(folder).filter(name=>/^frame_\d{4}\.png$/.test(name)).sort();
      assert.equal(files.length,count,`${role}/${action}`);
      for(let i=0;i<count;i++) {
        assert.equal(files[i],`frame_${String(i).padStart(4,'0')}.png`);
        const size=action==='victory'?512:256;
        assert.deepEqual(pngSize(path.join(folder,files[i])),[size,size]);
      }
    }
    assert.deepEqual(pngSize(path.join(dir,'victory-atlas.png')),[3072,3072]);
    assert.deepEqual(pngSize(path.join(dir,'applause-atlas.png')),[1536,1536]);
  }
});
test('按人数计算入局时间，结果阅读与动作并行', () => {
  const {api} = harness();
  for (let count=1;count<=4;count++) {
    const t=api.opening(count); assert.equal(t.entranceStarts.length,count);
    assert.equal(t.rollStart,350); assert.equal(t.rollEnd,2350);
    for(let i=0;i<count;i++) assert.equal(t.entranceStarts[i],2350+200*i);
    assert.equal(t.jumpStart,2350+200*(count-1)+3000);
    assert.equal(t.jumpEnd,t.jumpStart+200); assert.equal(t.revealAt,t.jumpEnd+1200);
  }
  for(const x of [0,5,-1,1.5,NaN,'2',null]) assert.throws(()=>api.opening(x));
  assert.equal(api.settleAt(1000,[]),4000);
  assert.equal(api.settleAt(1000,[2500,5000]),5000);
  assert.equal(api.settleAt(1000,[3000]),4000);
});
test('同一角色动作使用单一全局倍率，下落回退与待机一致', () => {
  const {api}=harness();
  for(let role=0;role<4;role++) {
    for(const action of Object.keys(specs)) {
      const scale=api.scale(role,action);
      assert.ok(Number.isFinite(scale) && scale>0, `${role}/${action}`);
      for(const elapsed of [0,84,499,1000]) assert.equal(api.scale(role,action),scale,`${role}/${action}/${elapsed}`);
    }
    if(role>0) for(const action of ['success-down','fail-down','fail-down-quiz']) assert.equal(api.scale(role,action),api.scale(role,'idle'));
  }
  assert.equal(api.scale(1,'fail-up'),api.scale(1,'idle'));
});
test('登场尾帧与待机首帧使用各动作唯一倍率', () => {
  const {api}=harness();
  for (const [role,entranceHeight,idleHeight] of [[2,243,251],[3,208,252]]) {
    const actual=entranceHeight*api.scale(role,'entrance');
    const target=idleHeight*api.scale(role,'idle');
    assert.ok(Math.abs(actual/target-1)<0.01, `role ${role}: ${actual} vs ${target}`);
  }
  const game=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(game,/BirdSequences\.frame\('idle', Math\.max\(0, t - timeline\.jumpEnd\), true, i\)/);
});

test('加载共享缓存，失败可重试，最多并发八张，12fps 定格及循环', async () => {
  const fail='assets/characters/naonao-sequences/idle-12/frame_0000.png';
  const h=harness(fail); await assert.rejects(h.api.load()); await h.api.load();
  assert.equal(h.attempts.size,412); assert.equal(h.attempts.get(fail),2); assert.ok(h.max()<=8);
  assert.match(h.api.frame('sad-idle',999,true).src,/sad-idle-12\/frame_0011\.png$/);
  assert.match(h.api.frame('sad-idle',1000,true).src,/sad-idle-12\/frame_0000\.png$/);
  assert.match(h.api.frame('fail-down-quiz',999).src,/fail-down-v187\/frame_0011\.png$/);
  for (let i=1;i<4;i++) {
    const role=['','pipi','congcong','lele'][i];
    assert.match(h.api.frame('idle',0,false,i).src,new RegExp(role+'-sequences/idle/frame_0000.png$'));
    for (const action of ['success-down','fail-down','fail-down-quiz']) {
      const folder=action==='success-down'?'success-down-v187':'fail-down-v187';
      assert.match(h.api.frame(action,0,false,i).src,new RegExp(role+'-sequences/'+folder+'/frame_0000.png$'));
      assert.match(h.api.frame(action,999,false,i).src,new RegExp(role+'-sequences/'+folder+'/frame_0011.png$'));
    }
    assert.match(h.api.frame('success-up',2000,false,i).src,/frame_0014.png$/);
  }
  assert.match(h.api.frame('sad-idle',1000,true,3).src,/frame_0012.png$/);
  assert.match(h.api.frame('idle',0).src,/frame_0000\.png$/);
  assert.match(h.api.frame('idle',84).src,/frame_0001\.png$/);
  assert.match(h.api.frame('idle',999,true).src,/frame_0011\.png$/);
  assert.match(h.api.frame('idle',1000,true).src,/frame_0000\.png$/);
  assert.match(h.api.frame('idle',1000).src,/frame_0011\.png$/);
  assert.match(h.api.frame('success-up',0).src,/frame_0000\.png$/);
  assert.match(h.api.frame('success-up',500).src,/frame_0005\.png$/);
  for (const action of ['success-down','fail-down']) {
    assert.match(h.api.frame(action,0).src,new RegExp(action+'-v187/frame_0000\\.png$'));
    assert.match(h.api.frame(action,417).src,/frame_0005\.png$/);
    assert.match(h.api.frame(action,999).src,/frame_0011\.png$/);
    assert.match(h.api.frame(action,2000).src,/frame_0011\.png$/);
  }
  assert.match(h.api.frame('fail-up',417).src,/frame_0005\.png$/);
  assert.throws(()=>h.api.frame('missing',0));
});
