const assert=require('node:assert/strict');
module.exports=async page=>{
 await page.evaluate(()=>{Lobby.mode=2;Lobby.config().grade=6;Lobby.enter()});
 await page.waitForFunction(()=>Lobby.current()==='grade');
 await page.evaluate(()=>Lobby.confirm());

 const holder=page.locator('iframe[title="升学挑战"]');
 await holder.waitFor({timeout:20000});
 const frame=async()=> (await holder.elementHandle()).contentFrame();
 const wait=async name=>{
   await page.waitForFunction(name=>decodeURI(document.querySelector('iframe[title="升学挑战"]')?.contentWindow?.location.href||'').includes(name),name,{timeout:25000});
   const f=await frame();await f.waitForLoadState('domcontentloaded');console.log(name);
   return f;
 };
 let f=await wait('review-enroll');
 await f.waitForSelector('#stage[data-flow=ready]');
 await f.waitForSelector('#card');
 assert.equal(await f.locator('#card > text').textContent(),'体感准备');
 const input=state=>page.evaluate(state=>schoolInput({state,id:'device:test'}),state);
 await input('hold');await page.waitForTimeout(300);await input('away');
 await page.waitForTimeout(800);
 assert.equal(await f.locator('#stage').getAttribute('data-flow'),'ready');
 await input('hold');await page.waitForTimeout(500);await input('hold');
 assert.equal(await f.locator('#stage').getAttribute('data-flow'),'ready');
 await f.waitForSelector('#stage[data-flow=verify]');
 assert.equal(await page.evaluate(()=>schoolSession.id),'device:test');
 await f.waitForSelector('#stage[data-flow=play]');
 assert.equal(await f.locator('#card').count(),0);
 const start=await page.evaluate(()=>schoolSession.role);
 for(let i=0;i<(6-start)%4;i++){await page.keyboard.press('ArrowRight');await page.waitForTimeout(750)}
 await page.keyboard.press('Space');
 f=await wait('学习.html');
 const ready=async()=>f.waitForFunction(()=>typeof s!=='undefined'&&s?.phase==='answer');
 await ready();
 await require('./grade232.browser.cjs')(page,f);
 assert.equal(await page.evaluate(()=>schoolSession.role),2);
 await f.waitForFunction(()=>bird.naturalWidth>0&&bird.src.includes('congcong-sequences'));
 await page.keyboard.press('Escape');
 await f.waitForSelector('#result.p12 h2');
 assert.equal(await f.locator('#result h2').textContent(),'游戏暂停');
 await page.keyboard.press('Escape');
 async function answer(ok){
   await ready();
   await f.waitForSelector('#stem canvas');
   const right=await f.evaluate(()=>s.q.right);
   await page.keyboard.press(right===Number(ok)?'ArrowRight':'ArrowLeft');
   await page.keyboard.press('Space');
   await f.waitForFunction(()=>s.phase!=='answer');
 }
 async function report(outcome){
   f=await wait('成绩单.html?case='+outcome);
   await f.waitForSelector('#go:visible');
   assert.ok(await f.locator('#rows .row').count());
   if(outcome!=='learn'){
     const rows=await f.locator('#rows .row').evaluateAll(nodes=>nodes.map(el=>[el.querySelector('.score').textContent,el.querySelector('.grade').textContent]));
     assert.equal(rows.reduce((n,[score])=>n+Number(score.split('/')[1]),0),outcome==='pass'?20:3);
     if(outcome==='pass')for(const [score,grade] of rows)assert.equal(grade,Number(score.split('/')[1])>=3?'A+':'A');
   }
   await f.locator('#go').click();
 }
 await require('./grade232-cycle.browser.cjs')(page,f);
 await answer(false);await report('learn');
 f=await wait('学习.html');
 for(let i=0;i<15;i++)await answer(true);
 f=await wait('毕业考试.html');
 await ready();
 assert.match(await f.locator('#count').textContent(),/1 \/ 20/);
 await f.waitForFunction(()=>s.lives===2);
 assert.equal(await f.evaluate(()=>s.marks[0].result),'timeout');
 for(let i=0;i<2;i++)await answer(false);
 await report('fail');
 f=await wait('毕业考试.html');
 for(let i=0;i<20;i++)await answer(true);
 await report('pass');
 f=await wait('拍照.html');
 await f.waitForSelector('#shoot:enabled');
 await page.keyboard.press('Enter');await f.waitForSelector('body[data-phase=review]');
 await page.keyboard.press('ArrowLeft');await f.waitForSelector('body[data-phase=live]');
 await page.keyboard.press('Enter');await f.waitForSelector('body[data-phase=review]');
 await page.keyboard.press('ArrowRight');await wait('升学.html');
 f=await wait('学习.html');await ready();
 assert.deepEqual(await page.evaluate(()=>[schoolSession.grade,schoolSession.role]),[7,2]);
 console.log('PASS school');
};
