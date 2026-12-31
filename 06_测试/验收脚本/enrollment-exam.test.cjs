const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const SchoolRules=require('../../03_代码/src/ui/school/school-rules.js');
const load=(file,name,ctx={})=>vm.runInNewContext(
  fs.readFileSync(path.join(__dirname,'../../03_代码/src/ui',file),'utf8')+'\n'+name,ctx);
const aggregate=load('school/score.js','aggregate');
test('毕业成绩逐科独立，超时计入分母及错误次数',()=>{
  const records=[];
  for(const [subject,correct,wrong] of [['数学',1,0],['英语',2,0],['语文',3,0],['科学',4,1],['计算机与 AI',0,2],['课外知识',0,3],['道德与法治',0,0]]){
    records.push({subject,result:'pending'});
    for(let i=0;i<correct;i++)records.push({subject,result:'correct'});
    for(let i=0;i<wrong;i++)records.push({subject,result:i?'wrong':'timeout'});
  }
  const by=Object.fromEntries(aggregate(records).map(r=>[r.subject,r]));
  assert.deepEqual(Object.values(by).map(r=>r.rating),['A','A+','A','A','不评级','B','C']);
  assert.equal(by['科学'].total,5);
  assert.equal(by['科学'].correct,4);
  assert.equal(aggregate(records,false)[0].rating,'A+');
});
test('20 题是整场上限，第三次超时立刻结束',()=>{
  const loop=load('school/exam.js','examLoop',{SchoolRules});
  for(const misses of [0,2,3]){
    const game=loop(Array(25).fill({right:0}),()=>{},20000);
    let state=game.start(0),time=0;
    for(let i=0;i<25&&state.phase!=='end';i++){
      game.open(time);
      if(i<misses)game.tick(time+20000);
      else {game.move(0,time);game.jump(time);game.tick(time+330)}
      state=game.tick(time+=22000);
    }
    assert.equal(state.phase,'end');
    assert.equal(state.lives,3-misses);
    assert.equal(state.marks.length,misses===3?3:20);
  }
});
test('准备中断、换人、匿名连续帧、指定身份和退出清理',()=>{
  const timers=new Set(),out=[];
  const create=load('enrollment-ready.js','createEnrollmentReady',{
    setTimeout(fn,ms){assert.equal(ms,1000);timers.add(fn);return fn},
    clearTimeout(fn){timers.delete(fn)}
  });
  const done=p=>out.push(p.id);
  const a=create({done});
  a.input({state:'hold'});const first=[...timers][0];
  a.input({state:'hold'});a.input({state:'ready'});
  assert.equal([...timers][0],first);assert.equal(out.length,0);
  a.input({state:'away'});assert.equal(timers.size,0);
  a.input({state:'hold',id:'a'});a.input({state:'hold',id:'b'});
  assert.equal(timers.size,1);const fire=[...timers][0];timers.delete(fire);fire();a.input({state:'ready',id:'c'});
  assert.deepEqual(out,['b']);
  const b=create({expectedId:'x',done});
  b.input({state:'ready',id:'y'});b.input({state:'hold',id:'x'});b.destroy();
  assert.equal(timers.size,0);b.input({state:'ready',id:'x'});
  assert.deepEqual(out,['b']);
});
