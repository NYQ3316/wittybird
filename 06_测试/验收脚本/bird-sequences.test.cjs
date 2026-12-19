'use strict';
// 角色资源、时间轴与加载失败重试的回归检查。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../03_代码/src');
const source = fs.readFileSync(path.join(root, 'ui/bird-sequences.js'), 'utf8');
const specs = {idle:[26,24,34,26], 'sad-idle':[26,25,26,26], entrance:[72,72,72,72], 'success-up':[12,12,24,24], 'fail-up':[12,12,12,12], 'success-down':[24,24,24,24], 'fail-down':[24,24,24,24], 'fail-down-quiz':[24,24,24,24]};
const roles=['naonao','pipi','congcong','lele'];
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
test('四个角色实际加载的每一张序列帧都存在', async () => {
  const h=harness();await h.api.load();
  for(const url of h.attempts.keys())assert.ok(fs.existsSync(path.join(root,url)),url);
  for(const [i,role] of roles.entries()){
    for(const [name,counts] of Object.entries(specs)){
      const folder=name==='success-down'?'success-down-v187':name.startsWith('fail-down')?'fail-down-v187':name;
      const prefix=`assets/characters/${role}-sequences/${folder}/`;
      assert.equal([...h.attempts.keys()].filter(url=>url.startsWith(prefix)).length,counts[i],prefix);
    }
  }
});
test('新增角色序列和结算图集尺寸完整', () => {
  const pngSize = file => { const bytes=fs.readFileSync(file); assert.equal(bytes.subarray(1,4).toString(), 'PNG'); return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)]; };
  for (const role of ['pipi','congcong','lele']) {
    const dir=path.join(root,'assets/characters',`${role}-sequences`);
    const counts={entrance:72,'fail-up':12,victory:72,applause:72,'success-down-v187':24,'fail-down-v187':24};
    for(const key of ['idle','sad-idle','success-up'])counts[key]=specs[key][roles.indexOf(role)];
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
    assert.deepEqual(pngSize(path.join(dir,'victory-atlas.png')),[3072,6144]);
    assert.deepEqual(pngSize(path.join(dir,'applause-atlas.png')),[1536,3072]);
  }
});
test('按人数计算入局时间，结果阅读与动作并行', () => {
  const {api} = harness();
  for (let count=1;count<=4;count++) {
    const t=api.opening(count); assert.equal(t.entranceStarts.length,count);
    assert.equal(t.rollStart,350); assert.equal(t.rollEnd,350);
    for(let i=0;i<count;i++) assert.equal(t.entranceStarts[i],350+200*i);
    assert.equal(t.jumpStart,350+200*(count-1)+3000+800);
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
    // 关系链传导等大：待机→胜跳→胜落、待机→败跳→败落（头壳宽为姿态不变量）
    const W={idle:[115,127,112,120], su0:[120,112,95,123], suL:[161,141,101,129], sd0:[119,117,117,137], fu0:[94,94,100,132], fuL:[96,94,101,126], fd0:[101,103,88,130]};
    const near=(a,b)=>Math.abs(a/b-1)<0.02;
    assert.ok(near(api.scale(role,'success-up')*W.su0[role], api.scale(role,'idle')*W.idle[role]), `${role} 待机→胜跳`);
    assert.ok(near(api.scale(role,'success-down')*W.sd0[role], api.scale(role,'success-up')*W.suL[role]), `${role} 胜跳→胜落`);
    assert.ok(near(api.scale(role,'fail-up')*W.fu0[role], api.scale(role,'idle')*W.idle[role]), `${role} 待机→败跳`);
    assert.ok(near(api.scale(role,'fail-down-quiz')*W.fd0[role], api.scale(role,'fail-up')*W.fuL[role]), `${role} 败跳→败落`);
  }
});
test('登场尾帧与待机首帧使用各动作唯一倍率', () => {
  const {api}=harness();
  for (const [role,entranceHeight,idleHeight] of [[0,204,236],[1,223,248],[2,214,251],[3,183,252]]) {
    const actual=entranceHeight*api.scale(role,'entrance');
    const target=idleHeight*api.scale(role,'idle');
    assert.ok(Math.abs(actual/target-1)<0.01, `role ${role}: ${actual} vs ${target}`);
  }
  const game=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(game,/BirdSequences\.frame\('idle', Math\.max\(0, t - timeline\.jumpEnd\), true, i\)/);
});

test('共享缓存、失败重试、并发上限和 24fps 定格与循环', async () => {
  const fail='assets/characters/naonao-sequences/idle/frame_0000.png';
  const h=harness(fail);await assert.rejects(h.api.load(),/idle\/frame_0000/);await h.api.load();
  assert.equal(h.attempts.get(fail),2);assert.ok(h.max()<=8);
  for(const [url,n] of h.attempts)if(url!==fail)assert.equal(n,1,url);
  for(const [i,role] of roles.entries())for(const [name,counts] of Object.entries(specs)){
    const folder=name==='success-down'?'success-down-v187':name.startsWith('fail-down')?'fail-down-v187':name;
    const url=n=>`assets/characters/${role}-sequences/${folder}/frame_${String(n).padStart(4,'0')}.png`;
    const count=counts[i];
    for(const ms of [0,41,42,84,417,500,999,1000,2000,3001]){
      const f=Math.floor(ms*24/1000);
      assert.equal(h.api.frame(name,ms,false,i).src,url(Math.min(f,count-1)));
      assert.equal(h.api.frame(name,ms,true,i).src,url(f%count));
    }
  }
  assert.throws(()=>h.api.frame('missing',0));
});
