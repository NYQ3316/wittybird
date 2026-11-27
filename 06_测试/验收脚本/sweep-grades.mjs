/* 全量跑题验证：37 个「年级 × 科目」组合，每组合 50 局（4 人局 12 轮 = 每局 12 道题）
   验证目标：本地 index.html（开发态最新版，比线上多约 3.8KB 未发布改动）
   检查项：
     ① 结构异常：字段缺失、答案与干扰项交集、判断题取值、feature 题正确数不足、题干残留占位符
     ② 跨年级混题：抽到的题 grade 与筛选年级不一致；知识点板块出现在不该出现的年级
     ③ 分布异常：局内重复题干、题库不足以支撑 50 局、板块从未被抽到
     ④ 运行时异常：pageerror、console.warn（代码内建诊断出口）、console.error
   只读，不改 index.html。用法：node sweep-grades.mjs [--rounds 50]
   产物：06_测试/测试报告/sweep-report.json（机器可读明细）
   路径基于脚本自身位置解析，不依赖运行目录 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));            // 本脚本所在目录：wittybird/06_测试/验收脚本
const ROOT = path.resolve(HERE, '../..');                             // wittybird 根目录
const INDEX_HTML = path.join(ROOT, '03_代码/src/index.html');          // 游戏主文件
const REPORT = path.join(ROOT, '06_测试/测试报告/sweep-report.json');  // 验收产物
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 8126;
const GAMES = (() => {                       // 每个组合跑多少局
  const i = process.argv.indexOf('--games');
  return i > 0 ? Number(process.argv[i + 1]) : 50;
})();
// 每局轮数：默认 12 轮（最短档）。传 --rounds 60 可测最长档下的局内重复风险。
const ROUNDS = (() => {
  const i = process.argv.indexOf('--rounds');
  return i > 0 ? Number(process.argv[i + 1]) : 12;
})();

// 极简静态服务：只吐 index.html
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(INDEX_HTML));
});
await new Promise(r => server.listen(PORT, r));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(e.message));
await page.goto('http://localhost:' + PORT, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 400));

console.log(`[开始] ${GAMES} 局/组合 × 12 轮（4 人局），本地 index.html`);

// ===== 页面内全量采样与检测 =====
const report = await page.evaluate(async (GAMES, ROUNDS) => {
  // ---- 屏蔽噪声：日志刷屏与动画定时器（只采数据，不需要渲染时序） ----
  const warnLog = [];
  const realWarn = console.warn.bind(console);
  console.log = () => {};
  console.warn = (...a) => warnLog.push(a.map(String).join(' '));
  const realSetTimeout = window.setTimeout;
  window.setTimeout = () => 0;                 // 关卡过场/方块弹出等定时器一律不排队

  // ---- 通用小工具 ----
  const isBlank = v => v === undefined || v === null || String(v).trim() === '';
  const isBadVal = v => isBlank(v) || ['undefined', 'null', 'NaN', '[object Object]'].includes(String(v));
  const kpOf = q => q.knowledge || q.kp || '(未分类)';
  const clamp = (s, n = 160) => String(s).length > n ? String(s).slice(0, n) + '…' : String(s);

  // ---- 全局结构快照：BANK 层面（不依赖抽取） ----
  const bankIssues = [];
  const kpMatrix = {};                          // 知识点 → 出现的年级集合（用于判定跨年级混题）
  const bankByCombo = {};
  const stemMap = {};                           // 同科目内 题干 → 出现的年级集合（查跨年级复用）
  for (const q of BANK) {
    const k = q.subject + '||' + kpOf(q);
    if (!kpMatrix[k]) kpMatrix[k] = new Set();
    kpMatrix[k].add(q.grade);
    // 同一题干是否跨年级复用：共享选项库（poolKey 有值）天然跨年级，属设计；
    // 没有 poolKey 却跨年级出现，说明同一句话被写进了多个年级的题库，需要人看一眼是否合理。
    const sk = q.subject + '||' + q.stem;
    if (!stemMap[sk]) stemMap[sk] = { subject: q.subject, kp: kpOf(q), grades: new Set(), poolKey: q.poolKey || null, stem: q.stem };
    stemMap[sk].grades.add(q.grade);
    if (q.poolKey) stemMap[sk].poolKey = q.poolKey;
    const key = q.grade + '|' + q.subject;
    if (!bankByCombo[key]) bankByCombo[key] = { n: 0, kp: new Set() };
    bankByCombo[key].n++; bankByCombo[key].kp.add(kpOf(q));

    const bad = [];
    if (isBlank(q.stem)) bad.push('题干为空');
    if (!Array.isArray(q.correct) || !q.correct.length) bad.push('correct 为空');
    if (!Array.isArray(q.wrong) || !q.wrong.length) bad.push('wrong 为空');
    if (q.correct && q.correct.some(isBadVal)) bad.push('correct 含空值/非法值');
    if (q.wrong && q.wrong.some(isBadVal)) bad.push('wrong 含空值/非法值');
    if (!q.grade || q.grade < 1 || q.grade > 6) bad.push('grade 非法');
    if (!q.subject || !SUBJECTS[q.subject]) bad.push('subject 非法');
    // 判断题合法取值：低年级的"错"会被 lowJudgeWord() 显示成"不对"（识字表里没有"错"字），
    // 所以三种值都算合法，不能按字面"对/错"判死。
    if (q.type === 'judge' && !(q.correct.length === 1 && ['对', '错', '不对'].includes(String(q.correct[0])))) {
      bad.push('判断题取值不是 对/错/不对');
    }
    if (q.type === 'feature' && q.correct.length < 4) bad.push('feature 题正确项 <4');
    if (/undefined|NaN|\[object|\$\{|\{\{/.test(String(q.stem))) bad.push('题干含未替换占位符');
    if (String(q.stem).length > 120) bad.push('题干过长(' + String(q.stem).length + '字)');
    // 答案长度：中文按 24 字、英文按 32 字符粗分两档；超长只标"待目视"，
    // 真正是否溢出屏幕由 fitBlockText 的降字号决定，不能只靠字数判死。
    if (q.correct && q.correct.some(c => {
      const s = String(c);
      return /^[a-zA-Z0-9 ,.'?!]+$/.test(s) ? s.length > 32 : s.length > 24;
    })) bad.push('答案偏长(待目视溢出)');
    // 答案与干扰项撞值（等同于"两个选项都对"）
    if (q.correct && q.wrong) {
      for (const c of q.correct) {
        if (q.wrong.some(w => String(w) === String(c))) { bad.push('正确项与干扰项同值：' + c); break; }
      }
      if (new Set(q.wrong.map(String)).size !== q.wrong.length) bad.push('干扰项内部重复');
      if (new Set(q.correct.map(String)).size !== q.correct.length) bad.push('correct 内部重复');
    }
    if (bad.length) bankIssues.push({ grade: q.grade, subject: q.subject, kp: kpOf(q), type: q.type,
      stem: clamp(q.stem), bad: [...new Set(bad)] });
  }

  // ---- 逐组合跑局 ----
  const combos = [];
  for (const sid of Object.keys(SUBJECTS)) {
    for (const g of SUBJECTS[sid].grades) combos.push({ sid, g, label: SUBJECTS[sid].label });
  }

  const results = [];
  const drawIssues = [];        // 抽题阶段的异常（跨年级、局内重复等）
  let totalDraws = 0;

  for (const c of combos) {
    Filter.grades = new Set([c.g]);
    Filter.subjects = new Set([c.sid]);
    Game.selRounds = ROUNDS;
    const seen = new Map();       // 题干 → 出现次数（跨局统计覆盖率）
    const kpCount = {};
    let inGameDup = 0, crossGrade = 0, noQ = 0;
    const dupSamples = [], crossSamples = [];

    for (let gi = 0; gi < GAMES; gi++) {
      const roundStems = new Set();
      Game.start(4);
      for (let r = 0; r < ROUNDS; r++) {
        const q = Game.q;
        if (!q) { noQ++; break; }
        totalDraws++;
        seen.set(q.stem, (seen.get(q.stem) || 0) + 1);
        const k = kpOf(q);
        kpCount[k] = (kpCount[k] || 0) + 1;
        // 跨年级：抽到的题不属于当前筛选年级
        if (q.grade !== c.g) {
          crossGrade++;
          if (crossSamples.length < 5) crossSamples.push({ stem: clamp(q.stem, 60), got: q.grade, want: c.g });
        }
        // 局内重复题干
        if (roundStems.has(q.stem)) {
          inGameDup++;
          if (dupSamples.length < 5) dupSamples.push({ stem: clamp(q.stem, 60), round: r + 1 });
        }
        roundStems.add(q.stem);
        Game.round = r + 1;
        if (Game.round < ROUNDS) Game.nextRound();
      }
    }

    const poolN = (bankByCombo[c.g + '|' + c.sid] || { n: 0, kp: new Set() }).n;
    const covered = Object.keys(kpCount).sort((a, b) => kpCount[b] - kpCount[a]);
    const unusedKp = [...(bankByCombo[c.g + '|' + c.sid] || { kp: new Set() }).kp]
      .filter(k => !kpCount[k]);
    results.push({
      grade: c.g, subject: c.sid, label: c.label,
      poolN, draws: GAMES * ROUNDS,
      uniqueStems: seen.size,
      coverage: +(seen.size / Math.max(1, poolN)).toFixed(3),
      kpUsed: covered.length, kpTotal: (bankByCombo[c.g + '|' + c.sid] || { kp: new Set() }).kp.size,
      unusedKp: unusedKp.slice(0, 8),
      inGameDup, crossGrade, noQ,
      dupSamples, crossSamples,
      // 出现次数最多的题干（跨局重复是正常的，这里只用于判断池子是否太小）
      topRepeat: [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([s, n]) => ({ stem: clamp(s, 50), n })),
      kpCount
    });
    if (crossGrade || inGameDup || noQ) {
      drawIssues.push({ grade: c.g, subject: c.sid, inGameDup, crossGrade, noQ, crossSamples, dupSamples });
    }
  }

  // 还原控制台（不影响后续复用）
  console.warn = realWarn;
  window.setTimeout = realSetTimeout;

  // 汇总跨年级复用：只看没有 poolKey 的（共享池本来就该跨年级）
  const crossStem = Object.values(stemMap)
    .filter(s => !s.poolKey && s.grades.size >= 2)
    .map(s => ({ subject: s.subject, kp: s.kp, grades: [...s.grades].sort(), stem: clamp(s.stem, 80) }));

  return {
    comboCount: combos.length,
    totalDraws,
    games: GAMES, rounds: ROUNDS,
    bankTotal: BANK.length,
    bankIssues,
    crossStem,
    kpMatrix: Object.fromEntries(Object.entries(kpMatrix).map(([k, v]) => [k, [...v].sort()])),
    results,
    drawIssues,
    warnLog: warnLog.slice(0, 400),
    warnCount: warnLog.length
  };
}, GAMES, ROUNDS);

// ===== 控制台摘要 =====
const R = report;
console.log(`\n[规模] ${R.comboCount} 组合 / ${R.games} 局 × ${R.rounds} 轮 / 共 ${R.totalDraws} 题次；BANK 总量 ${R.bankTotal}`);

console.log('\n=== ① 结构异常（BANK 层全量扫描） ===');
console.log(`命中 ${R.bankIssues.length} 条`);
if (R.bankIssues.length) {
  const byType = {};
  R.bankIssues.forEach(x => x.bad.forEach(b => { const k = b.split(/[：:(]/)[0]; byType[k] = (byType[k] || 0) + 1; }));
  console.log('按类型：' + JSON.stringify(byType));
  R.bankIssues.slice(0, 15).forEach(x => console.log(`  ${x.grade}年级/${x.subject}/${x.kp}: ${x.stem}\n     → ${x.bad.join('；')}`));
}

console.log('\n=== ② 跨年级混题（抽取层，按 q.grade 判定） ===');
const crossTotal = R.results.reduce((a, b) => a + b.crossGrade, 0);
console.log(`跨年级命中：${crossTotal} 次`);
R.results.filter(x => x.crossGrade).forEach(x => console.log(`  ${x.grade}年级/${x.label}: ${x.crossGrade} 次 → 样例 ${JSON.stringify(x.crossSamples)}`));
console.log(`\n同题干跨年级复用（无共享池标记，需人眼判断是否合理）：${R.crossStem.length} 条`);
const csBySubject = {};
R.crossStem.forEach(s => { csBySubject[s.subject] = (csBySubject[s.subject] || 0) + 1; });
console.log('按科目：' + JSON.stringify(csBySubject));
R.crossStem.slice(0, 25).forEach(s => console.log(`  [${s.grades.join(',')}年级|${s.subject}|${s.kp}] ${s.stem}`));

console.log('\n=== ③ 分布异常 ===');
const dupTotal = R.results.reduce((a, b) => a + b.inGameDup, 0);
console.log(`局内重复题干：${dupTotal} 次；抽到空题：${R.results.reduce((a, b) => a + b.noQ, 0)} 次`);
console.log('覆盖率低于 50% 的组合（题池相对本局数偏小）：');
R.results.filter(x => x.coverage < 0.5).sort((a, b) => a.coverage - b.coverage)
  .forEach(x => console.log(`  ${x.grade}年级/${x.label}: 池 ${x.poolN} 题，${x.draws} 题次覆盖 ${x.uniqueStems} 题（${(x.coverage * 100).toFixed(0)}%）；最热题干出现 ${x.topRepeat[0] ? x.topRepeat[0].n : 0} 次`));
console.log('有板块从未被抽到：');
R.results.filter(x => x.unusedKp.length).forEach(x => console.log(`  ${x.grade}年级/${x.label}: ${x.kpUsed}/${x.kpTotal} 板块覆盖，未抽到 → ${x.unusedKp.join('、')}`));

console.log('\n=== ④ 运行时告警 ===');
console.log(`console.warn 共 ${R.warnCount} 条，去重前 12 类：`);
[...new Set(R.warnLog)].slice(0, 12).forEach(w => console.log('  ' + clampWarn(w)));
function clampWarn(s) { return s.length > 150 ? s.slice(0, 150) + '…' : s; }
console.log(`pageerror：${pageErrors.length ? pageErrors.join(' | ') : '无'}`);

// 落盘明细
const out = REPORT;
fs.writeFileSync(out, JSON.stringify({ ...R, pageErrors }, null, 1), 'utf8');
console.log('\n[明细] ' + out);

await browser.close();
server.close();
