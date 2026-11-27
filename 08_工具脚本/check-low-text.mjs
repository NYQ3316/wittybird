/* 低年级新题「用字 / 撞题干」预检
   ------------------------------------------------------------
   为什么单独做：一、二年级题库的硬门槛是"每个字都在本年级识字表内"。
   写完再塞进 index.html、再跑 chrome-check 才发现超纲，一次要等两分钟；
   这里直接对着页面里的 lowOver() 逐字复核，改一个词几秒钟就能看到结果。

   输入：JSON 数组，每项 {g, s, a, w, kp}
     g  年级（1/2）      s 题干
     a  正确答案（单选为字符串，多答案为数组）
     w  干扰项数组        kp 板块名（只做提示，不校验）
   输出：每题一行结论；有问题的项列在最后。
   用法：node check-low-text.mjs [候选JSON路径]
   路径基于脚本自身位置解析，不依赖运行目录 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));            // 本脚本所在目录：wittybird/08_工具脚本
const ROOT = path.resolve(HERE, '..');                                // wittybird 根目录
const file = process.argv[2] || path.join(ROOT, '05_资产管理/题库/_low-candidates.json');
const items = JSON.parse(fs.readFileSync(file, 'utf8'));

const srv = http.createServer((q, r) => {
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  r.end(fs.readFileSync(path.join(ROOT, '03_代码/src/index.html')));
});
await new Promise(r => srv.listen(8201, r));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.goto('http://localhost:8201', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 1200));

const res = await p.evaluate((list) => {
  // 已有题干（同年级全库）：新题撞上会被 installLowBank 去重静默删掉
  const exist = new Set(BANK.filter(q => q.grade <= 2).map(q => q.grade + '|' + q.stem));
  const seen = new Set();
  const bad = [];
  for (const it of list) {
    const g = it.g;
    const ans = Array.isArray(it.a) ? it.a : [it.a];
    const errs = [];
    const overStem = lowOver(it.s, g).join('');
    if (overStem) errs.push('题干超纲:' + overStem);
    const overAns = [...new Set(ans.flatMap(x => lowOver(x, g)))].join('');
    if (overAns) errs.push('答案超纲:' + overAns);
    for (const w of it.w) {
      const o = lowOver(w, g).join('');
      if (o) errs.push('错项「' + w + '」超纲:' + o);
    }
    // 判断题只有「对/错」两个选项，不适用"错项≥3"这条（渲染层也按两选项处理）
    const isJudge = ans.length === 1 && (ans[0] === '对' || ans[0] === '错');
    if (!isJudge && it.w.length < 3) errs.push('错项不足 3 个');
    if (new Set(it.w).size !== it.w.length) errs.push('错项有重复');
    if (it.w.some(w => ans.includes(w))) errs.push('错项与答案重复');
    if (exist.has(g + '|' + it.s)) errs.push('撞已有题干');
    if (seen.has(g + '|' + it.s)) errs.push('本批题干重复');
    seen.add(g + '|' + it.s);
    if (errs.length) bad.push({ g, s: it.s, errs });
  }
  return { total: list.length, bad };
}, items);

console.log('预检', res.total, '题｜问题', res.bad.length, '题');
for (const it of res.bad) {
  console.log('  ' + it.g + '年级「' + it.s + '」→ ' + it.errs.join('；'));
}
await b.close(); srv.close();
process.exit(res.bad.length ? 1 : 0);
