"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { reviewQuestions, reviewLoop } = require("../../03_代码/src/ui/review-loop.js");

function createLoop(questions = fixture, ms) {
  const events = [];
  const emit = (name, state) => events.push({ name, state });
  const loop = ms === undefined
    ? reviewLoop(questions, emit)
    : reviewLoop(questions, emit, ms);

  return { loop, events };
}

function answerCurrent(loop, now, side = 0) {
  loop.open(now);
  loop.move(side, now + 1);
  loop.jump(now + 2);
  loop.tick(now + 332);
}

const fixture=[{id:'1',stem:'题目',options:['对','错'],right:0}];

test('最新错题、玩家隔离、下架过滤',()=>{
 const records=[['a',1,3],['b',2,2],['a',1,1],['a',3,4]].map(([player,question,at])=>({player,question,at}));
 const got=reviewQuestions(records,'a',new Map([['1',1],['2',2]]),(r,q)=>q&&{id:q,text:String(r.at),labels:['好','坏'],correctIndex:0});
 assert.deepEqual(got.map(q=>[q.id,q.stem,q.right,q.options]),[[1,'3',0,['好','坏']]]);
});

test("start emits the first question and repeated starts do nothing", () => {
  const { loop, events } = createLoop();
  loop.start(100);
  loop.start(101);

  assert.equal(events.length, 1);
  assert.equal(events[0].name, "question");
  assert.equal(events[0].state.phase, "opening");
  assert.equal(events[0].state.index, 0);
});

test("opens, moves sides, and gives a hint when jumping without a side", () => {
  const { loop, events } = createLoop();
  loop.start(0);
  loop.open(1);
  loop.jump(2);
  loop.move(0, 3);
  loop.move(0, 4);
  loop.move(2, 5);
  loop.jump(6);

  assert.deepEqual(events.map(event => event.name), [
    "question", "ready", "hint", "move", "jump"
  ]);
  assert.equal(events.at(-1).state.side, 0);
});

test("valid jump resolves correct and wrong answers after the jump delay", () => {
  for (const side of [0, 1]) {
    const { loop, events } = createLoop();
    loop.start(0);
    loop.open(0);
    loop.move(side, 1);
    loop.jump(2);

    assert.equal(events.at(-1).name, "jump");
    loop.tick(331);
    assert.equal(events.at(-1).name, "jump");
    loop.tick(332);

    assert.equal(events.at(-1).name, "feedback");
    assert.equal(events.at(-1).state.marks.length, 1);
    assert.equal(
      events.at(-1).state.marks[0].result,
      side === fixture[0].right ? "correct" : "wrong"
    );
  }
});

test("answer timeout is settled at its deadline and later input is ignored", () => {
  const { loop, events } = createLoop(undefined, 50);
  loop.start(0);
  loop.open(0);
  loop.tick(49);
  assert.equal(events.at(-1).name, "ready");

  loop.tick(50);
  assert.equal(events.at(-1).name, "feedback");
  assert.equal(events.at(-1).state.marks[0].result, "timeout");

  const count = events.length;
  loop.move(1, 51);
  loop.jump(51);
  assert.equal(events.length, count);
});

test('读题可答、截止前起跳有效、续练继承位置',()=>{
 const loop=reviewLoop(fixture,()=>{},7000,0);
 loop.start(0);loop.open(220,true);loop.tick(8000);
 assert.equal(loop.state().deadline,null);
 loop.voiceEnd(8000);loop.jump(14999);loop.jump(15000);loop.tick(15329);
 assert.equal(loop.state().cleared,1);
 loop.tick(16579);
 assert.equal(loop.state().phase,'end');
 assert.equal(loop.state().left,0);
});

test('14 道仅抽 12 道，全部答错也不重复，不消除',()=>{
 const questions=Array.from({length:14},(_,id)=>({...fixture[0],id}));
 const {loop}=createLoop(questions);
 loop.start(0);
 for(let i=0;i<12;i++){
   answerCurrent(loop,i*2000,1);
   loop.tick(i*2000+1582);
 }
 const s=loop.state();
 assert.equal(s.phase,'end');
 assert.equal(s.left,14);
 assert.equal(s.total,12);
 assert.equal(new Set(s.marks.map(m=>m.id)).size,12);
});

test('组队仅记录在场玩家，绑定设备 ID 或本机座位',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const html=fs.readFileSync(path.resolve(__dirname,'../../03_代码/src/ui/team-competition.html'),'utf8');
 const saved=[];
 const context={r:{id:42,startHp:[1,0,1,1],options:[{text:'甲'},null,{text:'丙'},{text:'丁'}]},
   g:{teamMap:[{id:'device:a'},{id:'device:b'},{id:'key:2'},{id:'key:3'}]},
   parent:{reviewDB:()=>({collect:e=>saved.push(e)})}};
 vm.runInNewContext(html.slice(html.indexOf('function collectReview('),html.indexOf('function reveal(){')),context);
 context.collectReview(0,'wrong');context.collectReview(1,'wrong');context.collectReview(2,'unanswered');
 assert.deepEqual(saved.map(e=>[e.player,e.question,e.options[0],e.outcome]),[['device:a',42,'甲','wrong'],[3,42,'丙','unanswered']]);
});
