const test = require('node:test');
const assert = require('node:assert/strict');
const {create, generate} = require('../../03_代码/src/ui/review-store.js');
function memory() { const m = new Map(); return {getItem:k=>m.get(k) ?? null,setItem:(k,v)=>m.set(k,v)}; }
test('按玩家和题目去重并保留最新错误', () => {
  const s = create(memory());
  s.collect({player:1,question:10,source:'quiz',options:['错'],outcome:'wrong',at:5});
  s.collect({player:1,question:10,source:'quiz',options:['新'],outcome:'timeout',at:7});
  s.collect({player:1,question:10,source:'quiz',options:['旧'],outcome:'wrong',at:6});
  assert.equal(s.read().length,1); assert.deepEqual(s.read()[0].options,['新']);
});
test('答对消除仅影响指定玩家题目，记录持久', () => {
  const mem=memory(), s=create(mem);
  for (const player of [1,2]) s.collect({player,question:10,outcome:'unanswered',at:1});
  s.clear(1,10); assert.deepEqual(create(mem).roster().map(p=>p.id),['2']);
});
test('存储失败不伪称已保存', () => {
  const s=create({getItem:()=>null,setItem:()=>{throw Error('空间不足');}});
  assert.throws(()=>s.collect({player:1,question:10,outcome:'wrong'}),/空间不足/);
});
test('按照最新题库生成一对正确和错误选项', () => {
  const q={stem:'题目',correct:['新正确'],wrong:['旧正确','错误']};
  const v=generate({question:1,source:'quiz',options:['旧正确']},q,()=>0.9);
  assert.deepEqual(v.labels,['旧正确','新正确']);
  assert.equal(v.correctIndex,1);
  assert.equal(generate({question:1},null),null);
});
test('图片题保留原图片标识和正确选项',()=>{
 const q={stem:'选图片',type:'image',correct:['cat'],wrong:['dog'],pic:{assetId:'bird',n:2}};
 const v=generate({question:2,source:'quiz',options:['dog']},q,()=>0.9);
 assert.deepEqual(v.images,['dog','cat']); assert.equal(v.stemImage,'bird');assert.equal(v.stemImageCount,2);
});
test('题库不完整时仅隐藏缺失题目，不删除本机记录',()=>{
 const mem=memory(),s=create(mem);for(const question of [1,2])s.collect({player:1,question,outcome:'wrong'});
 assert.deepEqual(s.reconcile(new Map([['1',{}]])).map(r=>r.question),['1']);
 assert.deepEqual(s.read().map(r=>r.question),['1','2']);
 assert.equal(s.reconcile(new Map([['1',{}],['2',{}]])).length,2);
});
