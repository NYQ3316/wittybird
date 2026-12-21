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
test('人数页双态头像按席位与人数切换并保持统一尺寸', () => {
  const source=fs.readFileSync(path.join(root,'03_代码/src/ui/lake-lobby.js'),'utf8');
  const context={matchMedia:()=>({matches:false}),LobbyAssemblyV11:spec,document:{createElement:()=>({style:{}})}};
  vm.runInNewContext(source.replace('function layeredPaint(screen,next,voiceOn=false)', 'function layeredPaint(screen,next,voiceOn=false)')+';this.paint=LakeLobby.gradeChrome;',context);
  for(let selected=0;selected<3;selected++) {
    const buttons=[2,3,4].map(value=>({dataset:{value:String(value)},style:{}}));
    const layer={children:[],replaceChildren(){this.children=[];},append(el){this.children.push(el);}};
    const stage={dataset:{v11Page:'04'},querySelectorAll:()=>buttons,querySelector:()=>layer};
    context.paint({querySelector:()=>stage},selected,false);
    const avatars=layer.children.filter(el=>el.src && el.src.includes('player-'));
    assert.equal(avatars.length,9);
    let offset=0;
    for(let card=0;card<3;card++) for(let role=1;role<=card+2;role++) {
      const el=avatars[offset++], focus=card===selected, state=focus?'focus':'idle', size=focus?90:72;
      assert.match(el.src,new RegExp(`player-${state}-${role}\\.png`));
      assert.doesNotMatch(el.style.cssText,/transform/);
      const bytes=fs.readFileSync(path.join(assets,`player-${state}-${role}.png`));
      assert.equal(bytes.readUInt32BE(16),size); assert.equal(bytes.readUInt32BE(20),size);
    }
  }
  for(let role=1;role<=4;role++) assert.notDeepEqual(fs.readFileSync(path.join(assets,`player-idle-${role}.png`)),fs.readFileSync(path.join(assets,`player-focus-${role}.png`)));
});
test('普通准备入场焦点留在容器，主动聚焦提示仍可使用', () => {
  const html=fs.readFileSync(path.join(root,'03_代码/src/index.html'),'utf8');
  assert.match(html,/this\.glassReady = Page05Ready\.mount\([\s\S]*?this\.screen\.focus\(\{preventScroll:true\}\)/);
  assert.doesNotMatch(html,/this\.glassReady\.focus\(0\)/);
  assert.match(html,/\.p05-slot:focus-visible\{outline:/);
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
