/* 局前分层资源、坐标和题库覆盖回归。 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const assets = path.join(root, '03_代码/src/assets/ui/lobby-v11');
const spec = JSON.parse(fs.readFileSync(path.join(assets, 'assembly.json')));
const bank = JSON.parse(fs.readFileSync(path.join(root, '04_配置/游戏配置/question-bank.json')));
const expected = {1:['chinese','extra','math','morals','science'],2:['chinese','extra','math','morals','science'],3:['chinese','english','extra','math','morals','science'],4:['chinese','computer','english','extra','math','morals','science'],5:['chinese','computer','english','extra','math','morals','science'],6:['chinese','computer','english','extra','math','morals','science']};
test('全部局前装配状态引用有效素材与规范文字等级', () => {
  const sizes = {H1:72,H2:48,B:36,S:30,N:144,NF:180};
  for (const page of ['02','03','04']) for (const [name,state] of Object.entries(spec.layout[page])) {
    for (const [key,x,y] of state.images) {
      assert.ok(fs.existsSync(path.join(assets,key+'.png')), `${page} ${name} ${key}`);
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    }
    for (const t of state.text) {
      assert.equal(t.size,sizes[t.level],`${page} ${name} ${t.v}`);
      assert.ok(t.w>0 && t.h>0 && Number.isFinite(t.x) && Number.isFinite(t.y));
    }
  }
  assert.equal(Object.keys(spec.layout['02']).length,4);
  assert.equal(Object.keys(spec.layout['03']).length,12);
  assert.equal(Object.keys(spec.layout['04']).length,3);
});
test('当前题库六年级学科与定版侧页一致', () => {
  for(let grade=1;grade<=6;grade++) {
    const found=[...new Set(bank.questions.filter(q=>q.grade===grade).map(q=>q.subject))].sort();
    assert.deepEqual(found,[...expected[grade]].sort(),`${grade}年级`);
  }
});
test('普通准备使用定版资源且保留七种状态和独立模拟', () => {
  const source=fs.readFileSync(path.join(root,'03_代码/src/ui/page-05-ready.js'),'utf8');
  const ctx={}; vm.runInNewContext(source+';this.api=Page05Ready;',ctx);
  assert.equal(ctx.api.STATES.length,7);
  assert.deepEqual(Array.from(ctx.api.CENTER_X[4]),[375,765,1155,1545]);
  assert.match(source,/assets\/ui\/lobby-v11\//);
  for (let i=0;i<4;i++) for(const prefix of ['av','ready','away']) assert.ok(fs.existsSync(path.join(assets,prefix+i+'.png')));
  assert.ok(new ctx.api.Simulation(4).slots.length===4);
});
