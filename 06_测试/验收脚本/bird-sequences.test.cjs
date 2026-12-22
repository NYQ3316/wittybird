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
test('四角色七动作首尾使用同一实测倍率，失败下落两个别名共用', async () => {
  const {api}=harness();
  await api.load();
  // 七动作_取点与倍率22：按 roles 顺序固定 [倍率, 首帧宽, 尾帧宽]，不依赖外部测量文件。
  const targets=[106.67,108.13,111.78,92.05];
  const measured={
    idle:           [[1,106.67,106.67],[0.930,115.56,117.04],[0.937,118.52,120],[0.782,118.52,117.04]],
    'sad-idle':     [[1.014,105.19,105.19],[0.960,112.59,112.59],[0.898,124.44,124.44],[0.777,118.52,118.52]],
    entrance:       [[1.171,90.37,91.85],[1.021,108.15,103.70],[1.110,102.22,99.26],[1.036,84.44,93.33]],
    'success-up':   [[0.947,111.11,114.07],[1.043,102.22,105.19],[1.237,90.37,90.37],[1.120,82.96,81.48]],
    'success-down': [[1.200,88.89,88.89],[1.149,90.37,97.78],[1.227,90.37,91.85],[1.071,84.44,87.41]],
    'fail-up':      [[1.220,87.41,87.41],[1.280,84.44,84.44],[1.152,96.30,97.78],[1.090,84.44,84.44]],
    'fail-down':    [[1.116,93.33,97.78],[1.140,93.33,96.30],[1.312,82.96,87.41],[0.777,117.04,120]]
  };
  for(const [i,role] of roles.entries()) {
    for(const [action,counts] of Object.entries(specs)) {
      const [expected,first,last]=measured[action==='fail-down-quiz'?'fail-down':action][i];
      const label=`${role}/${action}`;
      // 动作形变最大偏差为乐乐登场尾帧约 5.04%；首尾均值应在目标的 0.1% 内。
      let sum=0;
      for(const [index,width] of [[0,first],[counts[i]-1,last]]) {
        const frame=api.frame(action,Math.ceil(index*1000/24),false,i);
        assert.equal(path.basename(frame.src),`frame_${String(index).padStart(4,'0')}.png`,label);
        const scale=api.scale(i,action);
        assert.equal(scale,expected,`${label} 第 ${index} 帧倍率`);
        assert.ok(Math.abs(width*scale/targets[i]-1)<0.051,`${label} 第 ${index} 帧宽度`);
        sum+=width*scale;
      }
      assert.ok(Math.abs(sum/2/targets[i]-1)<0.001,`${label} 首尾平均宽度`);
    }
  }
});
test('登场跳入待机时从待机首帧开始循环', () => {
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
