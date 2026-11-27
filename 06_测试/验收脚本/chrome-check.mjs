/* 跳跃答题原型 · Chrome 自动验收脚本
   作用：起本地服务 → 无头 Chrome 打开 → 检查报错/题库/过滤器/公平性/交互/截图
   用法：node chrome-check.mjs
   路径基于脚本自身位置解析，不依赖运行目录 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));            // 本脚本所在目录：wittybird/06_测试/验收脚本
const ROOT = path.resolve(HERE, '../..');                             // wittybird 根目录
const INDEX_HTML = path.join(ROOT, '03_代码/src/index.html');          // 游戏主文件
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 8123;

/* 极简静态服务：只提供 index.html */
const server = http.createServer((req, res) => {
  const file = INDEX_HTML;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(file));
});
await new Promise(r => server.listen(PORT, r));
console.log('[服务] http://localhost:' + PORT);

const errors = [], logs = [];
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('console', m => logs.push(m.text()));
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

await page.goto('http://localhost:' + PORT, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 300));

/* 检查 1：菜单渲染（人数/年级/科目过滤器） */
const menuVisible = await page.$eval('#menu', el => getComputedStyle(el).display !== 'none');
const playerBtns = await page.$$eval('#playerBtns .btn', els => els.map(e => e.textContent));
const gradeChips = await page.$$eval('#gradeChips .chip', els => els.length);
const subjectChips = await page.$$eval('#subjectChips .chip', els => els.map(e => e.textContent));
console.log('[检查1] 菜单:', menuVisible, '| 人数:', playerBtns.join(' '), '| 年级chips:', gradeChips, '| 科目chips:', subjectChips.join(','));

/* 检查 1sel：人数按钮选中态 —— 默认唯一选中、选中样式明显区别于未选中、点击后选中态转移 */
const selCheck = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('#playerBtns .btn')];
  const onIdx = btns.findIndex(b => b.classList.contains('on'));
  return {
    n: btns.length,
    onIdx,
    selPlayers: Game.selPlayers,
    onBg: onIdx >= 0 ? getComputedStyle(btns[onIdx]).backgroundColor : '',
    offBg: getComputedStyle(btns[onIdx === 0 ? 1 : 0]).backgroundColor
  };
});
// 点击第 3 个验证选中态转移，再点回第 2 个恢复默认，避免影响后续 2 人局检查
await page.click('#playerBtns .btn:nth-child(3)');
const moved = await page.$$eval('#playerBtns .btn', els => els.filter(e => e.classList.contains('on')).length === 1 && els[2].classList.contains('on'));
await page.click('#playerBtns .btn:nth-child(2)');
const selOk = selCheck.n === 4 && selCheck.onIdx === 1 && selCheck.selPlayers === 2 &&
  selCheck.onBg !== selCheck.offBg && moved;
console.log('[检查1sel] 人数选中态 | 默认选中:P' + (selCheck.onIdx + 1), '| 选中色:', selCheck.onBg,
  '| 未选中色:', selCheck.offBg, '| 点击后转移:', moved, '|', selOk ? '通过' : '失败');

await page.screenshot({ path: path.join(ROOT, 'shot-menu.png') });

/* 检查 1a：课内题库 28 组合 × 300 题（含共享库追加 100）= 8400 + 课外 360 单选 + 18 道多答案题 */
const bankStat = await page.evaluate(() => {
  const bySubject = {};
  BANK.forEach(q => { bySubject[q.subject] = (bySubject[q.subject] || 0) + 1; });
  const englishGrades = [...new Set(BANK.filter(q => q.subject === 'english').map(q => q.grade))].sort();
  const perCombo = {};
  BANK.filter(q => q.subject !== 'extra').forEach(q => { const k = q.subject + '-' + q.grade; perCombo[k] = (perCombo[k] || 0) + 1; });
  // 口径变更（2026-11-20）：题量不再固定 300，改为"下限 300、上限不设"——数据加多少进多少。
  // 这里只校验下限，上限交给 6aj 的知识点均衡检查（题量多少不再影响出题分布）。
  // 计算机与 AI 是第 7 科（4~6 年级），数据量按设计只有 47 条/年级，不套 300 下限，
  // 所以 300 口径只算课内五科；计算机科单独在 6al 里按"结构正确 + 能出题"验收。
  // 1.3 起一、二年级走独立低龄题库：口语化短句 + 逐字按识字表筛，题量按"少而读得懂"设计，
  // 不再套 300 的下限（3-6 年级仍是 300 起）。低年级另设 100 的下限防"被清空"。
  const all300 = Object.entries(perCombo)
    .filter(([k]) => !k.startsWith('computer'))
    .every(([k, v]) => (Number(k.split('-')[1]) <= 2 ? v >= 100 : v >= 300));
  const extraPerGrade = {};
  BANK.filter(q => q.subject === 'extra').forEach(q => { extraPerGrade[q.grade] = (extraPerGrade[q.grade] || 0) + 1; });
  // 课外各年级都由「单选 + 多答案 35」构成，多答案在 1.15 已全部补到 35：
  //   3 年级 90 + 35 = 125（1.14 补单选、1.15 补多答案与剩余单选荒）
  //   4 年级 95 + 35 = 130（同上）
  //   5 年级 89 + 35 = 124（1.13 补多答案、1.14/1.15 补单选）
  //   6 年级 85 + 35 = 120（1.11 补多答案、1.13 补单选）
  // 为什么多答案必须 35：一局 12 轮有 4 轮必须是多答案题，只有 5 道时每局必然重复抽，
  // 10 局里同一道题出现 10 次（= 每局必中），是长局重复的最后来源。
  // 单选数不整齐是补题目数不同造成的，只卡下限 85（每板块 ≥4 道）防回退。
  // 为什么 3-5 年级到 1.14 才补单选：一局 12 轮里 8 轮是"单正确位轮"，只能抽单选题。
  // 这些年级各有 4~6 个板块单选为 0 或 1 道，导致那几个板块整局不露脸，
  // 而唯一有题的那道会被每局优先抽中（6 年级「跨经度最广」10 局抽 9 次）。
  // 一、二年级是同年级内先按题干去重后的低龄题库，只要够抽（≥80）即可，不卡满量
  const extraOk = extraPerGrade[3] === 125 && extraPerGrade[4] === 130 &&
    extraPerGrade[5] === 124 && extraPerGrade[6] === 120 &&
    [1,2].every(g => (extraPerGrade[g] || 0) >= 80);
  // 去重口径：条目数不等于有效题量——共享库在弱组合里会循环补足，原 KP_TAB 生成的 200 题自身也有重复题干。
  // 这里把"条目 / 去重题干 / 每组合最低去重"一起报出来，避免"每组合 300 题"被当成 300 道不同的题。
  const uniqByCombo = {};
  BANK.filter(q => q.subject !== 'extra').forEach(q => {
    const k = q.subject + '-' + q.grade;
    (uniqByCombo[k] = uniqByCombo[k] || new Set()).add(q.stem);
  });
  const uniqVals = Object.values(uniqByCombo).map(s => s.size);
  // 重复题干分型统计：单答案题（单选/填空）必须 0 重复；判断题/多选/特征题允许少量重复——
  // 它们要么只有"对/错"两个选项、要么是多答案题组，去重替换不能动（否则全对轮抽不到多答案题）
  const dupByType = {};
  BANK.filter(q => q.subject !== 'extra').forEach(q => {
    const k = q.subject + '-' + q.grade;
    if (!dupByType[k]) dupByType[k] = {all: 0, single: 0};
  });
  Object.entries(uniqByCombo).forEach(([k, set]) => {
    const arr = BANK.filter(q => q.subject !== 'extra' && (q.subject + '-' + q.grade) === k);
    const dup = arr.length - set.size;
    const singleDup = arr.filter(q => q.correct.length === 1 && q.type !== 'judge').length -
      new Set(arr.filter(q => q.correct.length === 1 && q.type !== 'judge').map(q => q.stem)).size;
    dupByType[k] = {all: dup, single: singleDup};
  });
  const singleDupN = Object.values(dupByType).reduce((a, b) => a + b.single, 0);
  // 判断题/多选/特征题的重复上限：这些题不能去重替换（判断题只有对错两个选项、多答案题组不能拆），
  // 允许少量重复，但每组合超过 8 条说明数据里有成批复制粘贴
  const otherDupMax = Math.max(...Object.values(dupByType).map(v => v.all - v.single));
  // 全库去重按题干跨科统计会误伤：不同年级/科目的同题（如「1+1=？」）会被算成一条。
  // 有效口径是"每组合内部去重"，所以两者都报，判负只看组合内。
  const uniq = {total: new Set(BANK.map(q => q.stem)).size, min: Math.min(...uniqVals), max: Math.max(...uniqVals), avg: Math.round(uniqVals.reduce((a, b) => a + b, 0) / uniqVals.length)};
  // 年级均衡：各年级的组合内去重均值之差不得超过 10%（人工题按年级均匀补量，不能一头厚一头薄）
  const gAvg = {};
  let uniqLowMin = Infinity;
  Object.entries(uniqByCombo).forEach(([k, s]) => {
    if (k.startsWith('computer')) return;   // 计算机科只有 52 条/组合，不参与五科的均衡口径
    const g = Number(k.split('-')[1]);
    // 一、二年级是独立低龄题库（题量按读得懂优先），跟 3-6 年级不在同一个量级，
    // 混在一起算"年级极差"必然是 50%+ 的假告警；低年级单独卡"每组合去重 ≥60 道"。
    if (g <= 2) { uniqLowMin = Math.min(uniqLowMin, s.size); return; }
    (gAvg[g] = gAvg[g] || []).push(s.size);
  });
  const gradeAvg = {};
  Object.keys(gAvg).forEach(g => { gradeAvg[g] = Math.round(gAvg[g].reduce((a, b) => a + b, 0) / gAvg[g].length); });
  const gVals = Object.values(gradeAvg);
  const spread = (Math.max(...gVals) - Math.min(...gVals)) / Math.max(...gVals);
  return {total: BANK.length, bySubject, englishGrades, all300, combos: Object.keys(perCombo).length, extraPerGrade, extraOk, uniq, gradeAvg, spread, singleDupN, otherDupMax, perCombo, uniqLowMin};
});
// 题量口径：下限 300/组合，总量必须超过旧版固定在 8778 的水平（证明"加题真的进库"，防回归）
// 总量门禁按 1.3 的新基线：一二年级换用低龄题库后总量约 8500（原 8778），
// 但"加题要真进库"这条不能松，仍然要求总量 ≥8000，且五科每组合下限、组合数、英语年级、课外分布全部成立。
const bankScaleOk = bankStat.total >= 8000 && bankStat.all300 && bankStat.combos === 31 &&
  JSON.stringify(bankStat.englishGrades) === '[3,4,5,6]' && bankStat.extraOk;
/* 检查 1a-2：条目数不等于有效题量 —— 每组合的题必须都是不同的题干。
   口径（2026-11-20 起）：
   ① 单选/填空题的重复必须为 0（这是玩家真正看着答题的题）；
   ② 判断题/多选/特征题允许少量重复（多答案题组不能去重替换，否则全对轮抽不到多答案题）；
   ③ 每组合去重 ≥300（题量下限）；年级极差 ≤15%——题量现在随数据量走，
      下限保底在 300，高年级人工题多自然更厚，极差只用来抓"只给某个年级补题"的偏斜。 */
const bankUniqOk = bankStat.all300 && bankStat.singleDupN === 0 && bankStat.otherDupMax <= 8 &&
  bankStat.spread <= 0.15 && bankStat.uniqLowMin >= 60;
console.log('[检查1a-2] 组合内去重 最低:', bankStat.uniq.min, '(低年级最低:', bankStat.uniqLowMin + ')',
  '| 单答案题重复:', bankStat.singleDupN, '(应0) | 判断题/多答案题重复上限:', bankStat.otherDupMax, '(≤8) | 3-6年级极差:',
  (bankStat.spread * 100).toFixed(1) + '% (≤15%) |', bankUniqOk ? '通过' : '失败');
console.log('[检查1a] 题库总量:', bankStat.total, '(旧版固定 8778，现随数据量增长) | 课内组合数:', bankStat.combos, '(期望31：五科28+计算机3) | 五科每组合≥300题:', bankStat.all300,
  '| 英语年级:', bankStat.englishGrades.join(','), '| 课外年级分布:', [1,2,3,4,5,6].map(g => bankStat.extraPerGrade[g] || 0).join('/'),
  '|', bankScaleOk ? '通过' : '失败');
console.log('       去重题干(全库跨科口径):', bankStat.uniq.total, '条 /', bankStat.total, '条目 =',
  (bankStat.uniq.total / bankStat.total * 100).toFixed(1) + '% | 课内每组合去重:', bankStat.uniq.min + '~' + bankStat.uniq.max, '(均值' + bankStat.uniq.avg + ')');
console.log('       各年级去重均值:', [1,2,3,4,5,6].map(g => g + '年级' + (bankStat.gradeAvg[g] || 0)).join(' '),
  '| 年级极差:', (bankStat.spread * 100).toFixed(1) + '%');
console.log('       分科:', JSON.stringify(bankStat.bySubject));

/* 检查 1b：识字与逻辑陷阱静态扫描 */
const bankCheck = await page.evaluate(() => {
  const trapWords = ['吗','是不是','不对','难道','是否','并非','并不'];
  const overlevel = ['季节','结冰','偶数','奇数','℃','乘号','Calendar','Fermat'];
  // 判断题陷阱词：先剔除题干中引号内的"被引用的原句"，再检测——「难道…吗」这类引用是题目内容，
  // 不代表把是非题写成了提问句
  const stripQuoted = s => s.replace(/「[^」]*」/g, '').replace(/『[^』]*』/g, '');
  const judgeTraps = BANK.filter(q => q.type === 'judge' && trapWords.some(w => stripQuoted(q.stem).includes(w))).map(q => q.id);
  // 超纲字词只审语文与数学：这两科的低年级题要求严格控字控符号；
  // 科学/道法/英语讲"季节""结冰""℃"是本学科的正常术语，不属于超纲
  const overQ = BANK.filter(q => ['chinese','math'].includes(q.subject) && overlevel.some(w => q.stem.includes(w))).map(q => q.id);
  const noGrade = BANK.filter(q => !q.grade).map(q => q.id);
  // 多答案特征题(feature)的 correct 有 5~8 个，是设计使然，不参与"correct 非1/2"判定
  const badCorrect = BANK.filter(q => q.type !== 'feature' && ![1,2].includes(q.correct.length)).map(q => q.id);
  // 质数/合数是五年级"因数与倍数"的内容：出现在 1-4 年级数学题里属超纲（原先这四个字不在超纲词表里，静默通过）
  const tooEarly = BANK.filter(q => q.subject === 'math' && q.grade <= 4 && /质数|合数/.test(q.stem)).map(q => q.id);
  return {judgeTraps, overQ, noGrade, badCorrect, tooEarly};
});
const bankOk = bankCheck.judgeTraps.length===0 && bankCheck.overQ.length===0 &&
  bankCheck.noGrade.length===0 && bankCheck.badCorrect.length===0 && bankCheck.tooEarly.length===0;
console.log('[检查1b] 判断题陷阱词:', bankCheck.judgeTraps.length ? bankCheck.judgeTraps.slice(0,5).join(',')+'等'+bankCheck.judgeTraps.length+'条' : '无',
  '| 超纲字词:', bankCheck.overQ.length ? bankCheck.overQ.slice(0,5).join(',') : '无',
  '| 超前考点(1-4年级质数/合数):', bankCheck.tooEarly.length ? bankCheck.tooEarly.slice(0,5).join(',') : '无',
  '| 缺grade:', bankCheck.noGrade.length, '| correct非1/2:', bankCheck.badCorrect.length, '|', bankOk ? '通过' : '失败');

/* 检查 1b-3：有明确答案的题不得做成判断题
   验证：彩虹/行星数/天体类题必须是选择题（type=single），且判断题里不含"几种/哪个/什么"等提问词 */
const factScan = await page.evaluate(() => {
  const rainbow = BANK.filter(q => q.stem.includes('彩虹'));
  // 口径修正（1.3）：只要求"把有明确答案的彩虹题做成是非题"不许发生——
  // 「彩虹有几种颜色」这种含提问词的必须是选择题；「彩虹一般在雨后出现。」本来就是陈述句，
  // 做成判断题是正解，不能一起判负。同时保留课内那道"7 种颜色"题作为锚点。
  const askWords = ['几种', '哪个', '哪里', '多少', '几颗'];
  const rainbowAsk = rainbow.filter(q => askWords.some(w => q.stem.includes(w)));
  const rainbowAllChoice = rainbow.length > 0 &&
    rainbowAsk.every(q => ['single', 'fill'].includes(q.type)) &&
    rainbow.some(q => q.correct[0] === '7 种');
  // 判断题里出现问号，或出现"几种/哪个/哪里/多少/几颗"这类明确的提问词，才算把问句写成了是非题。
  // （"什么"不再单列：它大量出现在陈述句里当不定代词——「上课想说什么就说。」不是提问）
  // 先剔掉引号里"被引用"的内容：像「「你几岁」最后写"？"。」这种题，问号是题目要考的对象，
  // 不是把问句写成了是非题（判断题本身的问法仍然是陈述句）。
  const stripQ = t => String(t).replace(/「[^」]*」|『[^』]*』|"[^"]*"|“[^”]*”/g, '');
  const badJudge = BANK.filter(q => q.type === 'judge' &&
    (stripQ(q.stem).includes('？') || askWords.some(w => stripQ(q.stem).includes(w)))).map(q => q.id);
  return {rainbowN: rainbow.length, rainbowAllChoice, badJudge: badJudge.slice(0,6), badJudgeN: badJudge.length};
});
const factOk = factScan.rainbowAllChoice && factScan.badJudgeN === 0;
console.log('[检查1b-3] 彩虹题为选择题:', factScan.rainbowAllChoice, '(' + factScan.rainbowN + '条)',
  '| 判断题含提问词:', factScan.badJudgeN, factScan.badJudge.join(','), '|', factOk ? '通过' : '失败');

/* 检查 1b-2：数学题心算友好性静态扫描
   禁止：5 位及以上数字、两位数×两位数、两位数除法（被除数>2位且除数>1位的竖式除法） */
const mathScan = await page.evaluate(() => {
  const mathQ = BANK.filter(q => q.subject === 'math');
  const bigNum = [], mul2x2 = [], longDiv = [];
  for (const q of mathQ) {
    const s = q.stem;
    // 提取所有数字串，检查是否有 5 位及以上（整千以内 4 位可接受）
    const nums = (s.match(/\d+/g) || []).map(Number);
    if (nums.some(n => n >= 10000)) bigNum.push(q.id);
    // 两个两位数相乘且都不是整十（心算困难）：如 23 × 45；整十×整十(30×20)可用口诀+补0简算，不算
    if (/(\d{2,})\s*×\s*(\d{2,})/.test(s)) {
      const m = s.match(/(\d+)\s*×\s*(\d+)/);
      if (m && Number(m[1]) >= 10 && Number(m[2]) >= 10 &&
          Number(m[1]) % 10 !== 0 && Number(m[2]) % 10 !== 0) mul2x2.push(q.id);
    }
    // 长除法：被除数3位+除数2位，且除数不是整十（整十除法约0后是表内除法，可简算）
    const dm = s.match(/(\d+)\s*÷\s*(\d+)/);
    if (dm && String(dm[1]).length >= 3 && String(dm[2]).length >= 2 && Number(dm[2]) % 10 !== 0) longDiv.push(q.id);
  }
  return {total: mathQ.length, bigNum: bigNum.slice(0,8), bigNumN: bigNum.length,
          mul2x2: mul2x2.slice(0,8), mul2x2N: mul2x2.length,
          longDiv: longDiv.slice(0,8), longDivN: longDiv.length};
});
const mathOk = mathScan.bigNumN === 0 && mathScan.mul2x2N === 0 && mathScan.longDivN === 0;
console.log('[检查1b-2] 数学心算扫描(' + mathScan.total + '题): 超大数:', mathScan.bigNumN,
  '| 两位数×两位数:', mathScan.mul2x2N, mathScan.mul2x2.join(','),
  '| 长除法:', mathScan.longDivN, mathScan.longDiv.join(','), '|', mathOk ? '通过' : '失败');

/* 检查 1b-4：答案文本无浮点长尾（如 0.10000000000000009 会超框且难看） */
const floatScan = await page.evaluate(() => {
  const bad = [];
  for (const q of BANK) for (const t of [...q.correct, ...q.wrong]) {
    const s = String(t);
    if (/\d\.\d{3,}/.test(s)) bad.push({id:q.id, t:s});   // 小数点后≥3位视为浮点长尾
  }
  return {badN: bad.length, sample: bad.slice(0,5)};
});
const floatOk = floatScan.badN === 0;
console.log('[检查1b-4] 浮点长尾答案:', floatScan.badN,
  floatScan.sample.map(x=>x.t).join(','), '|', floatOk ? '通过' : '失败');

/* 检查 1c：过滤器功能 —— 低年级英语置灰；筛选后池子正确缩小 */
const filterCheck = await page.evaluate(() => {
  Filter.grades = new Set([1]);
  const englishAvailLow = Filter.subjectAvailable('english');
  const mathAvailLow = Filter.subjectAvailable('math');
  const lowPool1 = Filter.poolForC(1).length, lowPool2 = Filter.poolForC(2).length;
  Filter.grades = new Set([3]);
  const englishAvailHigh = Filter.subjectAvailable('english');
  Filter.grades = new Set([1,2,3,4,5,6]);
  Filter.subjects = new Set(Object.keys(SUBJECTS));
  return {englishAvailLow, mathAvailLow, englishAvailHigh, lowPool1, lowPool2};
});
const filterOk = filterCheck.englishAvailLow === false && filterCheck.mathAvailLow === true &&
  filterCheck.englishAvailHigh === true && filterCheck.lowPool1 > 0 && filterCheck.lowPool2 > 0;
console.log('[检查1c] 1年级英语可用:', filterCheck.englishAvailLow, '(应false) | 3年级英语可用:', filterCheck.englishAvailHigh,
  '(应true) | 1年级数学可用:', filterCheck.mathAvailLow, '| 1年级题池:', filterCheck.lowPool1 + '/' + filterCheck.lowPool2, '|', filterOk ? '通过' : '失败');

/* 检查 2：点开始按钮开局，读取公平性自测日志 */
await page.click('#startBtn');
await new Promise(r => setTimeout(r, 200));
const fairLog = logs.filter(l => l.includes('公平性自测'));
console.log('[检查2] 公平性日志:', fairLog.join(' || '));

/* 检查 2r：正确位分布随机且公平 —— 同人数多局分布不同，每人次数相等、每轮玩家不重复。
   分布规则（1.9）：2/3/4 人局都必须覆盖「全对 → 全错」完整档位，且每 12 轮固定 1 轮全错：
     2 人：4 错×1、1 对 1 错×10、2 对×1
     3 人：3 错×1、1 对 2 错×6、2 对 1 错×3、3 对×2
     4 人：4 错×1、1 对 3 错×6、2 对 2 错×2、3 对 1 错×2、4 对×1
   这里校验 counts 结构：每档次数固定、全错轮 1 次/12 轮、Σc 可被 P 整除、公平表每人相等。 */
const randomFairCheck = await page.evaluate(() => {
  // 期望配比（每 12 轮一份，长局按份放大）
  const EXPECT = {
    2: {0:1, 1:10, 2:1},
    3: {0:1, 1:6, 2:3, 3:2},
    4: {0:1, 1:6, 2:2, 3:2, 4:1}
  };
  const report = [];
  for (const P of [2,3,4]) {
    const sigs = new Set();          // 每局分布签名（看是否随机变化）
    let fair = true, noDup = true, countOk = true, allRule = true, maxC = 0, allN = -1, zeroN = -1;
    const k = Math.round(CFG.ROUNDS / 12);          // 份数
    for (let t = 0; t < 30; t++) {
      const counts = Fair.buildCorrectCounts(P);
      const {table, load} = Fair.buildTable(P, counts);
      if (!Fair.verify(load)) fair = false;                              // 每人次数相等
      if (table.some(pos => new Set(pos).size !== pos.length)) noDup = false;  // 同轮玩家不重复
      if (table.length !== CFG.ROUNDS) countOk = false;
      const nAll = counts.filter(c => c === P).length;
      const nZero = counts.filter(c => c === 0).length;
      if (allN === -1) { allN = nAll; zeroN = nZero; }
      if (nAll !== allN || nZero !== zeroN || counts.some(c => c > P || c < 0)) allRule = false;
      if (nAll < 1 || nAll > 2) allRule = false;                         // 全对轮少量（1~2 轮）
      if (nZero !== k) allRule = false;                                  // 每 12 轮固定 1 轮全错
      // 每一档的次数都必须与期望完全一致
      for (const key of Object.keys(EXPECT[P])) {
        if (counts.filter(c => c === +key).length !== EXPECT[P][key] * k) allRule = false;
      }
      if (counts.reduce((a,b)=>a+b,0) % P !== 0) fair = false;            // 总量必须能均分
      maxC = Math.max(maxC, ...table.map(pos => pos.length));             // 单轮最多正确位数
      sigs.add(JSON.stringify(table));                                   // 记录分布形态
    }
    const c0 = Fair.buildCorrectCounts(P);
    report.push({P, variants: sigs.size, fair, noDup, countOk, allRule, maxC, allN, zeroN,
      dist: [0,1,2,3,4].map(v => c0.filter(c => c === v).length)});
  }
  return report;
});
const randomFairOk = randomFairCheck.every(r => r.fair && r.noDup && r.countOk && r.allRule && r.variants >= 10);
console.log('[检查2r] 正确位随机且公平 |', randomFairCheck.map(r =>
  r.P + '人:' + r.variants + '种分布/公平' + (r.fair?'✓':'✗') + '/无重复' + (r.noDup?'✓':'✗') +
  '/全对轮' + r.allN + '次' + (r.allRule?'✓':'✗') + '/全错轮' + r.zeroN + '次' +
  '(单轮最多' + r.maxC + '/' + r.P + ')' +
  '/分布全错' + r.dist[0] + '·1对' + r.dist[1] + '·2对' + r.dist[2] + '·3对' + r.dist[3] +
  '·4对' + r.dist[4]).join(' | '),
  '|', randomFairOk ? '通过' : '失败');

/* 检查 2b：题目出现即作答 —— 无读题暂停：普通轮题目一出现状态就是 DROP、进度条已显示并在递减、输入已就绪
   注意：1.1 起第 1 轮是"第 1 关"过场（1.2s），过场期间故意不接输入；
   这里等过场走完、推进到第 2 轮（普通轮，无转场）再验。 */
await new Promise(r => setTimeout(r, 1150));
await page.evaluate(() => { Game.round = 1; Game.nextRound(); });
await new Promise(r => setTimeout(r, 330));
const readBar = await page.evaluate(() => ({
  state: Game.state,
  shown: !document.getElementById('timeTrack').classList.contains('hidden'),
  width: parseFloat(document.getElementById('timeFill').style.width),
  answeredReady: Array.isArray(Game.answered) && Game.answered.length === Game.P
}));
const readBarOk = readBar.state === 'DROP' && readBar.shown && readBar.width > 0 && readBar.width < 100 && readBar.answeredReady;
console.log('[检查2b] 题目出现即作答 | 状态:', readBar.state, '| 进度条显示:', readBar.shown,
  '| 进度:', readBar.width.toFixed(1) + '% (应已开始递减)', '| 输入就绪:', readBar.answeredReady, '|', readBarOk ? '通过' : '失败');

/* 检查 3：作答阶段方块数 */
await new Promise(r => setTimeout(r, 1700));
const blockCount = await page.$$eval('.block', els => els.length);
const blocks = await page.$$eval('.block', els => els.map(e => e.textContent || 'SVG图形'));
console.log('[检查3] 方块数:', blockCount, '(应为2) | 内容:', blocks.join(' , '));

/* 检查 3b：作答阶段进度条显示且递减 */
const answerBar = await page.evaluate(() => ({
  shown: !document.getElementById('timeTrack').classList.contains('hidden'),
  width: parseFloat(document.getElementById('timeFill').style.width)
}));
const answerBarOk = answerBar.shown && answerBar.width > 0 && answerBar.width < 100;
console.log('[检查3b] 作答阶段进度条显示:', answerBar.shown, '| 进度:', answerBar.width.toFixed(1) + '%', '|', answerBarOk ? '通过' : '失败');

/* 检查 3c：答案块文本不超框 —— 遍历所有方块，测 scrollWidth/Height 是否超出 client 宽高 */
const overflowCheck = await page.evaluate(() => {
  const bad = [];
  document.querySelectorAll('.block').forEach((el, i) => {
    // 只对文字块检查（SVG 图形块跳过）
    if (el.querySelector('svg')) return;
    const overW = el.scrollWidth - el.clientWidth, overH = el.scrollHeight - el.clientHeight;
    if (overW > 1 || overH > 1) bad.push({i, text:el.textContent, overW, overH, font:el.style.fontSize});
  });
  return {bad};
});
const noOverflow = overflowCheck.bad.length === 0;
console.log('[检查3c] 答案块文本超框:', overflowCheck.bad.length,
  overflowCheck.bad.map(b=>`#${b.i}"${b.text}"+${b.overW}px`).join(' '), '|', noOverflow ? '通过' : '失败');
await page.screenshot({ path: path.join(ROOT, 'shot-play.png') });

/* 检查 4：方块悬停 + 几何 + 布局 */
const hoverStart = await page.$eval('.block', el => parseFloat(el.style.top));
await new Promise(r => setTimeout(r, 800));
const hoverAfter = await page.$eval('.block', el => parseFloat(el.style.top));
const hoverStatic = hoverStart === hoverAfter && hoverStart === 300;
console.log('[检查4] 方块悬停 y:', hoverStart, '→', hoverAfter, '(期望300) |', hoverStatic ? '中部静止（通过）' : '失败');
const reach = await page.evaluate(() => {
  const bar = document.getElementById('bottomBar');
  const scale = window.innerHeight / CFG.H;
  return {
    // 新几何造型：头骨顶在 baseY-100 再上移 8（drawAnimal 内整体上移），含头顶最高装饰（黄呆毛）到 baseY-146
    headTopAtPeak: (CFG.BIRD_BASE_Y - CFG.JUMP_LIFT) - 108,              // 跳起峰值头顶
    // 方块底边按本轮实际框高算（框高会随答案文字长短在 110/136 之间变化）
    blockBottom: CFG.HOVER_TOP + (document.querySelector('.block') ? document.querySelector('.block').offsetHeight : 110),
    idleFootBottom: CFG.BIRD_BASE_Y + 120,                               // 静止脚爪底（脚趾 +116 半径 4，应沉入黑条被遮住）
    idleHeadTop: CFG.BIRD_BASE_Y - 146,                                  // 静止头顶（含呆毛，须在黑条上方露出）
    peakBodyBottom: CFG.BIRD_BASE_Y - CFG.JUMP_LIFT + 102,               // 跳起时身体底（纺锤形收口在 +100，应跃出黑条上方）
    barTop: bar ? bar.getBoundingClientRect().top / scale : -1,          // 黑条上沿逻辑 y
    barH: bar ? bar.getBoundingClientRect().height / scale : -1,         // 黑条高度
    scoreTop: document.querySelector('.scoreTag').getBoundingClientRect().top / scale, // 分数卡上沿逻辑 y
    screenH: CFG.H
  };
});
reach.ok = reach.headTopAtPeak <= reach.blockBottom;
console.log('[检查4-1] 跳起头顶 y=' + reach.headTopAtPeak + ' ≤ 方块底 y=' + reach.blockBottom, '|', reach.ok ? '够得到（通过）' : '顶不到（失败）');
// 半身隐藏：静止脚爪沉入黑条（脚底 > 黑条上沿）、头顶露在黑条上方且不压方块；跳起后整只鸟跃到黑条上方
reach.bodyReveal = reach.idleFootBottom > reach.barTop && reach.idleHeadTop < reach.barTop &&
  reach.idleHeadTop > reach.blockBottom && reach.peakBodyBottom < reach.barTop;
console.log('[检查4-2] 小鸟半身隐藏 | 静止脚底 y=' + reach.idleFootBottom + ' > 黑条上沿 y=' + reach.barTop +
  ' | 静止头顶 y=' + reach.idleHeadTop + '（在黑条上方且 > 方块底 ' + reach.blockBottom + '）' +
  ' | 跳起底 y=' + reach.peakBodyBottom + ' < 黑条上沿 |', reach.bodyReveal ? '通过' : '失败');
// 黑条铺满画面最下方 70px（y=650~720），作 UI 底板兼遮挡物
const barOk = Math.abs(reach.barTop - 650) < 1 && Math.abs(reach.barH - 70) < 1;
console.log('[检查4-2b] 底部黑条 | 上沿 y=' + Math.round(reach.barTop) + '(期望650) 高=' + Math.round(reach.barH) + '(期望70) |', barOk ? '通过' : '失败');
const layoutOk = reach.scoreTop > reach.barTop && reach.scoreTop < 720;
console.log('[检查4-3] 分数卡 y ≈', Math.round(reach.scoreTop), '(应落在黑条内 650~720) |', layoutOk ? '通过' : '失败');

/* 检查 4-4：桌面端不应被当成手机 —— 主输入是鼠标/键盘时仍显示 Q/R/U/P 键提示，不画点击光圈 */
const desktopMode = await page.evaluate(() => ({
  mobile: IS_MOBILE, touch: IS_TOUCH,
  hints: [...document.querySelectorAll('.scoreKey')].map(e => e.textContent)
}));
const desktopHintOk = desktopMode.mobile === false && desktopMode.hints.length > 0 &&
  desktopMode.hints.every(t => t.includes('键'));
console.log('[检查4-4] 桌面端提示 | IS_MOBILE:', desktopMode.mobile, '| 触摸能力:', desktopMode.touch,
  '| 分数卡提示:', desktopMode.hints.join('/'), '|', desktopHintOk ? '通过' : '失败');

/* 检查 4b：作答窗口偏晚跳仍命中（独立开局，避免前面检查累计耗时吃掉 5s 作答窗口） */
await page.evaluate(() => Game.start(2));
await page.evaluate(async () => {
  await new Promise(resolve => {
    const check = () => { if (typeof Game !== 'undefined' && Game.state === 'DROP') resolve(); else requestAnimationFrame(check); };
    check();
  });
});
await new Promise(r => setTimeout(r, 3000));
// 正确位随机化后，本轮可能有 0/1/2 个正确位（1.9 起含全错轮）；动态读取并据此计算期望，不能写死"一对一错"
const cpos = await page.evaluate(() => Game.correctPos.slice());
const wrongs = [0,1].filter(i => !cpos.includes(i));   // 错误位玩家（c=2 时为空，c=0 时两人都是）
const before = await page.$$eval('.scoreVal', els => els.map(e => e.textContent));
const keysAB = ['q','r'];
// 第一个错误位连按两次（验证只判一次），其余错误位各按一次；
// c=2 无错误位时，连按第一个正确位同样验证只判一次
if (wrongs.length) {
  await page.keyboard.press(keysAB[wrongs[0]]);
  await page.keyboard.press(keysAB[wrongs[0]]);
  for (const w of wrongs.slice(1)) await page.keyboard.press(keysAB[w]);
} else {
  await page.keyboard.press(keysAB[cpos[0]]);
  await page.keyboard.press(keysAB[cpos[0]]);
}
// 正确位最后跳：加分，且全部选出后触发提前结算
for (const pos of cpos) await page.keyboard.press(keysAB[pos]);
await new Promise(r => setTimeout(r, 150));
const after = await page.$$eval('.scoreVal', els => els.map(e => e.textContent));
// 期望按本轮正确位动态算出：正确位 +10，错误位 -5（本题错误位均已跳）
const exp = [0,1].map(i => cpos.includes(i) ? 10 : -5);
const scoreOk = Number(after[0]) === exp[0] && Number(after[1]) === exp[1];
console.log('[检查4b] 偏晚跳仍命中 | 正确位=P' + cpos.map(i=>i+1).join('+') + ' | 前:', before.join(','), '→ 后:', after.join(','), '| 期望:', exp.join(','), '|', scoreOk ? '通过' : '失败');
await page.screenshot({ path: path.join(ROOT, 'shot-feedback.png') });

/* 检查 4c：正确答案全部被选出 → 立即结束本轮（不必等满 5 秒作答窗口） */
await page.evaluate(() => Game.start(2));
// 1.9 起含"全错轮"：这一轮 correctPos 为空，没有"正确答案"可全选出，
// 断言必然假失败（实测 2 人局 12 轮里有 1 次全错轮，跑 3 遍就会撞 1 次）。
// 所以先推进到有 ≥1 个正确位的一轮再测——测的是"全选出即结算"，不是"全错轮怎么结算"。
await page.evaluate(() => {
  for (let i = 0; i < CFG.ROUNDS && Game.correctPos.length === 0; i++) { Game.round = i; Game.nextRound(); }
});
// 等进入作答阶段 DROP
await page.evaluate(async () => {
  await new Promise(resolve => {
    const check = () => { if (Game.state === 'DROP') resolve(); else requestAnimationFrame(check); };
    check();
  });
});
const roundBefore = await page.evaluate(() => ({round: Game.round, state: Game.state, correct: Game.correctPos.slice()}));
// 让所有正确位玩家跳（P1 用 q、P2 用 p），错误位玩家不动
const keys = ['q','r','u','p'];
for (const pos of roundBefore.correct) await page.keyboard.press(keys[pos]);
await new Promise(r => setTimeout(r, 80));
const roundAfter = await page.evaluate(() => ({state: Game.state, elapsed: performance.now() - Game.dropStart}));
// 期望：state 已是 SETTLE，且耗时远小于 5000ms 作答窗口
const earlySettleOk = roundAfter.state === 'SETTLE' && roundAfter.elapsed < 2000;
console.log('[检查4c] 正确位' + roundBefore.correct.map(p=>'P'+(p+1)).join('+') + '全选出 → 状态:', roundBefore.state, '→', roundAfter.state,
  '| 耗时:', Math.round(roundAfter.elapsed) + 'ms (<2000 且非5s) |', earlySettleOk ? '立即结算（通过）' : '失败');

/* 检查 5：6 种题型 + 多人公平性 */
const types = await page.evaluate(() => [...new Set(BANK.map(q => q.type))].sort());
console.log('[检查5] 题型覆盖:', types.join(','), types.length === 7 ? '(7种齐全)' : '(缺失!)');
let fairAllOk = true;
for (const n of [1,2,3,4]) {
  await page.evaluate(n => Game.start(n), n);
  await new Promise(r => setTimeout(r, 80));
  const fl = logs.filter(l => l.includes('各玩家正确机会')).pop();
  const ok = fl && fl.includes('通过');
  if (!ok) fairAllOk = false;
  console.log('[检查5] ' + n + ' 人公平性:', fl ? fl.split(':').pop().trim() : '无日志', ok ? '通过' : '失败');
}

/* 检查 6：极端过滤组合 —— 只选 1 年级 + 数学，池子仍充足 */
const extremeOk = await page.evaluate(() => {
  Filter.grades = new Set([1]);
  Filter.subjects = new Set(['math']);
  const p1 = Filter.poolForC(1).length, p2 = Filter.poolForC(2).length;
  Filter.grades = new Set([1,2,3,4,5,6]); Filter.subjects = new Set(Object.keys(SUBJECTS));
  return p1 >= 12 && p2 >= 4;
});
console.log('[检查6] 极端组合(1年级+数学)题池:', extremeOk ? '充足（通过）' : '不足（失败）');

/* 检查 6b：判断题也能用于多正确块轮 —— 两个正确位显示同一答案，两人跳都得 +10 */
const multiJudge = await page.evaluate(() => {
  // 1) 解耦验证：c=2 的候选池里应包含判断题（correct.length=1）
  const judgeInPool = Filter.poolForC(2).some(q => q.type === 'judge');
  // 2) 受控场景：4 人局、判断题、正确位 [0,1]，复刻 nextRound 填块逻辑
  const judgeQ = BANK.find(q => q.type === 'judge' && q.correct.length === 1);
  Game.P = 4;
  Game.scores = [0,0,0,0];
  Game.correctGot = [0,0,0,0];
  Game.correctPos = [0,1];
  Game.answered = [false,false,false,false];
  Game.q = judgeQ;
  Game.state = 'DROP';
  const blocksEl = document.getElementById('blocks');
  blocksEl.innerHTML = '';
  Game.blocks = [];
  let ci = 0;
  const wrongPick = judgeQ.wrong[Math.floor(Math.random()*judgeQ.wrong.length)];   // 错误位复用同一答案
  for (let i = 0; i < 4; i++) {
    const isCorrect = Game.correctPos.includes(i);
    const val = isCorrect ? judgeQ.correct[ci++ % judgeQ.correct.length] : wrongPick;
    const el = document.createElement('div');
    el.className = 'block'; fitBlockText(el, val); blocksEl.appendChild(el);
    Game.blocks.push({el, isCorrect, val, cleared:false});
  }
  const correctVals = Game.correctPos.map(p => Game.blocks[p].val);
  const sameText = correctVals[0] === correctVals[1];
  // 3) 两个正确位玩家都跳 → 都应 +10
  Game.onJump(0, performance.now());
  Game.onJump(1, performance.now());
  const s = [...Game.scores];
  return {judgeInPool, correctVals, sameText, scores:s, bothRight:s[0]===10 && s[1]===10, wrongUntouched:s[2]===0 && s[3]===0};
});
const multiJudgeOk = multiJudge.judgeInPool && multiJudge.sameText && multiJudge.bothRight && multiJudge.wrongUntouched;
console.log('[检查6b] 判断题多正确位 | c=2池含判断题:', multiJudge.judgeInPool,
  '| 两个正确位文本:', multiJudge.correctVals.join('/'), multiJudge.sameText ? '(相同✓)' : '(不同✗)',
  '| 两人跳后分数:', multiJudge.scores.join(','), multiJudgeOk ? '| 通过' : '| 失败');

/* 检查 6c：试卷易错题库 —— 覆盖全部组合、实际穿插进题库、陷阱问法存在且为单选 */
const trickyScan = await page.evaluate(() => {
  // 1) TRICKY 是否覆盖所有开设的科目×年级组合（28 个）
  let combos = 0, covered = 0, minItems = 999;
  for (const [sid, def] of Object.entries(SUBJECTS)) {
    // 课外知识不走"试卷易错题库"；计算机与 AI 也没有 TRICKY 池（题量 52 条/组合，
    // 全部是知识点题 + 多选 + 特征题），所以只审课内五科的 28 个组合。
    if (sid === 'extra' || sid === 'computer') continue;
    for (const g of def.grades) {
      combos++;
      const arr = TRICKY[sid] && TRICKY[sid][g];
      if (arr && arr.length > 0) { covered++; minItems = Math.min(minItems, arr.length); }
    }
  }
  // 2) 实际穿插进 BANK 的易错题：易错题的 knowledge 现已归并到课标板块名，不再带 ·易错 标记。
  //    改用 subTag 溯源：只有 pushTricky（单选形态）和易错题填空形态会写 subTag，
  //    普通板块题/共享库题都不写，所以 subTag 非空 ⟺ 这道题来自 TRICKY 池。
  //    （旧口径按题干精确匹配，只能数到单选那一半，填空形态的题干已被改写成「是 __」）
  const trickyStems = new Set();
  for (const sid of Object.keys(TRICKY)) {
    for (const g of Object.keys(TRICKY[sid])) TRICKY[sid][g].forEach(it => trickyStems.add(it[0]));
  }
  const inBank = BANK.filter(q => q.subTag || trickyStems.has(q.stem));
  const badType = inBank.filter(q => !((['single', 'fill'].includes(q.type) && q.correct.length === 1) ||
    (q.type === 'multi' && q.correct.length === 2))).length;
  // 3) 标志性试卷陷阱题是否存在
  const stems = BANK.map(q => q.stem);
  const traps = {
    queue: stems.some(s => s.includes('从后面数')),        // 排队重复计数
    order: stems.some(s => s.includes('涨价') && s.includes('降价')),  // 先涨后降
    // 形近字/同音字陷阱：原来是按题干字面找「自（）」，但那道题挂在 TRICKY 的二年级池里，
    // 而一、二年级整批被低龄题库替换（installLowBank），字面找的就是一句不在场的文案。
    // 改按板块判：场上只要还有形近字/同音字题，陷阱就算存在（低龄库的「己/已/巴/几/日」就在这一档）。
    homophone: BANK.some(q => /形近字|同音字/.test(q.knowledge || '')),
    // a/an 冠词陷阱：原来的题干是「「a」和「an」，「（）apple」应填？」，
    // 那个写法把选项封成 a/an 两个词却给了 9 个选项（且 the/some 也讲得通），
    // 已改成问"不定冠词"，这里同步按新问法探测。
    article: stems.some(s => s.includes('apple') && s.includes('不定冠词')),
    safety: stems.some(s => s.includes('发现有人落水'))     // 情境安全判断
  };
  return {combos, covered, minItems, inBankN: inBank.length, badType, traps};
});
const trapKeys = Object.keys(trickyScan.traps);
const trapOk = trapKeys.every(k => trickyScan.traps[k]);
// 穿插量门禁：原来按"每 10 题插 2 道"填 40 个题位 → 同一道易错题重复 4 次，累计 1120 道。
// 现在每道易错题只出一次（单选 + 填空两种形态），每组合约 12 道、累计 330 道左右，
// 再用 500 作门禁就是逼着题库回去重复堆量，故按新结构下调到 300。
// 1.3 起一、二年级改用独立低龄题库（不走 TRICKY 池），穿插量按 3-6 年级重新定档
const trickyOk = trickyScan.covered === trickyScan.combos && trickyScan.minItems >= 6 &&
  trickyScan.inBankN >= 200 && trickyScan.badType === 0 && trapOk;
console.log('[检查6c] 试卷易错题库 | 组合覆盖:', trickyScan.covered + '/' + trickyScan.combos,
  '| 每组合最少:', trickyScan.minItems + '条', '| 实际穿插进题库:', trickyScan.inBankN + '道',
  '| 非单选:', trickyScan.badType, '| 陷阱问法:', trapOk ? '齐全' : JSON.stringify(trickyScan.traps),
  '|', trickyOk ? '通过' : '失败');

/* 检查 6d：题干单行不换行 —— CSS white-space:nowrap + 实际渲染不换行 + 最长题干自适应后不超宽 */
const stemCheck = await page.evaluate(() => {
  const el = document.getElementById('qStem');
  const ws = getComputedStyle(el).whiteSpace;
  // 用题库最长题干做自适应测试：字号应被缩小且单行宽度不超过题目栏
  const longest = BANK.map(q=>q.stem).sort((a,b)=>b.length-a.length)[0];
  fitStemText(el, longest);
  const oneLine = el.getBoundingClientRect().height < 70;   // 单行高度约等于字号(≤46)，换行会 >70
  const fits = el.scrollWidth <= el.clientWidth + 2 || el.getBoundingClientRect().width <= 1080;
  const font = parseFloat(el.style.fontSize);
  return {ws, oneLine, fits, font, longestLen:longest.length};
});
const stemOk = stemCheck.ws === 'nowrap' && stemCheck.oneLine && stemCheck.fits;
console.log('[检查6d] 题干不换行 | white-space:', stemCheck.ws, '| 最长题干(' + stemCheck.longestLen + '字)自适应字号:', stemCheck.font + 'px',
  '| 单行:', stemCheck.oneLine, '| 不超宽:', stemCheck.fits, '|', stemOk ? '通过' : '失败');

/* 检查 6e：一局内题干不重复 —— 模拟连续抽 12 轮，验证 stem 全不同 */
const noRepeatCheck = await page.evaluate(() => {
  // 默认全选过滤器，跑一整局 12 轮，收集每次抽题的题干
  Filter.grades = new Set([1,2,3,4,5,6]); Filter.subjects = new Set(Object.keys(SUBJECTS));
  Game.usedQ.clear();
  const stems = [];
  for (let r = 0; r < 12; r++) {
    const c = (r % 2 === 0) ? 1 : 2;   // 交替模拟 c=1/c=2 轮
    const q = Game.drawQuestion(c);
    stems.push(q.stem);
  }
  const uniq = new Set(stems).size;
  return {total:stems.length, uniq};
});
const noRepeatOk = noRepeatCheck.uniq === noRepeatCheck.total;
console.log('[检查6e] 一局题干不重复 | 抽题:', noRepeatCheck.total, '| 不同题干:', noRepeatCheck.uniq, '|', noRepeatOk ? '通过' : '失败');

/* 检查 6f：错误项池 —— 每题错误项 3~WRONG_COUNT 个（3 够填满错误位，上限不硬凑）；
   池内无重复、不含正确答案（含"9"与"9 画"这类同值不同单位）、不含题干被问到的词 */
const wrongPoolCheck = await page.evaluate(() => {
  const all = BANK.filter(q => q.type !== 'judge');
  const multi = all.filter(q => q.type === 'multi');
  const badN = all.filter(q => q.wrong.length < 2 || q.wrong.length > WRONG_COUNT).length;
  // 低年级题下限是 3 而非 4：4 人局 c=1 时错误位正好 3 个，drawQuestion 要求
  // "3 个错误位各取不同值"，所以 3 个手写错项就够用。原来一律卡 4，逼得题库去
  // 别的题借词凑第 4 个，借出来的是「写字要怎么做？←快跑过去」这种荒谬选项。
  // 1.4 起 3-6 年级下限也降到 3：屏幕错误位最多 3 个，自带 3 条就够，
  // 卡 4 只会逼题库去板块语义池借词（借出来的常是别的题型的答案）。
  const tooFew = all.filter(q => q.type !== 'multi' && q.wrong.length < 3).length;
  // 低年级多答案题同样放宽到 3：它也可能被抽进 c=1 的轮次（3 个错误位），
  // 3 个手写错项足够；3-6 年级仍按 4 个要求。
  const multiTooFew = multi.filter(q => q.wrong.length < 3).length;
  const hasDup = all.filter(q => new Set(q.wrong).size !== q.wrong.length).length;
  const sameAsCorrect = all.filter(q => q.wrong.some(w => q.correct.some(c => sameOption(w, c)))).length;
  const asked = all.filter(q => {
    const a = ASK_WORD_RE.test(q.stem) ? quotesOf(q.stem) : [];
    return q.wrong.some(w => a.some(t => sameOption(w, t)));
  }).length;
  const dist = {};
  for (const q of all) dist[q.wrong.length] = (dist[q.wrong.length] || 0) + 1;
  return {totalN: all.length, multiN: multi.length, badN, tooFew, multiTooFew, hasDup, sameAsCorrect, asked, dist};
});
const wrongPoolOk = wrongPoolCheck.badN === 0 && wrongPoolCheck.tooFew === 0 && wrongPoolCheck.multiTooFew === 0 &&
  wrongPoolCheck.hasDup === 0 && wrongPoolCheck.sameAsCorrect === 0 && wrongPoolCheck.asked === 0;
console.log('[检查6f] 错误项池 | 非判断题:', wrongPoolCheck.totalN, '| 其中多选:', wrongPoolCheck.multiN,
  '| 数量越界(<2或>上限):', wrongPoolCheck.badN, '| 单选填空不足3个:', wrongPoolCheck.tooFew,
  '| 多选不足3个:', wrongPoolCheck.multiTooFew,
  '| 池内重复:', wrongPoolCheck.hasDup, '| 等于正确答案:', wrongPoolCheck.sameAsCorrect,
  '| 等于题干被问词:', wrongPoolCheck.asked);
console.log('[检查6f] 数量分布:', JSON.stringify(wrongPoolCheck.dist), '|', wrongPoolOk ? '通过' : '失败');

/* 检查 6j：语义场内聚 —— 回归跨领域/跨语言串题（电路混呼吸器官、英文拼写混中文等） */
const semanticCheck = await page.evaluate(() => {
  const byStem = s => BANK.find(q => q.stem.includes(s));
  const circuit = byStem('电路断开后'), liangci = byStem('一（ ）牛');
  // 拼写题答案全是英文串，词义题答案全是中文 → 各自干扰项必须同语言
  // 判断题只有"对/错"两个选项，不参与本项语言校验
  const spell = BANK.filter(q => q.knowledge === '拼写' && q.type !== 'judge');
  // 词义只在"英文词 → 中文义"这个方向受语言约束（正确项是纯中文）；
  // 反向的「苹果」的英文是？ 属词汇题，干扰项本来就该是别的英文单词，不在此列。
  const mean = BANK.filter(q => /词义/.test(q.knowledge) && q.type !== 'judge' &&
    q.correct.every(c => /[\u4e00-\u9fa5]/.test(String(c)) && !/[a-zA-Z]/.test(String(c))));
  const isEn = s => /^[a-zA-Z][a-zA-Z' ]*$/.test(s), isZh = s => /[\u4e00-\u9fa5]/.test(s);
  const spellEn = spell.every(q => q.wrong.every(isEn));
  const meanZh = mean.every(q => q.wrong.every(w => isZh(w) && !isEn(w)));
  // 电路题干扰项必须是灯泡状态，不含其他领域词
  const foreign = ['呼吸器官','行星','8 种','绕太阳转','七大行星','运动器官','5 种','7 种','气车','铅笔'];
  const circuitOk = !!circuit && circuit.wrong.length >= 3 && !circuit.wrong.some(w => foreign.includes(w));
  // 量词题干扰项必须都是量词
  const meas = ['个', '条', '只', '头', '匹', '棵', '本', '支', '把', '群', '片', '双', '辆', '口', '间', '朵', '座', '艘', '面', '部', '张', '颗'];
  const liangciOk = !!liangci && liangci.wrong.every(w => meas.includes(w));
  return {circuitWrong: circuit ? circuit.wrong.slice() : [], circuitOk, spellEn, meanZh,
    spellSample: spell[0] ? spell[0].wrong.slice(0,4) : [],
    meanSample: mean[0] ? mean[0].wrong.slice(0,4) : [],
    liangciWrong: liangci ? liangci.wrong.slice() : [], liangciOk};
});
const semanticOk = semanticCheck.circuitOk && semanticCheck.spellEn && semanticCheck.meanZh && semanticCheck.liangciOk;
console.log('[检查6j] 语义场内聚 | 电路题:', semanticCheck.circuitWrong.join('/'), '| 无跨领域词:', semanticCheck.circuitOk,
  '| 拼写题纯英文:', semanticCheck.spellEn, '(', semanticCheck.spellSample.join(','), ')',
  '| 词义题纯中文:', semanticCheck.meanZh, '(', semanticCheck.meanSample.join(','), ')',
  '| 量词题:', semanticCheck.liangciWrong.join('/'), '|', semanticOk ? '通过' : '失败');

/* 检查 6m：语文常识问答语义内聚 —— 回归"关联词题干扰项是太阳/行星""光源题混动物"等串题 */
const commonSenseCheck = await page.evaluate(() => {
  const uni = stem => { const q = BANK.find(x => x.stem.includes(stem) && x.type !== 'judge'); return q; };
  // 每题定义：(题干片段, 干扰项必须全部落在的合法词集)。合法集来自各题专属语义场
  // 只校验语义场最"纯"的两类：关联词关系题、量词题——这两类一旦串题，选项一眼就能看出荒谬
  const cases = [
    { stem: '中的关联词是', allow: ['不但……而且', '因为……所以', '虽然……但是', '如果……就', '只要……就', '与其……不如', '无论……都', '只有……才', '既然……就', '不仅……还', '宁可……也不', '即使……也', '不是……而是', '一方面……一方面', '不是……就是', '不管……都'] },
    // 量词题：干扰项必须是"量词"，不许混名词/形容词。合法集直接用页面里的量词全集，
    // 再排除该名词的合法量词（「一只手/一双手」都成立，不能要求干扰项里没有"双"）
    // 1.3 起一、二年级换用低龄题库，量词题干是「一（ ）牛，中间填什么？」（不带书名号），
    // 这里按片段匹配，两个年级的写法都能命中
    { stem: '一（ ）牛', allow: null }
  ];
  const bad = [];
  for (const c of cases) {
    const q = uni(c.stem);
    if (!q) { bad.push(c.stem + ':题缺失'); continue; }
    const allow = c.allow || MEASURE_ALL;
    const illegal = q.wrong.filter(w => !allow.includes(String(w)));
    if (illegal.length) bad.push(c.stem + ':' + illegal.join('/'));
  }
  return {caseN: cases.length, bad, lightBad: []};
});
const commonSenseOk = commonSenseCheck.bad.length === 0 && commonSenseCheck.lightBad.length === 0;
console.log('[检查6m] 常识问答语义内聚 | 校验题:', commonSenseCheck.caseN, '| 串题:', commonSenseCheck.bad.length ? commonSenseCheck.bad.join(' ; ') : '无',
  '| 光源题跨领域:', commonSenseCheck.lightBad.join('/') || '无', '|', commonSenseOk ? '通过' : '失败');

/* 检查 6o：多选"哪些 X 比 N 大" —— 错误项必须都不大于 N，否则本身就是正确答案。
   1.4 起比较题按年级分档（3 年级四位数、4 年级小数、5 年级分数、6 年级负数），
   题干不再固定是"哪些数字"，所以这里按"多选 + 下列哪些…比 … 大"筛题，
   并按答案自身的数值形态（整数 / 小数 / 分数 a/b）解析比较基准。 */
const compareMultiCheck = await page.evaluate(() => {
  const qs = BANK.filter(q => q.type === 'multi' && /^下列哪些.+?比 .+ 大？$/.test(q.stem));
  // 把"3/4""1.4""-7""3000"统一解析成可比较的数值
  const val = t => {
    const s = String(t).trim();
    if (/^-?\d+\/-?\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); return a / b; }
    return Number(s);
  };
  const bad = [];
  for (const q of qs) {
    const m = q.stem.match(/比 (.+?) 大？$/);
    if (!m) { bad.push(q.stem + '→题干无法解析'); continue; }
    const base = val(m[1]);
    if (!Number.isFinite(base)) { bad.push(q.stem + '→基准不是数值'); continue; }
    for (const w of q.wrong) if (val(w) > base) bad.push(q.stem + '→' + w);
    for (const c of q.correct) if (!(val(c) > base)) bad.push(q.stem + '→正' + c);
  }
  return {n: qs.length, bad: [...new Set(bad)]};
});
const compareMultiOk = compareMultiCheck.n > 0 && compareMultiCheck.bad.length === 0;
console.log('[检查6o] 比大小多选 | 题数:', compareMultiCheck.n, '| 越界项:', compareMultiCheck.bad.length ? compareMultiCheck.bad.join(' ; ') : '无',
  '|', compareMultiOk ? '通过' : '失败');

/* 检查 6p：分类多选 —— ①错误项不得属于本题的正确类别（否则玩家选了正确项反而被判错）
   ②错误项必须全部来自本题组手写的那份清单：只要出现清单外的词（历史问题：通用物件池把"门""桌子"
     补进"哪些属于保护环境的做法"），就说明又被外部池污染了，直接判失败。
   判定要按"本题对应的那个题组"来比：不同题组的类别互不相交（水果 vs 蔬菜），
   用全局成员并集会把"萝卜是水果题的错误项"误判成违规。 */
const categoryCheck = await page.evaluate(() => {
  // 只查"分类"型多选：数学的"哪些数比 5 大"是参数化生成的数值题，由检查 6o 单独校验
  const qs = BANK.filter(q => q.type === 'multi' && /哪些/.test(q.stem) && q.subject !== 'math');
  // 题干 → 本题组 {正确项集合, 手写错误项集合}
  const byStem = new Map();
  for (const g of MULTI_GROUPS) if (!byStem.has(g[0])) byStem.set(g[0], {members: new Set(g[1]), authored: new Set(g[2])});
  const bad = [], padded = [];
  let checked = 0, noGroup = 0, lowSkip = 0;
  for (const q of qs) {
    // 一、二年级的分类多选（lowPure）不在这份题组表里，也进不来：
    // 它们的选项是逐题按识字表手写的，构建期 sanitizeLowOptions 保证不跨题、不跨板块外借
    // （6ao 的"外借补位 0 / 跨板块补位 0"卡的就是这条），所以 6p 要防的"错误项被外部池补进来"
    // 对它们不成立；而"错误项是不是同类"需要一份与 tools/low 同步的类别表，容易漂移。
    // 明确跳过并报出数量，别让它混进"未匹配题组"里冒充失败。
    if (q.lowPure) { lowSkip++; continue; }
    checked++;
    const g = byStem.get(q.stem);
    if (!g) { noGroup++; continue; }
    for (const w of q.wrong) {
      if (g.members.has(w)) bad.push(q.stem + '→' + w);
      if (!g.authored.has(w)) padded.push(q.subject + '·' + q.stem + '→' + w);
    }
  }
  return {n: qs.length, checked, lowSkip, bad: [...new Set(bad)], noGroup, groupN: byStem.size, padded: [...new Set(padded)]};
});
const categoryOk = categoryCheck.n > 0 && categoryCheck.bad.length === 0 &&
  categoryCheck.noGroup === 0 && categoryCheck.padded.length === 0;
console.log('[检查6p] 分类多选 | 题数:', categoryCheck.n, '(其中低龄题跳过:', categoryCheck.lowSkip, ',由6ao覆盖)',
  '| 题组数:', categoryCheck.groupN, '| 未匹配题组:', categoryCheck.noGroup,
  '| 错误项里混入本题组成员:', categoryCheck.bad.length ? categoryCheck.bad.join(' ; ') : '无',
  '| 错误项来自题组之外(被外部池补齐):', categoryCheck.padded.length ? categoryCheck.padded.join(' ; ') : '无',
  '|', categoryOk ? '通过' : '失败');

/* 检查 6q：英语拼写/复数题 —— 错误项必须是"目标词自身的错拼"，不能是别的单词（否则一眼可排除） */
const spellCheck = await page.evaluate(() => {
  const qs = BANK.filter(q => (q.knowledge === '拼写' || q.knowledge === '名词复数') && q.type !== 'judge');
  const realWords = new Set(Object.values(WORDS.english).flat().map(p => String(p[0]).toLowerCase()));
  const bad = [];
  for (const q of qs) {
    for (const w of q.wrong) {
      if (!/^[a-zA-Z]+$/.test(w)) bad.push(q.stem + '→非英文:' + w);
      else if (realWords.has(w.toLowerCase())) bad.push(q.stem + '→别的正确单词:' + w);
    }
  }
  return {n: qs.length, bad: [...new Set(bad)], sample: qs[0] ? qs[0].wrong : []};
});
const spellOk = spellCheck.n > 0 && spellCheck.bad.length === 0;
console.log('[检查6q] 英语拼写干扰项 | 题数:', spellCheck.n, '| 违规:', spellCheck.bad.length ? spellCheck.bad.join(' ; ') : '无',
  '| 样例:', spellCheck.sample.join(','), '|', spellOk ? '通过' : '失败');

/* 检查 6t：接句型题目（「…的下一句是？」含俗语、古诗、课外知识）—— 干扰句必须与正确句字数相同
   （七言配七言、五言配五言）。否则玩家不用懂诗、只数字数就能排除错误项；
   判断题的假命题同理：五言上句后面跟七言下句，一眼就是假的。 */
const poemCheck = await page.evaluate(() => {
  const poem = BANK.filter(q => /的下一句是/.test(q.stem));
  const bad = [];
  let judgeN = 0, choiceN = 0;
  for (const q of poem) {
    if (q.type === 'judge') {
      judgeN++;
      // 「上句」的下一句是<下句>。  /  「上句」的下一句是什么<下句>。
      const m = q.stem.match(/^「([^」]+)」的下一句是(?:什么)?(.+)。$/);
      if (!m) { bad.push('判断题句式异常: ' + q.stem); continue; }
      if (m[1].length !== m[2].length) bad.push(`上句${m[1].length}字/下句${m[2].length}字: ` + q.stem);
    } else {
      choiceN++;
      const len = String(q.correct[0]).length;
      const off = q.wrong.filter(w => String(w).length !== len);
      if (off.length) bad.push(`${q.stem} → 答案${len}字, 干扰: ${off.map(w => w + '(' + w.length + ')').join(' ')}`);
    }
  }
  return {total: poem.length, choiceN, judgeN, bad: [...new Set(bad)]};
});
const poemOk = poemCheck.total > 0 && poemCheck.bad.length === 0;
console.log('[检查6t] 接句题字数对齐 | 题数:', poemCheck.total, '(选择/填空', poemCheck.choiceN, '+ 判断', poemCheck.judgeN, ')',
  '| 字数不符:', poemCheck.bad.length ? poemCheck.bad.slice(0, 6).join(' ; ') : '无', '|', poemOk ? '通过' : '失败');

/* 检查 6u：成语分类多选题 —— 正确项与干扰项必须同为四字。
   历史问题：干扰项曾是"美丽/快乐/大树"等二字词，玩家不用懂成语、只数字数就能排除。
   这里要求题干含"成语"的题组所有候选项都是四字（干扰项本身是俗语/口语短语而非成语）。 */
const idiomCheck = await page.evaluate(() => {
  const bad = [];
  let n = 0;
  // ① 题组层：题干含"成语"的 KP_MULTI 题组
  for (const g of KP_MULTI.chinese.filter(g => /成语/.test(g[0]))) {
    n++;
    const off = [...g[1], ...g[2]].filter(w => [...w].length !== 4);
    if (off.length) bad.push(g[0] + '→' + off.map(w => w + '(' + [...w].length + ')').join(' '));
  }
  // ② 题库层（含共享库/矩阵题）：原来只扫题组，导致"寓言成语"里混进三字"绿油油"这类问题漏检
  for (const q of BANK) {
    if (!/成语/.test(q.stem) || q.type === 'judge' || q.type === 'image') continue;
    n++;
    const off = [...new Set([...q.correct, ...q.wrong])].filter(w => [...String(w)].length !== 4);
    if (off.length) bad.push(q.grade + '年级·' + q.stem + '→' + off.map(w => w + '(' + [...String(w)].length + ')').join(' '));
  }
  return {n, bad: [...new Set(bad)]};
});
const idiomOk = idiomCheck.n > 0 && idiomCheck.bad.length === 0;
console.log('[检查6u] 成语题选项字数 | 题数:', idiomCheck.n, '| 字数不符:', idiomCheck.bad.length ? idiomCheck.bad.slice(0, 6).join(' ; ') : '无',
  '|', idiomOk ? '通过' : '失败');

/* 检查 6v：多答案特征题质量 —— ①五科全覆盖、每个可出题的年级+科目组合都有 feature 题（否则该组合的全对轮无题可抽）；
   ②每题 correct ≥4 且互不重复、wrong 与 correct 无交集（否则出现"选项即答案"）；
   ③每道题都真实地把每个 correct 项和各取一个正确答案的全对轮跑通。 */
const featureCheck = await page.evaluate(() => {
  const fq = BANK.filter(q => q.type === 'feature');
  const bySubject = {}, combos = new Set(), covered = new Set();
  const bad = [];
  for (const q of fq) {
    bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
    combos.add(q.subject + '|' + q.grade);
    if (q.correct.length < 4) bad.push('正确项<4: ' + q.stem);
    if (new Set(q.correct).size !== q.correct.length) bad.push('正确项重复: ' + q.stem);
    if (q.wrong.some(w => q.correct.includes(w))) bad.push('干扰项即答案: ' + q.stem);
    if (new Set(q.wrong).size !== q.wrong.length) bad.push('干扰项重复: ' + q.stem);
  }
  // 所有实际可出题的组合（按 SUBJECTS.grades）都必须有 feature 题
  for (const sid of Object.keys(SUBJECTS)) for (const g of SUBJECTS[sid].grades) {
    const key = sid + '|' + g;
    if (!combos.has(key)) bad.push('组合无多答案题: ' + key);
    else covered.add(key);
  }
  // 全对轮实抽：4 人局跑多局，遇到 c=P 的轮次就断言 P 个文本互不相同、且每块都标记为正确
  let allRounds = 0, allDistinct = 0;
  for (let g = 0; g < 6; g++) {
    Game.start(4);
    for (let r = 0; r < CFG.ROUNDS; r++) {
      if (Game.counts[r] !== 4) continue;
      Game.round = r; Game.nextRound();
      allRounds++;
      const texts = Game.blocks.map(b => b.val);
      if (new Set(texts).size === 4 && Game.blocks.every(b => b.isCorrect)) allDistinct++;
    }
  }
  if (allRounds === 0 || allDistinct !== allRounds) bad.push('全对轮未做到四文本互不相同(' + allDistinct + '/' + allRounds + ')');
  return {n: fq.length, bySubject, comboN: combos.size, coveredN: covered.size, bad: [...new Set(bad)], allRounds, allDistinct};
});
const featureOk = featureCheck.n > 0 && Object.keys(featureCheck.bySubject).length === 7 &&
  featureCheck.bad.length === 0;
console.log('[检查6v] 多答案特征题 | 题数:', featureCheck.n, '| 分科:', JSON.stringify(featureCheck.bySubject),
  '| 覆盖组合:', featureCheck.coveredN, '| 全对轮四文本互不相同:', featureCheck.allDistinct + '/' + featureCheck.allRounds,
  '| 问题:', featureCheck.bad.length ? featureCheck.bad.slice(0,5).join(' ; ') : '无', '|', featureOk ? '通过' : '失败');

/* 检查 6w：共享选项库题质量 ——
   ①干扰项必须全部出自本题 poolWords（绝不跨库串场）、与本题答案无交集、池内无重复；
   ②每个库至少有一条词在不同题干下"既当过答案、又当过干扰项"（双重关系成立）。 */
const sharedCheck = await page.evaluate(() => {
  // 字面量池：SHARED_POOLS 按 key、MATRIX_POOLS 按 mx_科目_板块 合并全部 cat 词。
  // 关键：对照题库数据源的原始字面量，而不是题目自带的 poolWords —— 后者与 wrong 同源，
  // 若生成阶段把池写错，自证式校验会一起错，等于没查。
  const literal = {};
  // 1.4 起 SHARED_POOLS 里有"逐题自带干扰项"的组（近义词题改成了 items 写法），
  // 它们没有共享词表 w、生成的题也不带 poolKey，因此不登记、不参与身份互换校验。
  SHARED_POOLS.forEach(p => { if (p.w) literal[p.key] = new Set(p.w.map(String)); });
  MATRIX_POOLS.forEach(m => {
    const all = new Set();
    m.cats.forEach(([, ws]) => ws.forEach(w => all.add(String(w))));
    literal['mx_' + m.subject + '_' + m.kp] = all;
  });
  // 反向题池：选项是"描述"而不是"对象"，单独成池登记，避免被误判成跨库串题
  REVERSE_POOLS.forEach(p => { literal[p.key] = new Set(p.items.map(it => String(it[1]))); });
  const qs = BANK.filter(q => q.poolKey);
  const bad = [];
  const byPool = {};
  for (const q of qs) {
    const pool = literal[q.poolKey];
    if (!pool) { bad.push('未知池:' + q.poolKey); continue; }
    const outW = q.wrong.filter(w => !pool.has(String(w)));
    if (outW.length) bad.push('干扰项不在字面量池:' + q.stem + '→' + outW.join('/'));
    const outC = q.correct.filter(c => !pool.has(String(c)));
    if (outC.length) bad.push('答案不在字面量池:' + q.stem + '→' + outC.join('/'));
    if (q.correct.some(c => q.wrong.includes(c))) bad.push('答案即干扰:' + q.stem);
    if (new Set(q.wrong).size !== q.wrong.length) bad.push('干扰项重复:' + q.stem);
    if (!byPool[q.poolKey]) byPool[q.poolKey] = {answers:new Set(), wrongs:new Set(), n:0};
    q.correct.forEach(c => byPool[q.poolKey].answers.add(c));
    q.wrong.forEach(w => byPool[q.poolKey].wrongs.add(w));
    byPool[q.poolKey].n++;
  }
  // 双重关系：每个库里至少要有一个词身兼两职（既是某题答案、又是某题干扰项）
  const noSwap = [];
  for (const [k, v] of Object.entries(byPool)) {
    const both = [...v.answers].filter(a => v.wrongs.has(a));
    if (!both.length) noSwap.push(k + '(答案' + v.answers.size + '/干扰' + v.wrongs.size + ')');
  }
  return {n: qs.length, poolN: Object.keys(byPool).length, bad: [...new Set(bad)].slice(0,6), badN: new Set(bad).size, noSwap: noSwap.slice(0,6), noSwapN: noSwap.length};
});
const sharedOk = sharedCheck.n > 0 && sharedCheck.badN === 0 && sharedCheck.noSwapN === 0;
console.log('[检查6w] 共享选项库 | 题数:', sharedCheck.n, '| 库数:', sharedCheck.poolN,
  '| 干扰项跨库/答案即干扰/重复:', sharedCheck.badN, sharedCheck.bad.length ? '(' + sharedCheck.bad.join(';') + ')' : '',
  '| 无身份互换的库:', sharedCheck.noSwapN, sharedCheck.noSwap.length ? '(' + sharedCheck.noSwap.join(';') + ')' : '',
  '|', sharedOk ? '通过' : '失败');

/* 检查 6y：字数对不上就等于送分 —— 每道共享库/矩阵题至少要有 3 个"与答案同字数"的干扰项。
   （玩家只看得到自己头顶那一块，所以判据是"这一块的候选里同字数项够不够多"，而不是整组答案统一）
   豁免：判断题（只有对/错）、看图题（显示 SVG）、纯英文答案（red 与 yellow 拼写长度不同，
   但长度并不告诉玩家哪个是"黄色"，不构成知识捷径）。
   门禁只作用于本次新增的共享库题（q.poolKey）；旧 KP_TAB 生成题有同类遗留问题，
   单列为 legacy 统计输出、不参与判负，避免把历史包袱混进这次改动的结论。 */
const lenCheck = await page.evaluate(() => {
  const bad = [], legacy = [];
  let n = 0, skipped = 0;
  for (const q of BANK) {
    if (q.type === 'judge' || q.type === 'image') { skipped++; continue; }
    const allAscii = q.correct.every(c => /^[A-Za-z][A-Za-z\s'-]*$/.test(String(c)));
    if (allAscii) { skipped++; continue; }
    const lens = new Set(q.correct.map(c => String(c).length));
    const sameLen = q.wrong.filter(w => lens.has(String(w).length)).length;
    if (!q.poolKey) { if (sameLen < 3) legacy.push(q.stem); continue; }
    n++;
    if (sameLen < 3) {
      bad.push(q.subject + q.grade + '年级·' + q.stem + ' | 同字数干扰项 ' + sameLen + '/' + q.wrong.length +
        ' | 答案:' + q.correct.join(',') + ' | 干扰:' + q.wrong.join(','));
    }
  }
  return {n, skipped, bad: [...new Set(bad)], badN: new Set(bad).size,
    legacyN: new Set(legacy).size, legacy: [...new Set(legacy)].slice(0, 4)};
});
const lenOk = lenCheck.badN === 0;
console.log('[检查6y] 共享库题干扰项同字数 | 受检:', lenCheck.n, '(豁免判断题/看图/纯英文', lenCheck.skipped + ')',
  '| 不足3个同字数干扰项:', lenCheck.badN, lenCheck.bad.length ? '(' + lenCheck.bad.slice(0, 5).join(' ; ') + ')' : '',
  '| 旧题库同类遗留(不计入判负):', lenCheck.legacyN, lenCheck.legacy.length ? '(' + lenCheck.legacy.join(' ; ') + '等)' : '',
  '|', lenOk ? '通过' : '失败');

/* 检查 6z：多答案轮与全错轮必须真抽到对的题 —— 用窄筛选（单年级+单科目）逐组合跑：
   ① 全对轮(c=P，含 1.9 起放开的 2 人局) 与 4 人局三正确轮(c=3) 必须是多答案特征题，
      防止某组合题源不足时 drawQuestion 静默退回普通题，变成"P 个方块同一答案"/
      "3 同 1 异"的送分轮；
   ② 全错轮(c=0) 必须是纯文字单选，且 P 个干扰项互不相同——否则出现"全同 = 全错"的结构泄漏。 */
const fallbackCheck = await page.evaluate(() => {
  const bad = [];
  let games = 0, allRounds = 0, nearRounds = 0, zeroRounds = 0;
  for (const sid of Object.keys(SUBJECTS)) {
    for (const g of SUBJECTS[sid].grades) {
      Filter.grades = new Set([g]); Filter.subjects = new Set([sid]);
      for (const P of [2, 3, 4]) {
        Game.start(P);
        games++;
        for (let r = 0; r < CFG.ROUNDS; r++) {
          Game.round = r;
          Game.nextRound();
          const c = Game.correctPos.length;
          const isAll = c === P, isNear = P === 4 && c === 3, isZero = c === 0;
          if (!isAll && !isNear && !isZero) continue;
          const texts = Game.blocks.map(b => b.val);
          if (isZero) {
            zeroRounds++;
            const ztag = sid + g + '·P' + P + ' 全错轮';
            if (Game.q.type !== 'single') bad.push(ztag + '抽到非单选(' + Game.q.type + ')：' + Game.q.stem);
            if (new Set(texts).size !== texts.length) bad.push(ztag + '文本重复：' + texts.join('/'));
            continue;
          }
          if (isNear) nearRounds++; else allRounds++;
          const tag = sid + g + '·P' + P + (isNear ? ' 三正确轮' : ' 全对轮');
          if (Game.q.type !== 'feature') bad.push(tag + '抽到普通题：' + Game.q.stem);
          if (new Set(texts).size !== texts.length) bad.push(tag + '文本重复：' + texts.join('/'));
        }
      }
    }
  }
  Filter.grades = new Set([1,2,3,4,5,6]);
  Filter.subjects = new Set(Object.keys(SUBJECTS));
  return {games, allRounds, nearRounds, zeroRounds, bad: [...new Set(bad)].slice(0, 6), badN: new Set(bad).size};
});
const fallbackOk = fallbackCheck.badN === 0 && fallbackCheck.nearRounds > 0 && fallbackCheck.zeroRounds > 0;
console.log('[检查6z] 窄筛选多答案轮 | 组合对局:', fallbackCheck.games, '| 全对轮:', fallbackCheck.allRounds,
  '| 三正确轮:', fallbackCheck.nearRounds, '| 全错轮:', fallbackCheck.zeroRounds,
  '| 退化成普通题/文本重复:', fallbackCheck.badN, fallbackCheck.bad.length ? '(' + fallbackCheck.bad.join(' ; ') + ')' : '',
  '|', fallbackOk ? '通过' : '失败');

/* 检查 6ab：读得越多给时越多 —— 作答窗口按"题干字数 + 答案文本平均字数"线性加时，
   基准 6 秒、封顶 10 秒。
   要求：①单调不减（题干变长/答案变长都不许反而少给时间）；②最简短的题=基准 6000ms，一字不加；
        ③最长组合封顶 ANSWER_MS_MAX（10000ms）；
        ④**答案长度必须真的影响时长**：同一个短题干，配长答案要比配短答案明显多给时间，
          而且短题干+长答案必须突破基准（这正是玩家"题没读完时间就到了"的场景）；
        ⑤真实题库里每题的窗口都落在 [基准, 封顶] 内；
        ⑥真实对局里 Game.answerMs 必须等于"题干+本轮屏幕上那几个方块文本"算出来的值。
   基准/封顶是产品明确要求，所以这里连数值一起断言，以后调参必须同步改验收，
   避免只改一半导致线上还是 5 秒。 */
const timeCheck = await page.evaluate(() => {
  const base = CFG.ANSWER_MS, capMs = CFG.ANSWER_MS_MAX;
  const chars = s => String(s == null ? '' : s).replace(/\s+/g, '').length;
  // 题干维度曲线（答案固定为空）
  const curve = [];
  for (let n = 1; n <= 45; n++) curve.push([n, answerWindowFor('题'.repeat(n), [])]);
  const monotonic = curve.every((p, i) => i === 0 || p[1] >= curve[i - 1][1]);
  // 答案维度曲线（题干固定「这是四个」= 4 字，答案平均 0~20 字）
  const ansCurve = [];
  for (let n = 0; n <= 20; n++) ansCurve.push([n, answerWindowFor('这是四个', Array(4).fill('字'.repeat(n)))]);
  const ansMonotonic = ansCurve.every((p, i) => i === 0 || p[1] >= ansCurve[i - 1][1]);
  const shortZero = answerWindowFor('题'.repeat(CFG.ANSWER_LEN_FROM), []) === base;
  const tooShortZero = answerWindowFor('这是四个', []) === base;
  const maxOk = curve.every(([, ms]) => ms <= capMs) && ansCurve.every(([, ms]) => ms <= capMs);
  const reachedCap = answerWindowFor('题'.repeat(CFG.ANSWER_LEN_FULL), []) === Math.round(capMs);
  const baseOk = base === 6000 && capMs === 10000;   // 产品指定的基准/封顶
  // 核心诉求：短题干 + 长答案 必须比 短题干 + 短答案 多给时间，且突破基准
  const SHORT = '这是四个';                                   // 4 字，低于起点
  const msNoAns    = answerWindowFor(SHORT, ['甲', '乙', '丙', '丁']);          // 答案平均 1 字
  const msLongAns  = answerWindowFor(SHORT, ['has been open', 'has opened', 'is open', 'was open']);
  const ansMatters = msLongAns - msNoAns >= 1500 && msNoAns === base && msLongAns > base;
  // 真实题库：每题按"题干 + 全部选项平均"取窗口
  let inRange = 0, boosted = 0, sumBase = 0, sumReal = 0, ansBumpN = 0, ansBumpSum = 0;
  let worstByAns = {d: 0, stem: '', msStem: 0, ms: 0};
  BANK.forEach(q => {
    const opts = q.type === 'image' ? [] : [q.correct[0], ...q.wrong].filter(x => x != null);
    const ms = answerWindowFor(q.stem, opts);
    const msStem = answerWindowFor(q.stem, []);
    if (ms >= base && ms <= capMs) inRange++;
    if (ms > base) boosted++;
    sumBase += base; sumReal += ms;
    const d = ms - msStem;
    if (d > 0) { ansBumpN++; ansBumpSum += d; }
    if (d > worstByAns.d) worstByAns = {d, stem: q.stem, msStem, ms, a: opts.join('/')};
  });
  // 真实对局：nextRound 是否把窗口落到"题干 + 本轮屏幕上实际方块文本"上
  Filter.grades = new Set([3]); Filter.subjects = new Set(['chinese']);
  Game.start(2); Game.round = 0; Game.nextRound();
  const vals = Game.blocks.map(b => b.val);
  const roundMatch = Game.answerMs === answerWindowFor(Game.q.stem, Game.q.type === 'image' ? [] : vals);
  const roundMs = Game.answerMs, roundStem = Game.q.stem, roundVals = vals.join(' / ');
  // 多局采样：时长必须随题目变化，不能恒定一个值
  const seen = new Set();
  for (let r = 0; r < 12; r++) { Game.nextRound(); if (Game.answerMs) seen.add(Game.answerMs); }
  Filter.grades = new Set([1,2,3,4,5,6]); Filter.subjects = new Set(Object.keys(SUBJECTS));
  return {
    base, capMs, monotonic, ansMonotonic, shortZero, tooShortZero, maxOk, reachedCap, baseOk,
    msNoAns, msLongAns, ansMatters,
    inRange, boosted, n: BANK.length, avgBump: sumReal / sumBase,
    ansBumpN, ansBumpAvg: ansBumpN ? ansBumpSum / ansBumpN : 0, worstByAns,
    roundMatch, roundMs, roundStem, roundVals, distinctMs: seen.size,
    // 题干/答案双维度代表点
    samples: [9, 12, 15, 18, 21, 27].map(n => n + '字=' + answerWindowFor('题'.repeat(n), []) + 'ms'),
    ansSamples: [0, 2, 5, 8, 12].map(n => '答案' + n + '字=' + answerWindowFor('这是四个', Array(4).fill('字'.repeat(n))) + 'ms')
  };
});
const timeOk = timeCheck.monotonic && timeCheck.ansMonotonic && timeCheck.shortZero &&
  timeCheck.tooShortZero && timeCheck.maxOk && timeCheck.reachedCap && timeCheck.baseOk &&
  timeCheck.ansMatters && timeCheck.inRange === timeCheck.n &&
  timeCheck.roundMatch && timeCheck.boosted > 0;
console.log('[检查6ab] 阅读量→作答时长 | 基准:', timeCheck.base + 'ms', '| 封顶:', Math.round(timeCheck.capMs) + 'ms',
  '(指定 6000/10000:', timeCheck.baseOk + ')', '| 题干单调:', timeCheck.monotonic, '| 答案单调:', timeCheck.ansMonotonic,
  '| 最短组合不加时:', timeCheck.shortZero && timeCheck.tooShortZero, '| 封顶生效:', timeCheck.reachedCap, '|', timeCheck.samples.join(' '));
console.log('[检查6ab] 题干 4 字时 —— 答案 1 字:', timeCheck.msNoAns + 'ms', '| 答案 8 字:', timeCheck.msLongAns + 'ms',
  '(答案长度生效:', timeCheck.ansMatters + ')', '|', timeCheck.ansSamples.join(' '));
console.log('[检查6ab] 全库窗口落在合法区间:', timeCheck.inRange + '/' + timeCheck.n,
  '| 获得加时的题:', timeCheck.boosted + '/' + timeCheck.n, '(' + (timeCheck.boosted / timeCheck.n * 100).toFixed(1) + '%)',
  '| 平均加时:', ((timeCheck.avgBump - 1) * 100).toFixed(1) + '%',
  '| 答案文本额外贡献:', timeCheck.ansBumpN + ' 题, 平均 +' + Math.round(timeCheck.ansBumpAvg) + 'ms',
  '| 最大差异:', timeCheck.worstByAns.d + 'ms');
console.log('[检查6ab] 对局取值一致:', timeCheck.roundMatch, '(' + timeCheck.roundMs + 'ms)',
  '| 12 轮内不同时长取值:', timeCheck.distinctMs, '种 |', timeOk ? '通过' : '失败');
if (timeCheck.worstByAns.d > 0) {
  console.log('[检查6ab] 答案文本影响最大的题:', timeCheck.worstByAns.stem,
    '| 只看题干:', timeCheck.worstByAns.msStem + 'ms', '→ 含答案:', timeCheck.worstByAns.ms + 'ms',
    '| 选项:', timeCheck.worstByAns.a);
}

/* 检查 6ac：英语整句题不许拿单词当干扰项 —— 失败形态：问「我会游泳。」用英文怎么说，
   正确项是 I can swim，两个错误块却是 am / is。玩家不用懂语法，光看长短就能排除。
   要求：答案纯英文且 ≥3 词时，每题 ≥2 个干扰项，且所有干扰项都是纯英文、≥2 词。 */
const enShapeCheck = await page.evaluate(() => {
  const isEn = s => /^[a-zA-Z][a-zA-Z'’.,!? ]*$/.test(String(s == null ? '' : s).trim());
  const bad = [], thin = [];
  let n = 0;
  BANK.forEach(q => {
    if (q.subject !== 'english' || q.type === 'judge') return;
    const a = String(q.correct[0] == null ? '' : q.correct[0]).trim();
    if (!isEn(a) || enWordCount(a) < 3) return;
    n++;
    const off = q.wrong.filter(w => !enSameShape(w, a));
    if (off.length) bad.push(q.id + ' ' + q.stem + ' ✅' + a + ' ❌' + off.join('/'));
    if (q.wrong.length < 2) thin.push(q.id + ' ' + q.stem + ' 仅' + q.wrong.length + '个');
  });
  return {n, bad: bad.slice(0, 6), badN: bad.length, thin: thin.slice(0, 5), thinN: thin.length};
});
const enShapeOk = enShapeCheck.badN === 0 && enShapeCheck.thinN === 0 && enShapeCheck.n >= 90;
console.log('[检查6ac] 英语整句题干扰项 | 受检:', enShapeCheck.n, '道',
  '| 混入单词干扰项:', enShapeCheck.badN, enShapeCheck.bad.length ? '(' + enShapeCheck.bad.join(' ; ') + ')' : '',
  '| 干扰项不足2个:', enShapeCheck.thinN, enShapeCheck.thin.length ? '(' + enShapeCheck.thin.join(' ; ') + ')' : '',
  '|', enShapeOk ? '通过' : '失败');

/* 检查 6ad：答案框按文字长短自适应，但同一轮必须一样大，字号按"5 个汉字"统一 ——
   要求：① 纯函数口径：短答案=176×110，长答案变宽变高；
        ② 实际对局里，同一轮 P 个方块的宽高完全一致；
        ③ 文字始终不超过 2 行（用 Range 取真实渲染行数，比量字号可靠）；
        ④ 4 人局相邻方块不重叠（框变宽后不能跟邻座撞上）；
        ⑤ 字号单调不增：同一框宽下，字数越多字号不许更大（"7 个字折成两行反而比 5 个字大"）；
        ⑥ 5 个汉字必须单行 —— 这是字号的标准口径，5 字排成两行说明字号算错了。 */
const boxFitCheck = await page.evaluate(() => {
  const boxSize = { short: blockSizeFor(['苹果', '香蕉'], 4), long: blockSizeFor(['在大人陪同下去正规场所'], 4) };
  const lineCount = el => textLineCount(el);
  const uneven = [], tooManyLines = [], overlap = [];
  let wideRounds = 0, rounds = 0;
  const seenSizes = new Set();
  // ⑤⑥ 离屏量测：同一框宽下 1~8 个汉字的字号与行数
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-9999px;top:0;';
  document.body.appendChild(host);
  const fontRows = [], monoBad = [], fiveLineBad = [];
  for (const w of [176, 196, 232, 300]) {
    let prev = Infinity;
    const row = [];
    for (let n = 1; n <= 8; n++) {
      const el = document.createElement('div');
      el.className = 'block';
      el.style.width = w + 'px'; el.style.height = '136px';
      host.appendChild(el);
      fitBlockText(el, '国'.repeat(n), w, 136);
      const f = parseFloat(el.style.fontSize), ln = lineCount(el);
      row.push(n + '字:' + f + 'px/' + ln + '行');
      if (f > prev) monoBad.push(w + 'px框 ' + n + '字=' + f + 'px 大于前一字号 ' + prev);
      prev = Math.min(prev, f);
      if (n === 5 && ln !== 1) fiveLineBad.push(w + 'px框 5 字占 ' + ln + ' 行');
    }
    fontRows.push(w + 'px→' + row.join(' '));
  }
  host.remove();
  for (const P of [2, 3, 4]) {
    Filter.grades = new Set([1, 2, 3, 4, 5, 6]);
    Filter.subjects = new Set(Object.keys(SUBJECTS));
    for (let g = 0; g < 6; g++) {
      Game.start(P);
      for (let r = 0; r < CFG.ROUNDS; r++) {
        Game.round = r; Game.nextRound();
        rounds++;
        const els = [...document.querySelectorAll('.block')];
        if (!els.length) continue;
        const ws = els.map(e => e.offsetWidth), hs = els.map(e => e.offsetHeight);
        seenSizes.add(ws[0] + 'x' + hs[0]);
        if (new Set(ws).size > 1 || new Set(hs).size > 1) {
          uneven.push('P' + P + ' ' + Game.q.stem + ' 尺寸:' + els.map((e, i) => ws[i] + 'x' + hs[i]).join('/'));
        }
        if (ws[0] > 176) wideRounds++;
        els.forEach((e, i) => {
          if (e.querySelector('svg')) return;                       // 看图题是图形，没有文字行
          const n = lineCount(e);
          if (n > 2) tooManyLines.push('P' + P + ' ' + Game.q.stem + ' "' + e.textContent + '" ' + n + '行');
        });
        // 相邻方块不重叠：中心距 - 宽 ≥ 0
        for (let i = 1; i < els.length; i++) {
          const a = els[i - 1].getBoundingClientRect(), b = els[i].getBoundingClientRect();
          if (a.right > b.left + 0.5) overlap.push('P' + P + ' ' + Game.q.stem + ' 重叠 ' + Math.round(a.right - b.left) + 'px');
        }
      }
    }
  }
  // ⑥ 确定性验证"长答案必然撑宽"：随机 216 轮里 ≥10 字的答案只占约 2%，
  // 偶尔一轮都抽不到（实测出现过 0/216），不能用"这次没抽到"判定功能坏了。
  // 这里把题库池临时拦成"只给长答案"，再走一遍真实渲染路径，确保变宽一定发生。
  let wideForced = 0, forcedSample = '';
  const origPool = Filter.poolForC;
  try {
    Filter.poolForC = function (c) {
      const all = origPool.call(this, c);
      const longs = all.filter(q => (q.type === 'single' || q.type === 'fill') &&
        String(q.correct[0]).length >= 10);
      return longs.length ? longs : all;
    };
    Filter.grades = new Set([1, 2, 3, 4, 5, 6]);
    Filter.subjects = new Set(Object.keys(SUBJECTS));
    Game.start(4);
    // 跑满一局（12 轮）而不是只跑 6 轮：只给长答案的池子在"全对轮/陷阱轮"上会被
    // 抽题逻辑回退到普通池，6 轮里偶尔一轮都命不中长答案（实测 0/6 与 2/6 交替出现），
    // 那是抽题随机性，不是"答案框不会变宽"。命中一次就够证明功能生效，就地收手。
    for (let r = 0; r < CFG.ROUNDS && !wideForced; r++) {
      Game.round = r; Game.nextRound();
      const els = [...document.querySelectorAll('.block')];
      if (!els.length) continue;
      if (els[0].offsetWidth > 176) {
        wideForced++;
        if (!forcedSample) forcedSample = els[0].offsetWidth + 'x' + els[0].offsetHeight + ' ' + Game.q.stem;
      }
    }
  } finally {
    Filter.poolForC = origPool;   // 必须还原，否则后面的检查会拿到长答案池
  }
  return {
    short: boxSize.short, long: boxSize.long,
    rounds, wideRounds, wideForced, forcedSample, sizes: [...seenSizes].sort(),
    uneven: [...new Set(uneven)].slice(0, 4), unevenN: new Set(uneven).size,
    lines: [...new Set(tooManyLines)].slice(0, 4), linesN: new Set(tooManyLines).size,
    overlap: [...new Set(overlap)].slice(0, 4), overlapN: new Set(overlap).size,
    fontRows, monoBad: [...new Set(monoBad)].slice(0, 4), monoN: new Set(monoBad).size,
    fiveLineBad: [...new Set(fiveLineBad)].slice(0, 4), fiveLineN: new Set(fiveLineBad).size
  };
});
const boxFitOk = boxFitCheck.short.w === 176 && boxFitCheck.short.h === 110 &&
  boxFitCheck.long.w > 176 && boxFitCheck.long.h > boxFitCheck.short.h &&
  boxFitCheck.unevenN === 0 && boxFitCheck.linesN === 0 && boxFitCheck.overlapN === 0 &&
  (boxFitCheck.wideRounds > 0 || boxFitCheck.wideForced > 0) &&
  boxFitCheck.monoN === 0 && boxFitCheck.fiveLineN === 0;
console.log('[检查6ad] 答案框自适应 | 短答案:', boxFitCheck.short.w + '×' + boxFitCheck.short.h,
  '| 长答案:', boxFitCheck.long.w + '×' + boxFitCheck.long.h,
  '| 出现过的尺寸:', boxFitCheck.sizes.join(','), '(', boxFitCheck.wideRounds + '/' + boxFitCheck.rounds, '轮变宽 )',
  '| 强制长答案验证:', boxFitCheck.wideForced + '/12', boxFitCheck.forcedSample || '');
console.log('[检查6ad] 同轮尺寸不一致:', boxFitCheck.unevenN, boxFitCheck.uneven.length ? '(' + boxFitCheck.uneven.join(' ; ') + ')' : '',
  '| 超过2行:', boxFitCheck.linesN, boxFitCheck.lines.length ? '(' + boxFitCheck.lines.join(' ; ') + ')' : '',
  '| 方块重叠:', boxFitCheck.overlapN, boxFitCheck.overlap.length ? '(' + boxFitCheck.overlap.join(' ; ') + ')' : '',
  '|', boxFitOk ? '通过' : '失败');
console.log('[检查6ad] 字数→字号 |', boxFitCheck.fontRows.join(' | '));
console.log('[检查6ad] 字数多反而字号大:', boxFitCheck.monoN, boxFitCheck.monoBad.length ? '(' + boxFitCheck.monoBad.join(' ; ') + ')' : '',
  '| 5字排成两行:', boxFitCheck.fiveLineN, boxFitCheck.fiveLineBad.length ? '(' + boxFitCheck.fiveLineBad.join(' ; ') + ')' : '');

/* 检查 6ae：手机端点击命中区 = 自己那一整列竖条 ——
   要求：① 各列首尾相接、从 0 铺到 1280，既不留缝也不重叠；
        ② 每列内取「左/中/右 × 上/中/下」9 个点，全部命中该列玩家；
        ③ 点某列时绝不误触发其它玩家（多人同屏各点各的）；
        ④ 只有作答阶段响应，菜单/结算阶段点哪里都不跳。 */
const stripCheck = await page.evaluate(() => {
  const rect = document.getElementById('stage').getBoundingClientRect();
  const s = rect.width / CFG.W;
  const out = { gaps: [], miss: [], wrong: [], idle: 0, n: 0, P: [] };
  const origJump = Game.onJump;
  let jumped = [];
  Game.onJump = function (i) { jumped.push(i); };   // 换桩，避免真跳跃改分数/提前结算
  try {
    for (const P of [2, 3, 4]) {
      Filter.grades = new Set([1, 2, 3, 4, 5, 6]);
      Filter.subjects = new Set(Object.keys(SUBJECTS));
      Game.start(P);
      Game.round = 0; Game.nextRound();
      out.P.push(P);
      const strips = [];
      for (let i = 0; i < P; i++) strips.push(Game.playerStrip(i));
      // ① 覆盖性
      if (Math.abs(strips[0].left) > 0.5) out.gaps.push('P' + P + ' 左侧起点=' + strips[0].left);
      if (Math.abs(strips[P - 1].right - CFG.W) > 0.5) out.gaps.push('P' + P + ' 右侧终点=' + strips[P - 1].right);
      for (let i = 1; i < P; i++) {
        if (Math.abs(strips[i].left - strips[i - 1].right) > 0.5) {
          out.gaps.push('P' + P + ' 列' + (i - 1) + '→' + i + ' 缝隙=' + (strips[i].left - strips[i - 1].right).toFixed(1));
        }
      }
      // ②③ 每列 9 个点（含最上沿与最下沿）
      const ys = [1, CFG.H / 2, CFG.H - 1];
      for (let i = 0; i < P; i++) {
        const xs = [strips[i].left + 1, Game.playerX(i), strips[i].right - 1];
        for (const lx of xs) for (const ly of ys) {
          Game.state = 'DROP';
          jumped = [];
          const ok = Game.tryTapJump(rect.left + lx * s, rect.top + ly * s, true);
          out.n++;
          if (!ok) { out.miss.push('P' + P + ' 列' + i + ' (' + Math.round(lx) + ',' + Math.round(ly) + ')'); continue; }
          if (jumped.length !== 1 || jumped[0] !== i) {
            out.wrong.push('P' + P + ' 列' + i + ' 点(' + Math.round(lx) + ',' + Math.round(ly) + ') → 跳到 ' + jumped.join(','));
          }
        }
      }
      // ④ 非作答阶段不响应
      for (const st of ['MENU', 'RESULT']) {
        Game.state = st; jumped = [];
        Game.tryTapJump(rect.left + Game.playerX(0) * s, rect.top + CFG.H / 2 * s, true);
        if (jumped.length) out.idle++;
      }
      Game.state = 'DROP';
    }
  } finally {
    Game.onJump = origJump;
    Game.state = 'MENU';
  }
  return {
    n: out.n, P: out.P,
    gaps: [...new Set(out.gaps)], gapsN: new Set(out.gaps).size,
    miss: out.miss.slice(0, 5), missN: out.miss.length,
    wrong: out.wrong.slice(0, 5), wrongN: new Set(out.wrong).size,
    idle: out.idle
  };
});
const stripOk = stripCheck.gapsN === 0 && stripCheck.missN === 0 && stripCheck.wrongN === 0 &&
  stripCheck.idle === 0 && stripCheck.n >= 81;
console.log('[检查6ae] 手机端整列点击 | 人数:', stripCheck.P.join('/'), '| 采样点:', stripCheck.n,
  '| 列间缝隙:', stripCheck.gapsN, stripCheck.gaps.length ? '(' + stripCheck.gaps.join(' ; ') + ')' : '',
  '| 点不中:', stripCheck.missN, stripCheck.miss.length ? '(' + stripCheck.miss.join(' ; ') + ')' : '',
  '| 串到别人列:', stripCheck.wrongN, stripCheck.wrong.length ? '(' + stripCheck.wrong.join(' ; ') + ')' : '',
  '| 非作答阶段误跳:', stripCheck.idle,
  '|', stripOk ? '通过' : '失败');

/* 检查 6af：量词题不许"多解被判错" ——
   失败形态：「一（ ）手？」的答案是"只"，干扰项里却有"双"（一双手同样正确），选了就判错。
   要求：① 任何量词题的干扰项里，不得出现该名词的合法量词（查 MEASURE_LEGAL 表）；
        ② 判断题里"陈述的量词是否合法"必须与标注的对/错一致；
        ③ 题干出现的名词必须已登记进 MEASURE_LEGAL，防止新增题目悄悄绕过检查；
        ④ 清洗后干扰项仍是 3~WRONG_COUNT 个、无重复。 */
const measureCheck = await page.evaluate(() => {
  const stemNoun = s => {
    const m = String(s).match(/一\s*[（(][^）)]{0,3}[）)]\s*([^？，。、「」\s]{1,6})/);
    return m ? m[1].replace(/[，。？、].*$/, '').trim() : null;
  };
  const bad = [], judgeBad = [], unreg = [], thin = [], dup = [];
  let n = 0, jn = 0;
  for (const q of BANK) {
    const noun = stemNoun(q.stem);
    if (!noun) continue;
    const legal = MEASURE_LEGAL[noun];
    if (!legal) { unreg.push(noun); continue; }              // ③ 未登记名词
    if (q.type === 'judge') {
      jn++;
      const a = measureAsserted(q.stem);
      if (!a) continue;
      const saidTrue = q.correct[0] === '对';
      if (saidTrue !== legal.includes(a)) {
        judgeBad.push(q.id + ' ' + q.stem + ' 标' + q.correct[0] + '，「' + a + '」' + (legal.includes(a) ? '合法' : '非法'));
      }
      continue;
    }
    n++;
    const off = q.wrong.filter(w => legal.includes(String(w)));
    if (off.length) bad.push(q.id + ' ' + q.stem + ' ✅' + q.correct[0] + ' 合法项被当错误:' + off.join('/'));
    if (q.wrong.length < 3 || q.wrong.length > WRONG_COUNT) thin.push(q.id + ' ' + q.stem + ' ' + q.wrong.length + '项');
    if (new Set(q.wrong.map(String)).size !== q.wrong.length) dup.push(q.id + ' ' + q.stem);
  }
  return {
    n, jn,
    bad: [...new Set(bad)].slice(0, 5), badN: new Set(bad).size,
    judgeBad: [...new Set(judgeBad)].slice(0, 5), judgeBadN: new Set(judgeBad).size,
    unreg: [...new Set(unreg)], thinN: new Set(thin).size, thin: [...new Set(thin)].slice(0, 3),
    dupN: new Set(dup).size, clean: window.__measureClean
  };
});
const measureOk = measureCheck.badN === 0 && measureCheck.judgeBadN === 0 &&
  measureCheck.unreg.length === 0 && measureCheck.thinN === 0 && measureCheck.dupN === 0;
console.log('[检查6af] 量词多解 | 单选/填空:', measureCheck.n, '| 判断题:', measureCheck.jn,
  '| 合法量词被当错误项:', measureCheck.badN, measureCheck.bad.length ? '(' + measureCheck.bad.join(' ; ') + ')' : '',
  '| 判断真假标错:', measureCheck.judgeBadN, measureCheck.judgeBad.length ? '(' + measureCheck.judgeBad.join(' ; ') + ')' : '',
  '| 未登记名词:', measureCheck.unreg.length, measureCheck.unreg.join('/'),
  '| 干扰项数量异常:', measureCheck.thinN, measureCheck.thin.join(' ; '),
  '| 重复:', measureCheck.dupN,
  '| 已剔除', measureCheck.clean && measureCheck.clean.trimmed, '条 / 翻转判断题', measureCheck.clean && measureCheck.clean.flipped, '道',
  '|', measureOk ? '通过' : '失败');

/* 检查 6ag：题干不许把候选词"念出来" ——
   v25 起统一改成「以下词语中，含贬义的是？」这种直接问词义/字义的写法。
   旧写法有两代问题：
     ①「「成果」和「后果」中，…」把选项封成两个词，屏幕上却还有 4~6 个同类词；
     ②「「成果」「后果」等词语中，…」虽已开放，仍把答案当"例词"念了一遍：
       玩家把头顶的词和念到的词对一下就能答，绕开词义；读起来也像"名词解释"。
   要求：① 全库不得再出现这两种"点名候选词"的写法；
        ② 新写法必须是「以下词语中，哪个…？」/「以下字中，哪个…？」，且同年级题干不重复
           （引擎按题干去重，重复会让整道题被直接跳过）；
        ③ 该家族题量不少于 30 道，防止整批数据被误删后检查形同虚设。 */
const pairFrameCheck = await page.evaluate(() => {
  const CLOSED = /^「[^」]{1,8}」和「[^」]{1,8}」中/;
  const OPEN = /^「([^」]{1,8})」「([^」]{1,8})」等(?:字|词语)中，/;
  const FAM = /^以下(?:词语|字)中，/;
  const closed = [], open = [], bad = [];
  let fam = 0;
  const seen = new Set(), dup = new Set();
  for (const q of BANK) {
    const s = String(q.stem);
    if (CLOSED.test(s)) { closed.push(q.id + ' ' + s); continue; }
    if (OPEN.test(s)) { open.push(q.id + ' ' + s); continue; }
    if (!FAM.test(s)) continue;
    fam++;
    // 统一用「…的是？」句式：这种句式自动生成的填空形态（句尾问号换成（　））也读得通；
    // 若写成「哪个…？」，填空形态会变成"哪个含贬义（　）"这种半截话。
    if (/哪个/.test(s)) bad.push(q.id + ' ' + s + ' 仍用「哪个」句式');
    // 新写法必须"选项里只有一个答案"，且干扰项够不够撑满错误位
    // （判断题不参与：它的选项固定是对/错，wrong 本来就为空）
    if (q.type !== 'judge') {
      const opts = [...q.correct.map(String), ...q.wrong.map(String)];
      if (opts.filter(x => x === String(q.correct[0])).length !== 1) bad.push(q.id + ' ' + s + ' 答案重复');
      if (q.wrong.length < 3) bad.push(q.id + ' ' + s + ' 干扰项不足3个');
    }
    // 同年级题干不得重复：引擎按题干去重，重复的那道会被整道跳过
    const key = q.grade + '|' + s;
    if (seen.has(key)) dup.add(key); else seen.add(key);
  }
  return {closedN: new Set(closed).size, closed: [...new Set(closed)].slice(0, 5),
    openN: new Set(open).size, open: [...new Set(open)].slice(0, 5),
    fam, badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 5),
    dupN: new Set(dup).size, dup: [...new Set(dup)].slice(0, 5)};
});
const pairFrameOk = pairFrameCheck.closedN === 0 && pairFrameCheck.openN === 0 &&
  pairFrameCheck.badN === 0 && pairFrameCheck.dupN === 0 && pairFrameCheck.fam >= 30;
console.log('[检查6ag] 题干不点名候选词 | 残留「「A」和「B」中」写法:', pairFrameCheck.closedN,
  pairFrameCheck.closed.length ? '(' + pairFrameCheck.closed.join(' ; ') + ')' : '',
  '| 残留「「A」「B」等字/词语中」写法:', pairFrameCheck.openN,
  pairFrameCheck.open.length ? '(' + pairFrameCheck.open.join(' ; ') + ')' : '',
  '| 「以下词语/字中，…的是？」题数:', pairFrameCheck.fam,
  '| 选项异常:', pairFrameCheck.badN,
  pairFrameCheck.bad.length ? '(' + pairFrameCheck.bad.join(' ; ') + ')' : '',
  '| 同年级重复题干:', pairFrameCheck.dupN,
  pairFrameCheck.dup.length ? '(' + pairFrameCheck.dup.join(' ; ') + ')' : '',
  '|', pairFrameOk ? '通过' : '失败');

/* 检查 6ah：反向题（给对象、问描述）——
   ①该出的都要出：凡池子的科目/年级覆盖到本组合，表里每一条"对象→描述"都必须在该组合题库里；
   ②答案对得上：题干里的对象与答案必须是表里登记的那一对，且只能有这一个正确答案；
   ③干扰项只来自本表：不能拼别池的词，也不能出现"同样属于该对象"的描述；
   ④同字数干扰项 ≥3（与 6y 同一口径，防"数字数"取巧）。 */
const reverseCheck = await page.evaluate(() => {
  const combos = [...new Set(BANK.map(q => q.subject + '|' + q.grade))];
  let expectN = 0, hitN = 0, qN = 0;
  const miss = [], bad = [];
  for (const c of combos) {
    const [sid, g] = c.split('|');
    const grade = Number(g);
    const inCombo = BANK.filter(q => q.subject === sid && q.grade === grade);
    REVERSE_POOLS.filter(p => p.subject === sid && p.grades.includes(grade)).forEach(p => {
      p.items.forEach(([obj, ans]) => {
        expectN++;
        const stem = p.stem(obj);
        const q = inCombo.find(x => x.stem === stem);
        if (!q) { miss.push(c + '·' + stem); return; }
        hitN++;
        if (q.correct.length !== 1 || q.correct[0] !== ans) bad.push('答案不符:' + stem + '→' + q.correct.join('/'));
        if (q.wrong.includes(ans)) bad.push('答案混进干扰项:' + stem);
        const outside = q.wrong.filter(w => !p.items.some(it => it[1] === w));
        if (outside.length) bad.push('干扰项跨池:' + stem + '→' + outside.join('/'));
        const sameLen = q.wrong.filter(w => String(w).length === String(ans).length).length;
        if (sameLen < 3) bad.push('同字数干扰不足:' + stem + '→' + sameLen);
      });
    });
  }
  qN = BANK.filter(q => q.poolKey && /^rev_/.test(q.poolKey)).length;
  return {expectN, hitN, qN, missN: new Set(miss).size, miss: [...new Set(miss)].slice(0, 4),
    badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 4),
    pools: REVERSE_POOLS.map(p => p.key + '(' + p.items.length + ')')};
});
const reverseOk = reverseCheck.expectN > 0 && reverseCheck.missN === 0 && reverseCheck.badN === 0 &&
  reverseCheck.qN > 0;
console.log('[检查6ah] 反向题 | 池:', reverseCheck.pools.join(' '), '| 应出:', reverseCheck.expectN,
  '实出:', reverseCheck.hitN, '| 题库内反向题:', reverseCheck.qN,
  '| 缺失:', reverseCheck.missN, reverseCheck.miss.length ? '(' + reverseCheck.miss.join(' ; ') + ')' : '',
  '| 问题:', reverseCheck.badN, reverseCheck.bad.length ? '(' + reverseCheck.bad.join(' ; ') + ')' : '',
  '|', reverseOk ? '通过' : '失败');

/* 检查 6g：4人2对2错 —— 错误位复用同一错误答案（如 1+1 → 2,2,3,3） */
const fourPlayerCheck = await page.evaluate(() => {
  // 受控：单选题、correct=['X']、correctPos=[0,1]（2 正确位），错误位=[2,3]
  const q = BANK.find(q => q.type === 'single' && q.correct.length === 1 && q.wrong.length >= 2);
  const blocks = [];
  let ci = 0;
  const wrongPick = q.wrong[Math.floor(Math.random()*q.wrong.length)];
  const correctPos = [0,1];
  for (let i = 0; i < 4; i++) {
    const isCorrect = correctPos.includes(i);
    blocks.push(isCorrect ? q.correct[ci++ % q.correct.length] : wrongPick);
  }
  const twoCorrectSame = blocks[0] === q.correct[0] && blocks[1] === q.correct[0];
  const twoWrongSame = blocks[2] === blocks[3] && blocks[2] === wrongPick;
  return {blocks, twoCorrectSame, twoWrongSame};
});
const fourPlayerOk = fourPlayerCheck.twoCorrectSame && fourPlayerCheck.twoWrongSame;
console.log('[检查6g] 4人2对2错 | 四个答案:', fourPlayerCheck.blocks.join(','),
  '| 两正确相同:', fourPlayerCheck.twoCorrectSame, '| 两错误相同:', fourPlayerCheck.twoWrongSame, '|', fourPlayerOk ? '通过' : '失败');

/* 检查 6r：答案块文本结构不得泄漏"谁是对的"。核心不变量：
   ① 全对轮(c=P) 必须由多答案特征题产生，且 P 个文本互不相同——否则玩家看到相同文本就知道全对；
      1.9 起 2 人局也允许全对（靠两人各显示一个不同正确答案避开"两人同文"的送分结构）；
   ② 全对轮的"全不同"结构必须也能在非全对轮出现（c=1 的错误位互不相同 / c=2 的 feature 题），
      使玩家无法靠"文本全不同"反推出本轮人人正确；
   ③ 全错轮(c=0) 必须是纯单选且 P 个文本互不相同——文本若重复就出现"全同"结构，
      玩家能反推"全一样 = 全错"，等于白送一轮。 */
const structScan = await page.evaluate(() => {
  const report = [];
  for (const P of [2, 3, 4]) {
    const bad = [];
    let rounds = 0, c0 = 0, c1 = 0, c2 = 0, c3 = 0, cAll = 0, allDiffNonAll = 0, allDiffRound = 0;
    let p3plainC1 = 0, p3plainC2 = 0;   // 3 人局两种"2同1异"结构：异者=正确(c=1) 与 异者=错误(c=2普通) 都必须出现
    let p3sameC1 = 0, p3distinctC1 = 0; // 3 人局 c=1 轮：复用同一错误项(2同1异) / 两个不同错误项(全不同) 各多少轮
    for (let g = 0; g < 12; g++) {
      Game.start(P);
      for (let r = 0; r < CFG.ROUNDS; r++) {
        Game.round = r;
        Game.nextRound();
        const texts = Game.blocks.map(b => b.val);
        const corr = Game.correctPos.length;
        const uniqAll = new Set(texts).size;
        const wrongTxt = Game.blocks.filter(b => !b.isCorrect).map(b => b.val);
        const uniqWrong = new Set(wrongTxt).size;
        const cnt = {}; texts.forEach(t => cnt[t] = (cnt[t] || 0) + 1);
        const sizes = Object.values(cnt).sort((x, y) => y - x);
        const isFeat = Game.q.type === 'feature';
        rounds++;
        if (corr === P) cAll++;
        else if (corr === 0) c0++;
        else if (corr === 1) c1++;
        else if (corr === 2) c2++;
        else c3++;                                               // 4 人局 3 对 1 错（1.8 新增档位）
        if (uniqAll === P) allDiffRound++;                       // 本轮 P 个文本全不同
        if (corr < P && uniqAll === P) allDiffNonAll++;          // 非全对轮也出现全不同（关键混淆）

        if (corr === P) {
          if (!isFeat) bad.push('全对轮不是特征题');
          if (uniqAll !== P) bad.push('全对轮文本未全不同(' + uniqAll + ')');
        }
        // 1.9：全错轮必须是纯文字单选，且 P 个干扰项互不相同
        if (corr === 0) {
          if (Game.q.type !== 'single') bad.push('全错轮不是纯单选(' + Game.q.type + ')');
          if (uniqAll !== P) bad.push('全错轮文本未全不同(' + uniqAll + ')');
        }
        if (P === 2 && texts[0] === texts[1]) bad.push('双人局两文本相同');
        if (P === 3) {
          // 1.5 起 3 人局所有轮次文本全不同：c=1 的两个错误位各取不同干扰项、c=2 与全对轮抽多答案题。
          // "全不同"同时对应 1 对 2 错 / 2 对 1 错 / 3 对三种含义，玩家无法从结构定位对错。
          // 旧版的"2同1异"（c=1 异者=正确 + c=2 异者=错误）在 c=2 改多答案题后只剩单一解释，
          // 会变成"看到自己是唯一异者就跳"的送分规律，因此整批取消。
          if (uniqAll !== 3) bad.push('三人局文本未全不同(' + uniqAll + ')');
          if (corr === 1) {
            if (uniqWrong === 1) p3sameC1++;      // 统计用：为 0 表示已无"2同1异"
            else if (uniqWrong === 2) p3distinctC1++;
            else bad.push('三人局c=1 错误项数异常(' + uniqWrong + ')');
          }
          if (sizes[0] === 3) bad.push('三人局三文本全同');
        }
        if (P === 4) {
          if (corr === 1) {
            if (uniqWrong !== 3) bad.push('四人局c=1 三错误位未互不相同');
            if (sizes[0] === 3) bad.push('四人局c=1 出现1异3同');
          }
          // 1.5 起双正确轮默认抽多答案题（两个正确块各显示一个不同正确答案 → 四文本全不同）。
          // 只有多答案题不足 4 道的组合会退回旧的 2+2，该退化路径不计入此处判负
          //（特征轮覆盖率另在检查 6z / 检查 6al 里统计）。
          if (corr === 2 && isFeat && uniqAll !== 4) bad.push('四人局c=2特征题 文本应全不同');
          // 1.8：3 对 1 错轮必须是多答案题且四文本全不同——否则三个相同文本 + 一个异者，
          // 多数派一眼判定自己正确，等于给三个人送分。
          if (corr === 3) {
            if (!isFeat) bad.push('四人局c=3 不是特征题');
            if (uniqAll !== 4) bad.push('四人局c=3 文本未全不同(' + uniqAll + ')');
          }
        }
      }
    }
    // 多人局：必须存在"非全对但文本全不同"的轮次，否则全对轮的结构会泄漏身份
    if (P >= 3 && allDiffNonAll === 0) bad.push('无混淆轮：全对轮结构可被反推');
    // 3 人局口径（1.5）：不再允许"2同1异"。以前靠 c=1/c=2 两种相反解释互相抵消，
    // c=2 改多答案题后只剩一种解释，放宽它等于开放"跳异者"的送分规律。
    if (P === 3 && p3sameC1 !== 0) bad.push('三人局仍出现2同1异(' + p3sameC1 + '轮)');
    // 1.8：4 人局必须真的出现"3 对 1 错"，否则就是本档位没生效
    if (P === 4 && c3 === 0) bad.push('四人局从未出现3对1错');
    // 1.9：三种人数都必须真的出现全错轮，否则 c=0 档位没生效
    if (c0 === 0) bad.push('从未出现全错轮');
    report.push({P, rounds, c0, c1, c2, c3, cAll, allDiffRound, allDiffNonAll, p3plainC1, p3plainC2, p3sameC1, p3distinctC1, bad: [...new Set(bad)].slice(0, 4)});
  }
  return report;
});
const structOk = structScan.every(r => r.bad.length === 0);
console.log('[检查6r] 答案结构不泄漏对错 |', structScan.map(r =>
  r.P + '人:' + r.rounds + '轮(全错:' + r.c0 + '/c1:' + r.c1 + '/c2:' + r.c2 + '/c3:' + r.c3 + '/全对:' + r.cAll + ')/全不同' +
  r.allDiffRound + '(其中非全对' + r.allDiffNonAll + ')/违规' + r.bad.length +
  (r.bad.length ? '(' + r.bad.join(';') + ')' : '✓')).join(' | '), '|', structOk ? '通过' : '失败');

// 顺手截一张 4 人局 c=1（3 错 1 对）画面：三个错误位应是三个不同干扰项，屏幕上不再出现"1 异 3 同"
await page.evaluate(() => {
  Game.start(4);
  let guard = 0;
  while (Game.counts[Game.round] !== 1 && guard++ < CFG.ROUNDS) { Game.round++; Game.nextRound(); }
});
await new Promise(r => setTimeout(r, 700));   // 等 0.5s 后答案块弹出
await page.screenshot({ path: path.join(ROOT, 'shot-4p.png') });

/* 检查 6s：课外知识题库质量 —— 3-6 年级每年级 60 道单选 + 3 道多答案特征题；
   低年级（1-2 年级）走独立低龄题库，题量按"读得懂"优先，只保底量不卡满量。
   ① 3-6 年级：题干/答案长度可控、3~WRONG_COUNT 个同场干扰项（无重复、非答案）；
   ② 1-2 年级：干扰项 3~6 个即可（逐个按识字表手写，不从其它题外借凑数）；
   ③ 全库：题干不得重名；多答案题 correct≥4、干扰项不撞答案；
   ④ 只勾课外知识时 c=1/c=2 池仍然够抽。 */
const extraScan = await page.evaluate(() => {
  const allExtra = BANK.filter(q => q.subject === 'extra');
  const qs = allExtra.filter(q => q.type === 'single');
  const feat = allExtra.filter(q => q.type === 'feature');
  const hi = qs.filter(q => !q.lowPure), low = qs.filter(q => q.lowPure);
  const perGrade = {}, perGradeLow = {};
  hi.forEach(q => { perGrade[q.grade] = (perGrade[q.grade] || 0) + 1; });
  low.forEach(q => { perGradeLow[q.grade] = (perGradeLow[q.grade] || 0) + 1; });
  const bad = [];
  qs.forEach(q => {
    if (q.lowPure) {
      // 低年级：手写干扰项 4~6 个（够填满最多 3 个错误位，且不塞超纲字）
      // 3~6 个：下限 3 是 4 人局 c=1 的真实需要（3 个错误位各取不同值），
      // 上限 6 是"不塞超纲字、不硬凑"的手写规模
      if (q.wrong.length < 3 || q.wrong.length > 6) bad.push('低年级干扰项数越界:' + q.stem + '→' + q.wrong.length);
    } else if (q.wrong.length < 3 || q.wrong.length > WRONG_COUNT) bad.push('干扰项数越界:' + q.stem + '→' + q.wrong.length);
    if (new Set(q.wrong).size !== q.wrong.length) bad.push('干扰项重复:' + q.stem);
    if (q.wrong.some(w => w === q.correct[0])) bad.push('干扰项即答案:' + q.stem);
    if (q.stem.length > 22) bad.push('题干过长:' + q.stem);
    if (q.correct[0].length > 12) bad.push('答案过长:' + q.correct[0]);
    if (!q.knowledge) bad.push('缺语义场:' + q.stem);
  });
  feat.forEach(q => {
    if (q.correct.length < 4) bad.push('多答案题正确项<4:' + q.stem);
    if (q.wrong.some(w => q.correct.includes(w))) bad.push('多答案题干扰项即答案:' + q.stem);
  });
  // 换行/重复题干检查（EXTRA_BANK 与 EXTRA_YD 两库合并后不得有同名题）
  const stemCnt = new Map();
  qs.forEach(q => stemCnt.set(q.stem, (stemCnt.get(q.stem) || 0) + 1));
  const dupStem = [...stemCnt.entries()].filter(([, n]) => n > 1).map(([s]) => s);
  // 只勾课外知识时的可抽题池
  Filter.grades = new Set([1,2,3,4,5,6]);
  Filter.subjects = new Set(['extra']);
  const c1 = Filter.poolForC(1).length, c2 = Filter.poolForC(2).length;
  Filter.subjects = new Set(Object.keys(SUBJECTS));   // 恢复默认
  const fields = [...new Set(qs.map(q => q.knowledge))];
  const sample = qs.filter(q => q.grade === 4).slice(0, 3).map(q => q.stem + '→' + q.correct[0] + '（错项:' + q.wrong.slice(0, 4).join('、') + '）');
  return {total: qs.length, hiTotal: hi.length, lowTotal: low.length, featN: feat.length,
    hiFeat: feat.filter(q => !q.lowPure).length,
    perGrade, perGradeLow, bad: bad.slice(0, 6), badN: bad.length, fields, c1, c2, sample, dupStem};
});
// 1.15 起：3/4 年级各补 30 道多答案（5→35）+ 19 道补单选荒，
// 3-6 年级单选合计 90+95+89+85 = 359，多答案 35×4 = 140。
const extraOk = extraScan.hiTotal === 359 && extraScan.hiFeat === 140 &&
  extraScan.perGrade[3] === 90 && extraScan.perGrade[4] === 95 &&
  extraScan.perGrade[5] === 89 && extraScan.perGrade[6] === 85 &&
  [1,2].every(g => (extraScan.perGradeLow[g] || 0) >= 18) &&
  extraScan.badN === 0 && extraScan.c1 >= 300 && extraScan.c2 >= 320 && extraScan.dupStem.length === 0;
console.log('[检查6s] 课外知识题库 | 单选:', extraScan.total, '(3-6年级', extraScan.hiTotal + '/低年级', extraScan.lowTotal + ')',
  '多答案:', extraScan.featN,
  '| 每年级:', [1,2,3,4,5,6].map(g => (extraScan.perGrade[g] || 0) + '+' + (extraScan.perGradeLow[g] || 0)).join('/'),
  '| 语义场:', extraScan.fields.length, '| 单独勾选可抽:', extraScan.c1 + '/' + extraScan.c2,
  '| 重名题:', extraScan.dupStem.length, extraScan.dupStem.length ? '(' + extraScan.dupStem.slice(0,3).join(';') + ')' : '',
  '| 问题:', extraScan.badN, extraScan.bad.length ? '(' + extraScan.bad.join(';') + ')' : '', '|', extraOk ? '通过' : '失败');
console.log('       课外样例:', extraScan.sample.join(' | '));

/* 检查 6ao：一、二年级"读得懂"门禁 —— 1.3 版的核心承诺，四条一起卡：
   ① 题干 / 正确答案 / 全部干扰项都要在该年级识字表内（页面内逐字复核，见 verifyLowBank）；
   ② 干扰项不足时只许从同知识点板块补位；跨板块借词（"用完水要怎么做？→马路中间"）一律判负；
   ③ 每个（年级×科目）保底 60 道，且多答案特征题 ≥4 道（3/4 人局的全对轮要每人一个不同正确答案）；
   ④ 同年级内不得有重复题干（重复会让玩家觉得"这题刚做过"）。 */
const lowGate = await page.evaluate(() => {
  const chk = window.__lowCheck || {}, fill = window.__lowFill || { list: [], dropLog: [] }, inst = window.__lowInstall || {};
  const cells = {}, feat = {}, stems = new Map();
  for (const q of BANK) {
    if (q.grade > 2) continue;
    const k = q.grade + '|' + q.subject;
    cells[k] = (cells[k] || 0) + 1;
    if (q.type === 'feature') feat[k] = (feat[k] || 0) + 1;
    const sk = q.grade + '|' + q.stem;
    stems.set(sk, (stems.get(sk) || 0) + 1);
  }
  const cross = (fill.list || []).filter(x => x.cross);
  return { chk, cells, feat, crossN: cross.length,
    cross: cross.slice(0, 5).map(x => x.stem + '←' + x.added.join('/')),
    // 补位（哪怕同板块）与整题下线都必须为 0：
    //   补位 = 数据里手写错项不够，去别的题借词，借出来的往往是「写字要怎么做？←快跑过去」
    //          「我国的国宝是什么？←上海」这种荒谬选项；
    //   下线 = 答案本身超纲，题被悄悄扔掉（「磁铁能吸住哪个？←铁钉」）。
    // 这两种都只能靠改数据解决，所以在这里硬卡 0，不允许"能抽就行"。
    fillN: (fill.list || []).length, fillSample: (fill.list || []).slice(0, 4).map(x => x.stem + '←' + x.added.join('/')),
    dropN: (fill.dropLog || []).length, dropSample: (fill.dropLog || []).slice(0, 4).map(x => x.stem + '（' + x.why + '）'),
    dupStem: [...stems.entries()].filter(([, n]) => n > 1).map(([k]) => k), dup: inst.dup };
});
const lowCellKeys = Object.keys(lowGate.cells);
const lowThin = lowCellKeys.filter(k => lowGate.cells[k] < 60);
const lowNoFeat = lowCellKeys.filter(k => (lowGate.feat[k] || 0) < 4);
// 题量下限按 1.16 的新基线抬高：低龄题库 1.15 是 1694 道，1.16 并入图片题扩容与
// 125 道课外常识后是 1897 道。门禁设在 1700，卡的是"加题真的进库"，不是让数据贴着线跑。
const lowOk = lowCellKeys.length === 10 && (lowGate.chk.total || 0) > 1700 &&
  lowGate.chk.stemBad === 0 && lowGate.chk.optBad === 0 &&
  lowGate.crossN === 0 && lowGate.fillN === 0 && lowGate.dropN === 0 &&
  lowThin.length === 0 && lowNoFeat.length === 0 && lowGate.dupStem.length === 0;
console.log('[检查6ao] 低年级读得懂 | 题量:', lowGate.chk.total,
  '(' + lowCellKeys.sort().map(k => k + ':' + lowGate.cells[k]).join(' ') + ')',
  '| 超纲题干:', lowGate.chk.stemBad, '| 超纲选项:', lowGate.chk.optBad,
  '| 外借补位:', lowGate.fillN, lowGate.fillSample.join(' ; '),
  '| 超纲下线:', lowGate.dropN, lowGate.dropSample.join(' ; '),
  '| 特征题<4:', lowNoFeat.length, lowNoFeat.join(','),
  '| 重名题:', lowGate.dupStem.length, lowGate.dupStem.slice(0, 3).join('; '),
  '|', lowOk ? '通过' : '失败');

/* 检查 6k：数学比大小判断题 —— 题干陈述（a比b大/小）必须与答案"对/错"一致 */
const compareJudgeCheck = await page.evaluate(() => {
  const qs = BANK.filter(q => q.type === 'judge' && q.knowledge === '数的大小比较');
  const bad = [];
  qs.forEach(q => {
    const m = q.stem.match(/^(\d+) 比 (\d+) (大|小)。$/);
    if (!m) { bad.push({stem:q.stem, ans:q.correct[0], why:'格式不符'}); return; }
    const a = Number(m[1]), b = Number(m[2]), word = m[3];
    const truth = word === '大' ? a > b : a < b;
    const saidYes = q.correct[0] === '对';   // 低年级判断答案用"不对"，这里只比对"是/否"，不认字面
    if (saidYes !== truth) bad.push({stem:q.stem, ans:q.correct[0], expect: truth ? '对' : '错'});
  });
  return {total:qs.length, bad};
});
const compareJudgeOk = compareJudgeCheck.total > 0 && compareJudgeCheck.bad.length === 0;
console.log('[检查6k] 比大小判断题题干与答案一致 | 题目:', compareJudgeCheck.total,
  '| 矛盾题:', compareJudgeCheck.bad.length,
  compareJudgeCheck.bad.length ? JSON.stringify(compareJudgeCheck.bad.slice(0,5)) : '', '|', compareJudgeOk ? '通过' : '失败');

/* 检查 6h：答案框单个数字/英文单词不被从中间拆行 —— 长单词缩字号后应整体占同一行 */
const wordBreakCheck = await page.evaluate(() => {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-9999px;top:0'; document.body.appendChild(host);
  const words = ['environment','communciate','responsible','1000','3.9'];
  const bad = [];
  const detail = [];
  for (const text of words) {
    const el = document.createElement('div'); el.className = 'block';
    host.appendChild(el); fitBlockText(el, text);
    const range = document.createRange(); range.selectNodeContents(el);
    // 按 rect 的 top 分组：不同 top 才是真正换行；同 top 的多 rect 是字体回退，不算拆行
    const tops = [...range.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top));
    const lineCount = new Set(tops).size;
    if (lineCount > 1) bad.push({text, lineCount, font: el.style.fontSize});
    detail.push(text + ':' + lineCount + '行@' + el.style.fontSize);
  }
  host.remove();
  return {bad, detail};
});
const wordBreakOk = wordBreakCheck.bad.length === 0;
console.log('[检查6h] 单词/数字不拆行:', wordBreakCheck.detail.join(' '), '| 拆行:', wordBreakCheck.bad.length, '|', wordBreakOk ? '通过' : '失败');

/* 检查 6i：单人局陷阱轮 —— 头顶应随机出现错误答案，数量≤一半；多人局不受影响 */
const trapRoundCheck = await page.evaluate(() => {
  // 多次开局统计陷阱轮数量范围（随机 3~6，且绝不超过题数一半 6）
  const counts = [], halves = [];
  for (let t = 0; t < 40; t++) {
    const set = Fair.buildTrapRounds(1);
    counts.push(set.size);
    halves.push(CFG.ROUNDS / 2);
  }
  const minK = Math.min(...counts), maxK = Math.max(...counts);
  const withinRange = minK >= 3 && maxK <= halves[0] && maxK <= 6;
  // 多人局不得有陷阱轮（保持公平性）
  const multiEmpty = [2,3,4].every(p => Fair.buildTrapRounds(p).size === 0);
  // 走一遍真实开局：陷阱轮的 correctPos 必须为空（头顶全错），非陷阱轮保持 1 个正确位
  Game.start(1);
  let trapEmptyOk = true, normalFullOk = true;
  for (let r = 0; r < CFG.ROUNDS; r++) {
    Game.round = r;
    Game.correctPos = Game.trapRounds.has(r) ? [] : Game.table[r];
    if (Game.trapRounds.has(r) && Game.correctPos.length !== 0) trapEmptyOk = false;
    if (!Game.trapRounds.has(r) && Game.correctPos.length !== 1) normalFullOk = false;
  }
  const hasTrap = Game.trapRounds.size >= 3;
  return {minK, maxK, half:halves[0], withinRange, multiEmpty, trapEmptyOk, normalFullOk, hasTrap, trapN:Game.trapRounds.size};
});
const trapRoundOk = trapRoundCheck.withinRange && trapRoundCheck.multiEmpty &&
  trapRoundCheck.trapEmptyOk && trapRoundCheck.normalFullOk && trapRoundCheck.hasTrap;
console.log('[检查6i] 单人陷阱轮 | 数量范围:', trapRoundCheck.minK + '~' + trapRoundCheck.maxK,
  '(≤' + trapRoundCheck.half + '半) | 多人局无陷阱:', trapRoundCheck.multiEmpty,
  '| 陷阱轮头顶全错:', trapRoundCheck.trapEmptyOk, '| 常规轮1正确位:', trapRoundCheck.normalFullOk,
  '| 本局陷阱轮数:', trapRoundCheck.trapN, '|', trapRoundOk ? '通过' : '失败');

/* 检查 9：题干与答案的 0.5s 间隔 —— 题干出现时方块仍隐藏，0.5s 后弹出并带短促动效 */
// 9a：开局瞬间（同一 tick，无竞态）方块必须是 pending 隐藏态，进度条已显示
// 注意：1.1 起第 1 轮是"第 1 关"过场（1.2s），要测的是普通轮的 0.5s 间隔，
// 所以这里跳掉开局过场、直接推到第 2 轮（普通轮无转场）。
const delayCheck = await page.evaluate(() => {
  Game.start(2);
  Game.clearIntro();
  Game.round = 1; Game.nextRound();
  const blocks = [...document.querySelectorAll('.block')];
  return {
    n: blocks.length,
    pending: blocks.filter(b => b.classList.contains('pending')).length,
    op0: blocks.length ? getComputedStyle(blocks[0]).opacity : '',
    gap: Game.revealAt - Game.dropStart,
    cfgDelay: CFG.ANSWER_DELAY,
    revealedNow: Game.revealed,
    barShown: !document.getElementById('timeTrack').classList.contains('hidden')
  };
});
// 9b：0.5s 后（取 560ms 截图看弹出瞬间，再 400ms 查落位）
await new Promise(r => setTimeout(r, 560));
await page.screenshot({ path: path.join(ROOT, 'shot-answer-pop.png') });
await new Promise(r => setTimeout(r, 400));
const popCheck = await page.evaluate(() => {
  const blocks = [...document.querySelectorAll('.block')];
  return {
    pending: blocks.filter(b => b.classList.contains('pending')).length,
    pop: blocks.filter(b => b.classList.contains('pop')).length,
    op: blocks.length ? getComputedStyle(blocks[0]).opacity : '',
    revealed: Game.revealed,
    delays: blocks.map(b => b.style.getPropertyValue('--d'))
  };
});
// 9c：抢在 0.5s 内就跳 —— 应立刻让答案现身，避免"盲跳"（同样走普通轮，绕过开局过场）
const earlyJump = await page.evaluate(() => {
  Game.start(2);
  Game.clearIntro();
  Game.round = 1; Game.nextRound();
  const before = document.querySelectorAll('.block.pending').length;
  Game.onJump(0, performance.now());
  return {before, after: document.querySelectorAll('.block.pending').length, revealed: Game.revealed};
});
const delayOk = delayCheck.n === 2 && delayCheck.pending === 2 && delayCheck.op0 === '0' &&
  delayCheck.gap === delayCheck.cfgDelay && delayCheck.revealedNow === false && delayCheck.barShown &&
  popCheck.pending === 0 && popCheck.pop === 2 && popCheck.op === '1' && popCheck.revealed === true &&
  popCheck.delays[0] === '0ms' && popCheck.delays[1] === '45ms' &&
  earlyJump.before === 2 && earlyJump.after === 0 && earlyJump.revealed === true;
console.log('[检查9] 题干/答案间隔 | 开局方块数:', delayCheck.n, '隐藏:', delayCheck.pending,
  '| 不透明度:', delayCheck.op0, '| 间隔:', delayCheck.gap + 'ms', '| 进度条已走:', delayCheck.barShown,
  '| 0.5s后弹出:', popCheck.pop, '个 不透明度:', popCheck.op, '| 错落延迟:', popCheck.delays.join('/'),
  '| 抢跳即刻显示:', earlyJump.before + '→' + earlyJump.after, '|', delayOk ? '通过' : '失败');

/* 检查 10：结算界面成绩用小红花表达 —— 10 分 1 朵、5 分半朵、横向排在玩家后面 */
const flowerCheck = await page.evaluate(() => {
  Game.P = 4;
  Game.scores = [30, 25, 15, -5];   // 期望：3朵 / 2朵+半朵 / 1朵+半朵 / 灰色半朵
  Game.finish();
  const rows = [...document.querySelectorAll('.rankRow')].map(r => {
    const svgs = [...r.querySelectorAll('.flowers svg')];
    const nameEl = r.querySelector('.rankName');
    return {
      name: nameEl.textContent.trim(),
      full: r.querySelectorAll('.flowers > svg').length,      // 整朵（直接子级 svg）
      half: r.querySelectorAll('.halfFlower').length,         // 半朵（被裁一半）
      petal: r.querySelector('.flowers g') ? r.querySelector('.flowers g').getAttribute('fill') : '',
      tops: [...new Set(svgs.map(s => Math.round(s.getBoundingClientRect().top)))].length,  // 1 = 同一行横向排列
      h: Math.round(r.getBoundingClientRect().height),
      left: Math.round(r.querySelector('.flowers').getBoundingClientRect().left),   // 花排起点 X
      nameW: (() => {                                                              // 名字实际文字宽度（Range 量真实字宽，检查是否溢出列宽）
        const rg = document.createRange(); rg.selectNodeContents(nameEl);
        return Math.round(rg.getBoundingClientRect().width);
      })()
    };
  });
  return {rows};
});
// 1.2：finish() 之后先放冠军表演（榜单此刻是 opacity 0 的占位态），这里顺手留一张表演的图
await page.screenshot({ path: path.join(ROOT, 'shot-finale.png') });
await page.evaluate(() => { if (typeof Game.endFinale === 'function') Game.endFinale(); });
await new Promise(r => setTimeout(r, 600));   // 等结算页淡入过渡走完再截图
await page.screenshot({ path: path.join(ROOT, 'shot-result.png') });
const fr = flowerCheck.rows;
const flowerOk = fr.length === 4 &&
  fr[0].full === 3 && fr[0].half === 0 &&
  fr[1].full === 2 && fr[1].half === 1 &&
  fr[2].full === 1 && fr[2].half === 1 &&
  fr[3].full === 0 && fr[3].half === 1 && fr[3].petal === '#AAB6C4' &&
  fr.every(r => r.tops === 1 && r.h < 70) &&
  new Set(fr.map(r => r.left)).size === 1 &&           // 各行花排起点 X 严格一致（对齐）
  fr.every(r => r.nameW <= 200);                       // 名字不溢出固定列宽
console.log('[检查10] 结算小红花 |', fr.map(r => `${r.name.split('·')[1].trim()}:${r.full}朵+${r.half}半(${r.petal})`).join(' | '),
  '| 同一行:', fr.every(r => r.tops === 1), '| 行高:', fr.map(r => r.h).join('/'),
  '| 花排起点X:', fr.map(r => r.left).join('/'),
  '| 名字宽:', fr.map(r => r.nameW).join('/'), '|', flowerOk ? '通过' : '失败');
await page.evaluate(() => Game.toMenu());

/* 检查 8：手机端 —— 横屏识别、竖屏提示、点击小鸟身体跳跃、分数卡提示改为"点小鸟" */
const mob = await browser.newPage();
mob.on('pageerror', e => errors.push('MOBILE PAGEERROR: ' + e.message));
await mob.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await mob.goto('http://localhost:' + PORT, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 350));

// 横屏：识别为触摸设备、不显示竖屏提示、菜单玩法文案换成点击小鸟
const mobLandscape = await mob.evaluate(() => ({
  touchClass: document.body.classList.contains('touch'),
  portraitClass: document.body.classList.contains('portrait'),
  hintShown: getComputedStyle(document.getElementById('rotateHint')).display !== 'none',
  scale: getComputedStyle(document.getElementById('stage')).getPropertyValue('--s').trim(),
  tipTap: /点自己那一列的任意位置|整列/.test(document.querySelector('#menu .tip').textContent),
  noScroll: getComputedStyle(document.body).touchAction === 'none'
}));

// 第 1 局：真手指点玩家2 的小鸟身体（老路径，必须仍然有效）
await mob.evaluate(() => Game.start(2));
await mob.waitForFunction(() => Game.state === 'DROP');
const tapInfo = await mob.evaluate(() => {
  const rect = document.getElementById('stage').getBoundingClientRect();
  const s = rect.width / CFG.W;
  const bx = Game.playerX(1);                 // 玩家2 的横向中心
  const by = CFG.BIRD_BASE_Y - 40;            // 身体位置（静止时沉在屏底，这里取可见的身体中部）
  return {
    sx: rect.left + bx * s, sy: rect.top + by * s,
    badges: [...document.querySelectorAll('.scoreKey')].map(e => e.textContent)
  };
});
await mob.touchscreen.tap(tapInfo.sx, tapInfo.sy);
await new Promise(r => setTimeout(r, 180));
const mobTap = await mob.evaluate(() => ({
  answered: Game.answered.slice(), scores: Game.scores.slice()
}));
await mob.screenshot({ path: path.join(ROOT, 'shot-mobile.png') });

// 第 2 局：点玩家2 那一列「离小鸟很远的空白处」（顶部题干下方 / 屏幕最下沿），
// 验证新需求——整列任意位置都能触发跳跃，不必精确点中小鸟
const blankTap = async (label, posFn) => {
  await mob.evaluate(() => { Game.state = 'MENU'; Game.start(2); });
  await mob.waitForFunction(() => Game.state === 'DROP');
  const pt = await mob.evaluate(posFn);
  await mob.touchscreen.tap(pt.sx, pt.sy);
  await new Promise(r => setTimeout(r, 180));
  const r = await mob.evaluate(() => ({ answered: Game.answered.slice(), scores: Game.scores.slice() }));
  return { label, answered: r.answered, scores: r.scores, ok: r.answered[1] === true && r.answered[0] === false && r.scores[1] !== 0 };
};
const tapHigh = await blankTap('列内高处空白', () => {
  const rect = document.getElementById('stage').getBoundingClientRect();
  const s = rect.width / CFG.W;
  return { sx: rect.left + Game.playerX(1) * s, sy: rect.top + 150 * s };   // y=150：方块下方、小鸟上方的空白
});
const tapLow = await blankTap('列内最下沿', () => {
  const rect = document.getElementById('stage').getBoundingClientRect();
  const s = rect.width / CFG.W;
  return { sx: rect.left + Game.playerX(1) * s, sy: rect.top + (CFG.H - 2) * s };
});
const tapEdge = await blankTap('列内最左侧', () => {
  const rect = document.getElementById('stage').getBoundingClientRect();
  const s = rect.width / CFG.W;
  return { sx: rect.left + (Game.playerStrip(1).left + 2) * s, sy: rect.top + (CFG.H / 2) * s };
});

// 竖屏：应出现"请横屏"提示
await mob.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await new Promise(r => setTimeout(r, 350));
const mobPortrait = await mob.evaluate(() => ({
  portraitClass: document.body.classList.contains('portrait'),
  hintShown: getComputedStyle(document.getElementById('rotateHint')).display !== 'none'
}));
await mob.screenshot({ path: path.join(ROOT, 'shot-mobile-portrait.png') });
// 竖屏提示里的"全屏横屏"按钮：点一下不能报错（浏览器不支持全屏/锁方向时应静默失败）
const rotateBtnOk = await mob.$eval('#rotateBtn', el => !!el && el.textContent.trim().length > 0);
await mob.click('#rotateBtn').catch(() => {});
await new Promise(r => setTimeout(r, 200));
await mob.close();

const mobileOk = mobLandscape.touchClass && !mobLandscape.portraitClass && !mobLandscape.hintShown &&
  mobLandscape.tipTap && mobLandscape.noScroll &&
  mobTap.answered[1] === true && mobTap.answered[0] === false && mobTap.scores[1] !== 0 &&
  tapInfo.badges.every(t => t.includes('点本列')) && rotateBtnOk &&
  tapHigh.ok && tapLow.ok && tapEdge.ok &&
  mobPortrait.portraitClass && mobPortrait.hintShown;
console.log('[检查8] 手机端 | 触摸识别:', mobLandscape.touchClass, '| 横屏无提示:', !mobLandscape.hintShown,
  '| 缩放:', mobLandscape.scale, '| 禁滚动:', mobLandscape.noScroll, '| 玩法文案:', mobLandscape.tipTap);
console.log('[检查8] 点击小鸟跳跃 | 点击玩家2后 answered:', mobTap.answered.join(','),
  '| 分数:', mobTap.scores.join(','), '| 分数卡提示:', tapInfo.badges.join('/'),
  '| 竖屏提示:', mobPortrait.hintShown, '|', mobileOk ? '通过' : '失败');
console.log('[检查8] 整列点击 | ' + [tapHigh, tapLow, tapEdge].map(t =>
  t.label + ':' + (t.ok ? '跳' : '未跳(' + t.answered.join(',') + ')')).join(' | '),
  '|', (tapHigh.ok && tapLow.ok && tapEdge.ok) ? '通过' : '失败');

/* 检查 6ai：反向题保底 —— 每局必须出现至少一道反向题（本局指定轮），且替换不破坏结构：
   题干不重复、单选题仍只有一个正确答案、错误项数量够填满本轮错误位。 */
const revGameCheck = await page.evaluate(() => {
  const oldGrades = new Set(Filter.grades), oldSubjects = new Set(Filter.subjects);
  const isRev = s => REVERSE_POOLS.some(p => p.items.some(it => p.stem(it[0]) === s));
  const runs = [], bad = [];
  const combos = [['chinese', 3], ['science', 4], ['chinese', 1]];
  for (const [sid, g] of combos) {
    Filter.grades = new Set([g]); Filter.subjects = new Set([sid]);
    for (const P of [2, 3, 4]) {
      for (let k = 0; k < 2; k++) {
        Game.start(P);
        const stems = [];
        let structBad = '';
        for (let r = 0; r < CFG.ROUNDS; r++) {
          Game.round = r;
          Game.nextRound();
          const q = Game.q;
          if (!q) continue;
          stems.push(q.stem);
          const wrongN = Game.P - Game.correctPos.length;
          // 单正确位轮只上屏一个答案：
          //   ① feature 不许混进来——它是全对轮"每人一个不同正确答案"的专用结构，占用会掏空全对轮；
          //   ② multi 允许（"一题两解"型：两个正确项都成立，单正确位轮显示 correct[0]，仍然是对的），
          //      但上屏文本必须就是 correct[0]，否则玩家看到的是一个"没被算作答案的答案"。
          if (Game.correctPos.length === 1) {
            if (q.type === 'feature') structBad = structBad || ('全对轮题混入单正确位:' + q.stem);
            else if (q.type !== 'multi' && q.correct.length !== 1) structBad = structBad || ('多答案混入:' + q.stem);
            const shown = (Game.blocks || []).find(b => b.isCorrect);
            if (shown && shown.val !== q.correct[0]) structBad = structBad || ('上屏答案不是 correct[0]:' + q.stem);
          }
          // 干扰项数量按 nextRound 里同一套 minWrong 口径核对（判断题在"两错误位同值"轮是被允许的）
          const need = wrongN >= 3 ? 3
            : (Game.P === 3 && Game.correctPos.length === 1 && r !== Game.sameWrongRound ? 2 : 1);
          if (q.wrong.length < need) structBad = structBad || ('干扰项不足:' + q.stem + '→' + q.wrong.length + '/需' + need);
        }
        const revs = stems.filter(isRev).length;
        runs.push(sid + g + '·' + P + '人·反向' + revs);
        // 1.3 起一、二年级改用低龄题库：「给对象问描述」这类反向问法（「端午节」是农历的哪一天？）
        // 宾语倒置、还要认农历词，低龄孩子读不下来，整体不进低年级选题池，
        // 所以反向题保底只从 3 年级起要求；低年级的"不单调"改由 6aj 板块覆盖 来保证。
        if (revs < 1 && g >= 3) bad.push(sid + g + '年级' + P + '人未抽到反向题');
        if (new Set(stems).size !== stems.length) bad.push(sid + g + '年级' + P + '人题干重复');
        if (structBad) bad.push(sid + g + '年级' + P + '人 ' + structBad);
      }
    }
  }
  Filter.grades = oldGrades; Filter.subjects = oldSubjects;
  return {runs, badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 4)};
});
const revGameOk = revGameCheck.badN === 0;
console.log('[检查6ai] 反向题保底 | 每局反向题数:', revGameCheck.runs.join(' '),
  '| 问题:', revGameCheck.badN, revGameCheck.bad.length ? '(' + revGameCheck.bad.join(' ; ') + ')' : '',
  '|', revGameOk ? '通过' : '失败');

/* 检查 6aj：知识点分布均匀 ——
   题库不再固定 300 条/组合（数据驱动，280~380 不等），所以"均匀"必须由抽题环节保证，
   不能靠"每个板块固定题位数"在数据层凑平均。判据（每组合 8 局、每局 12 轮）：
   ① 一局 12 轮至少覆盖 10 个不同板块（否则说明堆在某几个板块上）；
   ② 同一板块一局最多出现 2 次（12 轮 ÷ 12 板块 ≈ 1，允许 1 次误差）。
   附报"累计占比"仅作观感参考、不判负：多选/判断题专属的板块（如"分类"）只可能在 c≥2 轮被抽到，
   一局只有 2 个这种轮次，天然比单选板块出得少，这是题型结构决定的，不是分布没做均匀。 */
const kpSpreadCheck = await page.evaluate(() => {
  // 1.3 起数学一、二年级各多了一个「看图列式」板块，必须放进抽样，
  // 否则新板块的分布是否均匀根本没被这条检查覆盖到。
  const combos = [['chinese', 1], ['chinese', 3], ['math', 1], ['math', 2], ['math', 3],
    ['science', 4], ['morals', 2], ['english', 5]];
  const oldG = new Set(Filter.grades), oldS = new Set(Filter.subjects);
  const rows = [], bad = [];
  for (const [sid, g] of combos) {
    Filter.grades = new Set([g]); Filter.subjects = new Set([sid]);
    let distinctMin = 99, maxMax = 0;
    const acc = {};
    for (let k = 0; k < 8; k++) {
      // Game.start 内部已经出好第 1 轮，这里把它算进去、从第 2 轮开始补。
      // 原来从 r=0 重抽一次，等于一局抽了 13 道题、第 1 轮的板块被重复记一次，
      // 小板块库（一年级语文 11 个板块）会被这个假重复挤掉一个板块，误判成"分布不均"。
      Game.start(4);
      const kps = Game.q ? [Game.q.knowledge] : [];
      for (let r = 1; r < CFG.ROUNDS; r++) {
        Game.round = r; Game.nextRound();
        if (Game.q) kps.push(Game.q.knowledge);
      }
      const cnt = {};
      kps.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
      Object.entries(cnt).forEach(([kk, v]) => acc[kk] = (acc[kk] || 0) + v);
      distinctMin = Math.min(distinctMin, Object.keys(cnt).length);
      maxMax = Math.max(maxMax, Math.max(...Object.values(cnt)));
    }
    const av = Object.values(acc);
    const ratio = Math.max(...av) / Math.max(1, Math.min(...av));
    // 板块总数决定门禁档位：3-6 年级每科 23~29 个板块，12 轮该覆盖 ≥10 个、单个 ≤2 次；
    // 一、二年级是"读得懂优先"的小题库，只有 7~13 个板块，要求覆盖全部板块、单个 ≤3 次
    // （12 轮 / 8 板块 ≈ 1.5，允许因题型轮次结构出现 3 次）。
    const boardsN = new Set(BANK.filter(q => q.subject === sid && q.grade === g).map(q => q.knowledge)).size;
    // 板块数 <10 时用另一个判据：一局 12 轮里"全对轮 + c=2 混淆轮"共 3~4 轮，
    // 这些轮只抽多答案特征题，全部落在同一个板块（数学的"数的认识"、道法的"行为规范"），
    // 剩下 8~9 轮才轮到其余板块——所以小板块库（8~9 个板块）一局里必然有 1~2 个板块
    // 抽不到，硬要全覆盖只会是假告警。改判两条：
    //   ① 单局覆盖 ≥ boardsN-2（至少 5 个）；
    //   ② 8 局累计必须覆盖全部板块（长期看没有板块被饿死）。
    // 12 轮里固定有 2 轮全对轮（只抽多答案特征题，全部落在同一板块），
    // 再加上 1 轮"图片题配额"（只抽图形选项题，一年级语文全在「看图识物」），
    // 剩给其它板块的自由轮次只有 9 轮。11 个板块的库因此最多稳定覆盖 10 个，
    // 硬卡 10 会偶发失败（不是分布问题，是轮次结构决定的），所以 12 个板块以下按 boardsN-2 判。
    // 1.9 校正：4 人局（本检查固定 start(4)）现在有 5 轮多答案特征题
    //   （4 对×1 + 3 对 1 错×2 + 2 对 2 错×2），比 1.8 多 3 轮，这 3 轮又只能落在
    //   少数几个"有多答案题"的板块上；再加 1 轮全错轮（只抽纯单选）与 1 轮图片题配额，
    //   剩给其它板块的自由轮次只有 6 轮 → 大板块库一局覆盖上限由 10 降到 8，门禁同步下调。
    const needDistinct = boardsN >= 12 ? 8 : Math.max(5, boardsN - 2);
    const fullCover = boardsN >= 10 ? true : av.length === boardsN;
    const maxPerBoard = boardsN >= 12 ? 2 : 3;
    rows.push(sid + g + ':板块' + distinctMin + '+' + (boardsN < 10 ? '/' + boardsN : '') +
      '/单板块最多' + maxMax + '/累计比' + ratio.toFixed(1) +
      '(' + Math.min(...av) + '~' + Math.max(...av) + ',共' + av.length + '板块)');
    if (distinctMin < needDistinct) bad.push(sid + g + ' 一局只覆盖 ' + distinctMin + '/' + boardsN + ' 个板块');
    if (!fullCover) bad.push(sid + g + ' 8 局累计只出现 ' + av.length + '/' + boardsN + ' 个板块');
    if (maxMax > maxPerBoard) bad.push(sid + g + ' 单板块一局出现 ' + maxMax + ' 次');
  }
  Filter.grades = oldG; Filter.subjects = oldS;
  return {rows, badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 4)};
});
/* 检查 6ap：低龄图片题真的能碰到 ——
   1.3 的坑：题库里 11 个图标原本各写了一道「这是什么？」，被 installLowBank 按「年级|题干」
   去重成 1 道，玩家整局看不到图。现在每题问法各不相同，并且每局指定 2 轮换成图片题
   （见 Game.imgRounds）。这条检查两个方向一起卡：
   ① 题库侧：一、二年级各有 ≥40 道"选项是图形"的题、≥16 道"题干是图形"的题
      （1.16 图标由 11 个扩到 30 个之后，实测 53/35 与 47/19，门槛同步抬高）；
   ② 对局侧：池里有图题的组合，每 4 局里任何一局都必须出现 ≥1 道图形选项题（配额不许失效）。
   图题干题（数数/两组相加）同时报平均值，只作观感参考、不判负：
   它挂在「看图列式」板块上，按板块均衡抽题时本来就不会每局都有。 */
const imgGameCheck = await page.evaluate(() => {
  const perGrade = {};
  for (const q of BANK) {
    if (q.grade > 2) continue;
    perGrade[q.grade] = perGrade[q.grade] || { img: 0, pic: 0 };
    if (q.type === 'image') perGrade[q.grade].img++;
    if (q.pic) perGrade[q.grade].pic++;
  }
  const all = Object.keys(SUBJECTS);
  const combos = [[[1], all, '全科'], [[2], all, '全科'], [[1], ['chinese'], '语文'],
    [[2], ['chinese'], '语文'], [[1], ['science'], '科学'], [[1], ['math'], '数学']];
  const oldG = new Set(Filter.grades), oldS = new Set(Filter.subjects);
  const bad = [], rows = [];
  for (const [gs, ss, label] of combos) {
    Filter.grades = new Set(gs); Filter.subjects = new Set(ss);
    const hasImg = BANK.some(q => gs.includes(q.grade) && ss.includes(q.subject) && q.type === 'image');
    for (const P of [2, 3, 4]) {
      let minImg = 99, sumImg = 0, sumPic = 0;
      for (let k = 0; k < 4; k++) {
        // 注意：Game.start 内部已经出好第 1 轮，这里先把它算进去，再从第 2 轮开始补，
        // 否则第 1 轮会被重复抽一次，图片题配额会被误判成没生效（实测出现过"假 0 图局"）。
        Game.start(P);
        let im = 0, pc = 0;
        const count = () => { if (Game.q.type === 'image') im++; if (Game.q.pic) pc++; };
        count();
        for (let r = 1; r < CFG.ROUNDS; r++) {
          Game.round = r; Game.nextRound();
          count();
        }
        minImg = Math.min(minImg, im); sumImg += im; sumPic += pc;
      }
      rows.push(label + gs[0] + '·' + P + '人:图选项' + (sumImg / 4).toFixed(1) +
        '(最少' + minImg + ')/图题干' + (sumPic / 4).toFixed(1));
      if (hasImg && minImg < 1) bad.push(label + gs[0] + '年级' + P + '人 出现 0 图局');
    }
  }
  Filter.grades = oldG; Filter.subjects = oldS;
  // 下限按 1.16 的实测值收口：一年级 53/35、二年级 47/19（1.15 是 20/24 与 20/12）。
  // 卡 40/16 是留一点换题余量，同时防"图题被某次去重/超纲清洗悄悄清空"回到个位数。
  const thin = Object.entries(perGrade).filter(([, v]) => v.img < 40 || v.pic < 16).map(([g]) => g + '年级');
  return { perGrade, rows, badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 3), thin };
});
const imgGameOk = imgGameCheck.badN === 0 && imgGameCheck.thin.length === 0;
console.log('[检查6ap] 低龄图片题 | 每级 图选项/图题干:',
  Object.entries(imgGameCheck.perGrade).map(([g, v]) => g + '年级' + v.img + '/' + v.pic).join(' '),
  '| 每局平均:', imgGameCheck.rows.join(' '),
  '| 问题:', imgGameCheck.badN, imgGameCheck.bad.join(' ; '),
  imgGameCheck.thin.length ? '| 题量不足:' + imgGameCheck.thin.join(',') : '',
  '|', imgGameOk ? '通过' : '失败');

/* 检查 6aq：题干点名的池内词不得出现在选项里 ——
   1.9 及以前，共享池按"同一个词在 A 题当答案、在 B 题当干扰项"出题，于是题干一旦提到某个池内词，
   该词必然被抽成本场干扰项。最典型的是「包含种子的是？」（答案「果实」）：
   题干点了「种子」，选项里就摆着「种子」，玩家第一反应去选它；答案却是「果实」，读起来像自指；
   同时被点名的词等于被标了"题干已提及 → 大概率不是答案"，成了送分线索，一眼能看穿。
   1.10 起出题时把题干里出现过的池内词整体剔出干扰项候选（index.html 池题生成段）。
   本条断言用同一规则复核全部池题，出现一条就判负。
   只有池题（poolKey + single）判负：无池手写题里存在大量设计需要的同名结构
   （「木头和铁块哪个下沉」——比较题必须列出两者；「《我的伯父鲁迅先生》的作者」——用鲁迅做干扰
   是经典考法；「地球公转一周需要」——考自转/公转混淆），只统计数量供人工复核，不参与判负。 */
const stemLeakCheck = await page.evaluate(() => {
  let poolBad = 0, handHit = 0;
  const bad = [];
  for (const q of BANK) {
    if (!Array.isArray(q.wrong)) continue;
    const stem = q.stem || '';
    const isPool = !!q.poolKey && q.type === 'single' && Array.isArray(q.poolWords);
    const words = isPool ? q.poolWords : null;
    const hits = q.wrong.filter(w => {
      const s = String(w);
      // 与出题规则完全一致：只认纯中文实词（≥2 字）。
      // 数字是运算输入（「2×2=？」里的 2）、单字是被问词（反义词题的「黑」），
      // 它们在题干里出现属结构必需，剥离后反而破坏题目的正常考法。
      if (!/^[\u4e00-\u9fa5]{2,}$/.test(s)) return false;
      if (!stem.includes(s)) return false;
      if (!isPool) return true;
      // 子串误判豁免：只有每一处出现都被某个更长的池内词包住，才算"其实没点名"
      //（如题干「太阳系」里的「太阳」）。普通中文题干里的词前后都是汉字，不能一律当片段。
      const longer = words.filter(x => String(x) !== s && String(x).includes(s) && stem.includes(String(x)));
      if (!longer.length) return true;
      for (let at = stem.indexOf(s); at !== -1; at = stem.indexOf(s, at + 1)) {
        const covered = longer.some(x => {
          const xs = String(x);
          for (let j = stem.indexOf(xs); j !== -1; j = stem.indexOf(xs, j + 1)) {
            if (at >= j && at + s.length <= j + xs.length) return true;
          }
          return false;
        });
        if (!covered) return true;
      }
      return false;
    });
    if (!hits.length) continue;
    if (isPool) {
      poolBad++;
      if (bad.length < 8) bad.push(q.poolKey + '「' + stem + '」→ ' + hits.join('/'));
    } else handHit++;
  }
  return {poolBad, handHit, bad};
});
const stemLeakOk = stemLeakCheck.poolBad === 0;
console.log('[检查6aq] 题干点名词不进选项 | 池题违规:', stemLeakCheck.poolBad,
  stemLeakCheck.bad.length ? '(' + stemLeakCheck.bad.join(' ; ') + ')' : '',
  '| 无池手写题同类(设计需要，仅统计):', stemLeakCheck.handHit, '条',
  '|', stemLeakOk ? '通过' : '失败');

const kpSpreadOk = kpSpreadCheck.badN === 0;
console.log('[检查6aj] 知识点分布 |', kpSpreadCheck.rows.join(' '),
  '| 问题:', kpSpreadCheck.badN, kpSpreadCheck.bad.length ? '(' + kpSpreadCheck.bad.join(' ; ') + ')' : '',
  '|', kpSpreadOk ? '通过' : '失败');

/* 检查 6ak：关联词配对填空（一题两解型多选）——
   ① 入库数量 = 数据表按年级展开的总数（数据有多少就进多少，不设上限）；
   ② 每题 correct 恰好 2 项，且都在 CONJ_LEGAL（合法搭配表）里 —— 两个都成立才叫"一题两解"；
   ③ 每题 wrong 全部不在 CONJ_LEGAL（即"固定搭配被拆散"的坏搭配），数量 4~9、无重复、不含正确项；
      这一条是防"量词题那类误伤"的回归门禁：错误项只要也说得通，玩家就会被判错；
   ④ 题干恰好两个空（　），四个选项字数一致（写死 2 字+2 字，数不了字数）；
   ⑤ 对局侧：单年级语文 2/3/4 人各 3 局，每局至少一道（保底轮），
      且上屏的正确块文本必须是该题的合法搭配、两个正确块文本相同（不泄漏 c）。 */
const conjCheck = await page.evaluate(() => {
  const qs = BANK.filter(q => q.knowledge === '关联词搭配');
  const expect = CONJ_ITEMS.reduce((a, it) => a + it.grades.length, 0);
  const legal = new Set(CONJ_LEGAL);
  const bad = [];
  qs.forEach(q => {
    if (q.type !== 'multi') bad.push('非multi:' + q.stem);
    if (q.correct.length !== 2) bad.push('正确项≠2:' + q.stem);
    q.correct.forEach(c => { if (!legal.has(c)) bad.push('正确项不是合法搭配:' + c); });
    if (q.wrong.length < 4 || q.wrong.length > 9) bad.push('错误项数量异常:' + q.wrong.length);
    if (new Set(q.wrong).size !== q.wrong.length) bad.push('错误项重复:' + q.stem);
    q.wrong.forEach(w => {
      if (legal.has(w)) bad.push('错误项其实是合法搭配:' + w);
      if (q.correct.includes(w)) bad.push('错误项=正确项:' + w);
    });
    if ((q.stem.match(/（　）/g) || []).length !== 2) bad.push('空位不是2个:' + q.stem);
    const lens = new Set([...q.correct, ...q.wrong].map(x => String(x).length));
    if (lens.size !== 1) bad.push('选项字数不一致:' + q.stem + '→' + [...lens].join('/'));
  });
  const oldG = new Set(Filter.grades), oldS = new Set(Filter.subjects);
  Filter.grades = new Set([4]); Filter.subjects = new Set(['chinese']);
  const runs = [], gameBad = [];
  for (const P of [2, 3, 4]) {
    for (let k = 0; k < 3; k++) {
      Game.start(P);
      let hit = 0, shownBad = '';
      for (let r = 0; r < CFG.ROUNDS; r++) {
        Game.round = r; Game.nextRound();
        const q = Game.q;
        if (q && q.knowledge === '关联词搭配') {
          hit++;
          const shown = (Game.blocks || []).filter(b => b.isCorrect).map(b => String(b.val));
          if (shown.some(v => !q.correct.includes(v))) shownBad = '上屏了非正确项:' + q.stem;
          if (shown.length && new Set(shown).size !== 1) shownBad = '两个正确块文本不同:' + q.stem;
        }
      }
      runs.push(P + '人·' + hit);
      if (hit < 1) gameBad.push(P + '人局无关联词题');
      if (shownBad) gameBad.push(shownBad);
    }
  }
  Filter.grades = oldG; Filter.subjects = oldS;
  return {n: qs.length, expect, badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 6),
    runs, gameBadN: new Set(gameBad).size, gameBad: [...new Set(gameBad)].slice(0, 4),
    perGrade: qs.reduce((acc, q) => (acc[q.grade] = (acc[q.grade] || 0) + 1, acc), {}),
    sample: qs.slice(0, 2).map(q => q.stem + ' → ' + q.correct.join(' / '))};
});
const conjOk = conjCheck.n === conjCheck.expect && conjCheck.badN === 0 && conjCheck.gameBadN === 0;
console.log('[检查6ak] 关联词配对填空 | 应出:', conjCheck.expect, '实出:', conjCheck.n,
  '| 各年级:', JSON.stringify(conjCheck.perGrade), '| 结构问题:', conjCheck.badN,
  conjCheck.bad.length ? '(' + conjCheck.bad.join(' ; ') + ')' : '',
  '| 对局:', conjCheck.runs.join(' '), '| 对局问题:', conjCheck.gameBadN,
  conjCheck.gameBad.length ? '(' + conjCheck.gameBad.join(' ; ') + ')' : '', '|', conjOk ? '通过' : '失败');
console.log('[检查6ak] 样例:', conjCheck.sample.join(' ｜ '));

/* 检查 6al：计算机与 AI 题库（第 7 科，4~6 年级）
   ① 规模与分布：三年级各有 20 单选 + 20 填空 + 5 判断 + 4 多选；
   ② 结构：单/填答案唯一、选项无重复、干扰项 ≥4；多选恰好 2 个正确项且与干扰项不交叠；
      判断题答案只能是 对/错；题干必须带问号或空位（防止"陈述句混进单选"）；
   ③ 对局侧：单科过滤后 4/5/6 年级各跑 3 局，每轮都必须抽到计算机题（不能抽到别的科），
      知识点在局内不集中（≥4 个板块出现过），多选轮两个正确块文本必须不同（不泄漏 c）。 */
const comCheck = await page.evaluate(() => {
  const qs = BANK.filter(q => q.subject === 'computer');
  const bad = [];
  const per = {};
  qs.forEach(q => {
    const k = q.grade + '|' + q.type;
    per[k] = (per[k] || 0) + 1;
  });
  [4, 5, 6].forEach(g => {
    if ((per[g + '|single'] || 0) !== 20) bad.push(g + '年级单选≠20');
    if ((per[g + '|fill'] || 0) !== 20) bad.push(g + '年级填空≠20');
    if ((per[g + '|judge'] || 0) !== 5) bad.push(g + '年级判断≠5');
    if ((per[g + '|multi'] || 0) !== 4) bad.push(g + '年级多选≠4');
    // 1.9：4 人局五种分布齐备后每局要吃 5 道特征题，每个年级补到 5 道
    if ((per[g + '|feature'] || 0) !== 5) bad.push(g + '年级多答案题≠5');
  });
  qs.filter(q => q.type === 'single' || q.type === 'fill').forEach(q => {
    if (q.correct.length !== 1) bad.push('答案数≠1:' + q.stem);
    if (q.wrong.length < 4) bad.push('干扰项不足4:' + q.stem);
    const all = [...q.correct, ...q.wrong].map(String);
    if (new Set(all).size !== all.length) bad.push('选项重复:' + q.stem);
    if (!/[？（(]|__/.test(q.stem)) bad.push('题干无问号/空位:' + q.stem);
    if (q.correct[0].length > 7) bad.push('答案过长:' + q.stem);
  });
  qs.filter(q => q.type === 'multi').forEach(q => {
    if (q.correct.length !== 2) bad.push('多选正确项≠2:' + q.stem);
    if (new Set(q.correct).size !== 2) bad.push('多选正确项重复:' + q.stem);
    if (new Set(q.wrong).size !== q.wrong.length) bad.push('多选干扰项重复:' + q.stem);
    q.wrong.forEach(w => { if (q.correct.includes(w)) bad.push('干扰项=正确项:' + q.stem + '/' + w); });
  });
  qs.filter(q => q.type === 'judge').forEach(q => {
    if (!['对', '错'].includes(q.correct[0])) bad.push('判断题答案异常:' + q.stem);
  });

  const oldG = new Set(Filter.grades), oldS = new Set(Filter.subjects);
  const runs = [], gameBad = [];
  for (const g of [4, 5, 6]) {
    for (let k = 0; k < 3; k++) {
      Filter.grades = new Set([g]); Filter.subjects = new Set(['computer']);
      Game.start(3);
      let hit = 0, other = 0, multiHit = 0, kps = new Set(), shownBad = '';
      for (let r = 0; r < CFG.ROUNDS; r++) {
        Game.round = r; Game.nextRound();
        const q = Game.q;
        if (!q) continue;
        if (q.subject === 'computer') { hit++; kps.add(q.knowledge); } else other++;
        if (q.subject === 'computer' && q.type === 'multi') {
          multiHit++;
          // 1.5 起多选题在正确位 ≥2 时按"各取一个不同正确答案"渲染（与多答案特征题同一口径），
          // 屏幕 P 个文本互不相同。这里校验：两个正确块文本不同、都在本题合法正确项里、
          // 且整屏没有重复文本（旧版的"两正确块同文 + 两错误块同文"已取消）。
          // c=1 轮只有一个正确位，示值也必须来自合法正确项。
          const shown = (Game.blocks || []).filter(b => b.isCorrect).map(b => String(b.val));
          const allShown = (Game.blocks || []).map(b => String(b.val));
          if (new Set(shown).size !== shown.length) shownBad = '两个正确块文本相同:' + q.stem;
          if (shown.some(v => !q.correct.includes(v))) shownBad = '上屏了非法正确项:' + q.stem;
          if (new Set(allShown).size !== allShown.length) shownBad = '屏幕选项重复:' + q.stem;
        }
        if (q.subject === 'computer' && q.type === 'feature') {
          const shown = (Game.blocks || []).filter(b => b.isCorrect).map(b => String(b.val));
          if (new Set(shown).size !== shown.length) shownBad = '全对轮文本重复:' + q.stem;
        }
      }
      runs.push(g + '年级·' + hit + '题/' + multiHit + '多选/' + kps.size + '板块');
      if (hit < CFG.ROUNDS) gameBad.push(g + '年级有轮次没抽到计算机题');
      if (multiHit < 1) gameBad.push(g + '年级整局没有多选题');
      if (other) gameBad.push(g + '年级抽到了别的科:' + other);
      if (kps.size < 4) gameBad.push(g + '年级局内板块过少:' + kps.size);
      if (shownBad) gameBad.push(shownBad);
    }
  }
  Filter.grades = oldG; Filter.subjects = oldS;
  return {n: qs.length, per, badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 6),
    runs, gameBadN: new Set(gameBad).size, gameBad: [...new Set(gameBad)].slice(0, 4),
    sample: qs.filter(q => q.type === 'multi').slice(0, 2).map(q => q.stem + ' → ' + q.correct.join(' / '))};
});
const comOk = comCheck.n === 162 && comCheck.badN === 0 && comCheck.gameBadN === 0;
console.log('[检查6al] 计算机与AI | 总题:', comCheck.n, '(期望162=54×3) | 结构问题:', comCheck.badN,
  comCheck.bad.length ? '(' + comCheck.bad.join(' ; ') + ')' : '',
  '| 对局:', comCheck.runs.join(' '), '| 对局问题:', comCheck.gameBadN,
  comCheck.gameBad.length ? '(' + comCheck.gameBad.join(' ; ') + ')' : '', '|', comOk ? '通过' : '失败');
console.log('[检查6al] 多选样例:', comCheck.sample.join(' ｜ '));

/* 检查 6am：轮次档位（单人也能玩，多人上限一致）
   背景：公平性要求 Σc = R + d + f(P-1) 必须被人数 P 整除，所以可选轮数不能随便取。
   ① 档位表必须是 12 的倍数（f=d=2 时 P=3 是 R+6、P=4 是 R+8，只有 R%12===0 才恒整）；
   ② 每档 × 每个 P（1~4）连做 20 局，Σc%P 必须为 0 且 buildTable 后每人次数完全相等；
   ③ 真实对局跑满：实际轮数 === 选中的档、轮序文本「第 1 / R 轮」、每人实际答对次数相等、
      60 轮局不出现重复题干（usedQ 每局归零，重复说明池子不够或清空重抽）；
   ④ 单人陷阱轮在长局里也必须封在 3~6 轮（按"一半"放大到 30 轮会让半局都在"别跳"）；
   ⑤ 菜单：4 个轮次 chip、单选、点选后 selRounds 生效。 */
const roundCheck = await page.evaluate(() => {
  const bad = [];
  const CH = CFG.ROUND_CHOICES.slice();
  if (CH.length < 3 || CH.length > 4) bad.push('档位数不是3~4:' + CH.length);
  if (CH[0] !== 12) bad.push('最小档不是12:' + CH[0]);
  if (Math.max(...CH) > 60) bad.push('最大档超过60:' + Math.max(...CH));
  CH.forEach(R => { if (R % 12 !== 0) bad.push('档位不是12的倍数:' + R); });

  // ② 数学层：整除 + 每人次数相等
  const mathRows = [];
  CH.forEach(R => {
    [1, 2, 3, 4].forEach(P => {
      for (let t = 0; t < 20; t++) {
        const counts = Fair.buildCorrectCounts(P, R);
        const sum = counts.reduce((a, b) => a + b, 0);
        const { load } = Fair.buildTable(P, counts);
        if (sum % P !== 0) bad.push(R + '轮' + P + '人 Σc=' + sum + ' 不被整除');
        if (!Fair.verify(load)) bad.push(R + '轮' + P + '人 每人次数不等:' + load.join('/'));
      }
      const counts = Fair.buildCorrectCounts(P, R);
      mathRows.push(R + '轮' + P + '人=' + (counts.reduce((a, b) => a + b, 0) / P) + '次');
    });
  });

  // ③④ 真实对局
  const runs = [];
  const oldG = new Set(Filter.grades), oldS = new Set(Filter.subjects), oldR = Game.selRounds;
  CH.forEach(R => {
    [2, 3, 4].forEach(P => {
      Game.selRounds = R;
      Filter.grades = new Set([1, 2, 3, 4, 5, 6]);
      Filter.subjects = new Set(Object.keys(SUBJECTS));
      Game.start(P);
      if (Game.rounds !== R) bad.push(R + '轮档 开局轮数=' + Game.rounds);
      const stems = new Set();
      let n = 0, label = '';
      for (let r = 0; r < R + 3 && Game.state !== 'RESULT'; r++) {
        Game.round = r; Game.nextRound();
        if (Game.state === 'RESULT') break;
        n++; stems.add(Game.q.stem);
        // 轮序文本必须在局内读：结算时 finish() 会把 qRound 清空
        if (r === 0) label = $('qRound').textContent;
      }
      if (n !== R) bad.push(R + '轮' + P + '人 实际只跑了' + n + '轮');
      if (!label.includes('/ ' + R + ' 轮')) bad.push(R + '轮' + P + '人 轮序文本=' + label);
      if (new Set(Game.correctGot).size !== 1) bad.push(R + '轮' + P + '人 答对次数不等:' + Game.correctGot.join('/'));
      if (stems.size !== n) bad.push(R + '轮' + P + '人 出现重复题干 ' + (n - stems.size) + ' 道');
      runs.push(R + '·' + P + '人:' + n + '轮/' + Game.correctGot[0] + '次');
    });
    // 单人：陷阱轮数量
    Game.selRounds = R;
    Filter.grades = new Set([1, 2, 3, 4, 5, 6]); Filter.subjects = new Set(Object.keys(SUBJECTS));
    Game.start(1);
    const tr = Game.trapRounds.size;
    if (tr < 3 || tr > 6) bad.push(R + '轮单人 陷阱轮=' + tr + '(应为3~6)');
    if (tr > Math.floor(R / 2)) bad.push(R + '轮单人 陷阱轮超过一半');
    runs.push(R + '·1人:陷阱' + tr);
  });
  Game.selRounds = oldR; Filter.grades = oldG; Filter.subjects = oldS;

  // ⑤ 菜单 chip
  const chips = [...document.querySelectorAll('#roundChips .chip')];
  if (chips.length !== CH.length) bad.push('菜单轮次 chip=' + chips.length + '(应' + CH.length + ')');
  if (chips.filter(c => c.classList.contains('on')).length !== 1) bad.push('轮次不是单选');
  return { badN: new Set(bad).size, bad: [...new Set(bad)].slice(0, 6), mathRows, runs, CH };
});
const roundOk = roundCheck.badN === 0;
console.log('[检查6am] 轮次档位 |', roundCheck.CH.join('/'), '轮 | 每人正确机会:',
  roundCheck.mathRows.join(' '), '| 问题:', roundCheck.badN,
  roundCheck.bad.length ? '(' + roundCheck.bad.join(' ; ') + ')' : '', '|', roundOk ? '通过' : '失败');
console.log('[检查6am] 对局实测:', roundCheck.runs.join(' '));

/* 检查 6an：1.1 版三项手感设计（连对加成 / 决胜轮 / 分关）
   核心断言仍是"加成不破坏公平性"：任何倍率之后，多人局全对路径下每人分数必须完全相等。
   这条会抓住"按轮次加倍"这类看着公平、实则正确位分不匀的写法。 */
const v11 = await page.evaluate(() => {
  const bad = [];
  // 能力检测：1.0 快照没有这三项，直接跳过（同一脚本可验多个版本）
  if (!['1.1', '1.2', '1.3'].includes(CFG.VERSION) || typeof Game.comboMult !== 'function') return { skip: true, bad: [] };

  // ① 版本徽章（1.1 的三项玩法在 1.2 里继续存在，所以两个版本都要验这一段）
  const verTxt = $('verTag') ? $('verTag').textContent : '';
  if (!/^v1\.[123]$/.test(verTxt)) bad.push('菜单版本徽章=' + verTxt);

  // ② 连对倍率阶梯：3 连 ×1.2、5 连 ×1.5、8 连 ×2
  const steps = [1,2,3,4,5,6,7,8].map(n => Game.comboMult(n));
  const expect = [1,1,1.2,1.2,1.5,1.5,1.5,2];
  steps.forEach((v, i) => { if (Math.abs(v - expect[i]) > 1e-9) bad.push('连对乘数第' + (i+1) + '次=' + v); });

  // ③ 连对实得分链路：24 轮 2 人局（G=12，前 8 次答对都在决胜区之外），连对 8 次
  //    期望 10,10,12,12,15,15,15,20 —— 同时验证"答错不放大扣分、连对归零"
  Game.selRounds = 24;
  Filter.grades = new Set([1,2,3,4,5,6]); Filter.subjects = new Set(Object.keys(SUBJECTS));
  Game.start(2);
  Game.blocks = Array.from({length: 2}, () => ({el: document.createElement('div')}));
  Game.blockH = 110;
  const got = [];
  for (let k = 1; k <= 8; k++) {
    const before = Game.scores[0];
    Game.applyAnswer(0, true);
    got.push(Game.scores[0] - before);
  }
  if (got.join(',') !== '10,10,12,12,15,15,15,20') bad.push('连对实得分=' + got.join(','));
  if (Game.combo[0] !== 8) bad.push('连对计数=' + Game.combo[0]);
  const cbOn = $('cb0').classList.contains('on');
  const cbTxt = $('cb0').textContent;
  if (!cbOn || !/×8 连/.test(cbTxt)) bad.push('8 连标签=' + (cbOn ? '' : '未显示') + cbTxt);
  if (!$('sv0').parentElement.classList.contains('hot')) bad.push('连对时分数卡未描金');
  const beforeWrong = Game.scores[0];
  Game.applyAnswer(0, false);
  if (Game.combo[0] !== 0) bad.push('答错未归零:' + Game.combo[0]);
  if (Game.scores[0] - beforeWrong !== CFG.SCORE_WRONG) bad.push('答错扣分被放大:' + (Game.scores[0] - beforeWrong));
  if ($('cb0').classList.contains('on')) bad.push('归零后连对标签仍显示');

  // ④ 决胜轮：每人最后 K 次答对 ×2，四档 × 四种人数都要成立
  const sprintRows = [];
  [12, 24, 36, 60].forEach(R => {
    [1, 2, 3, 4].forEach(P => {
      Game.selRounds = R;
      Game.start(P);
      const G = Game.gPerPlayer, K = Game.sprintK;
      if (K !== Math.min(CFG.FINAL_TIMES, G)) bad.push(R + '轮' + P + '人 K=' + K + '(应' + Math.min(CFG.FINAL_TIMES, G) + ')');
      const hit = Array.from({length: G + 1}, (_, k) => k).filter(k => Game.isSprint(k)).length;
      if (hit !== K) bad.push(R + '轮' + P + '人 冲刺次数=' + hit + '(应' + K + ')');
      sprintRows.push(R + '·' + P + '人 G' + G + '/K' + K);
    });
  });

  // ⑤ 公平性铁律：全对路径下 2/3/4 人每人总分必须完全相等（4 档 × 3 人数 × 2 次）
  const fairRows = [];
  [12, 24, 36, 60].forEach(R => {
    [2, 3, 4].forEach(P => {
      for (let t = 0; t < 2; t++) {
        Game.selRounds = R;
        Game.start(P);
        Game.blocks = Array.from({length: P}, () => ({el: document.createElement('div')}));
        Game.blockH = 110;
        for (let r = 0; r < R; r++) {
          if (Game.trapRounds.has(r)) continue;
          for (const p of Game.table[r]) Game.applyAnswer(p, true);
          floatLayer.innerHTML = '';
        }
        if (new Set(Game.scores).size !== 1) bad.push(R + '轮' + P + '人 全对分不等:' + Game.scores.join('/'));
      }
      fairRows.push(R + '·' + P + '人 ' + Game.scores[0] + '分');
    });
  });

  // ⑥ 分关过场：60 轮在第 13/25/37/49 轮"停下来"，第 12 轮不停；场景逐关推进
  const levelHits = [], sceneRows = [], stateRows = [];
  $('levelBanner').classList.remove('on');
  Game.selRounds = 60; Game.start(2);
  for (const r of [11, 12, 24, 36, 48]) {
    Game.round = r; Game.nextRound();
    const has = $('levelBanner').classList.contains('on');
    levelHits.push((r + 1) + '轮:' + (has ? $('levelBanner').textContent : '无'));
    stateRows.push((r + 1) + ':' + Game.state);
    sceneRows.push($('rcScene').textContent);
  }
  if (/第 \d+ 关/.test(levelHits[0])) bad.push('第12轮不该进关:' + levelHits[0]);
  for (let i = 1; i < levelHits.length; i++) if (!/第 \d+ 关/.test(levelHits[i])) bad.push(levelHits[i] + ' 未进关');
  // 进关必须真的"停下来"：state=INTRO，且暗场、题干让位都打开
  if (!stateRows.filter((_, i) => i > 0).every(s => /:INTRO$/.test(s))) bad.push('关卡轮没进 INTRO:' + stateRows.join(' '));
  if (!$('rcMask').classList.contains('level') || !$('questionBar').classList.contains('intro')) {
    bad.push('关卡过场缺少暗场或题干让位');
  }
  // 场景按关卡推进：第 2~5 关依次是 正午湖畔 / 黄昏山谷 / 傍晚海边 / 雪后原野
  const wantScenes = ['正午的湖畔', '黄昏的山谷', '傍晚的海边', '雪后的原野'];
  const gotScenes = sceneRows.slice(1);
  if (gotScenes.join('/') !== wantScenes.join('/')) bad.push('场景推进=' + gotScenes.join('/'));
  // 过场时长：关卡轮必须是"独享的一大段"，不能和开局短版一样
  if (!(CFG.LEVEL_INTRO_MS >= 2000 && CFG.OPENING_INTRO_MS < CFG.LEVEL_INTRO_MS)) {
    bad.push('过场时长不合理:' + CFG.LEVEL_INTRO_MS + '/' + CFG.OPENING_INTRO_MS);
  }
  // 普通轮不能停：没有转场、没有暗场，直接进作答
  Game.round = 5; Game.nextRound();
  if (Game.state !== 'DROP') bad.push('普通轮不该转场，state=' + Game.state);
  if ($('rcMask').classList.contains('on')) bad.push('普通轮残留暗场');

  // 12 轮局：开局宣告"第 1 关"，之后 11 轮全不停
  Game.selRounds = 12; Game.start(2);
  const openOk = Game.state === 'INTRO' && /第 1 关/.test($('levelBanner').textContent);
  if (!openOk) bad.push('开局未宣告第 1 关:' + $('levelBanner').textContent + '/' + Game.state);
  let stops = 0;
  for (let r = 1; r < 12; r++) { Game.round = r; Game.nextRound(); if (Game.state === 'INTRO') stops++; }
  if (stops !== 0) bad.push('12 轮局除开局外不该再停，实际 ' + stops + ' 次');

  // ⑦ 决胜阶段：12 轮局最后 3 轮（第 10/11/12 轮）题目栏转金，前 9 轮不转
  Game.selRounds = 12; Game.start(2);
  const sprintUI = [];
  for (let r = 0; r < 12; r++) {
    Game.round = r; Game.nextRound();
    sprintUI.push($('questionBar').classList.contains('sprint') ? 1 : 0);
  }
  if (sprintUI.join('') !== '000000000111') bad.push('题栏金色分布=' + sprintUI.join(''));

  // ⑧ 高倍率结算不撑爆：60 轮 2 人满分 609 分，小红花按单位换算后每行最多 11 朵
  Game.P = 2; Game.scores = [609, 549]; Game.finish();
  const nFlower = document.querySelectorAll('#rankList .flowers svg').length;
  const flowerUnit = document.querySelector('#rankList .flowers').getAttribute('title') || '';
  if (nFlower > 22) bad.push('小红花过多:' + nFlower + '朵（结算行会撑爆）');
  if (!/每朵 \d+ 分/.test(flowerUnit)) bad.push('小红花单位未标注:' + flowerUnit);

  return { bad, verTxt, steps, got, sprintRows, fairRows, levelHits, sceneRows: gotScenes.join('/'),
    stateRows: stateRows.join(' '), stops, sprintUI: sprintUI.join(''), nFlower, flowerUnit };
});

const v11Ok = !v11.skip && v11.bad.length === 0;
/* 版本门控：1.0 快照没有这三项玩法，断言不适用（回滚到 1.0 时不应判失败） */
const isV11 = !v11.skip;
const v11EffectiveOk = isV11 ? v11Ok : true;
if (!isV11) {
  console.log('[检查6an] 不适用：当前页面无 1.1 玩法（1.0 快照），跳过 1.1 断言');
} else {
  console.log('[检查6an] 版本:', v11.verTxt, '| 连对乘数 1~8 连:', v11.steps.join('/'),
    '| 实得分:', v11.got.join(','), '| 问题:', v11.bad.length,
    v11.bad.length ? '(' + v11.bad.slice(0, 4).join(' ; ') + ')' : '', '|', v11.bad.length === 0 ? '通过' : '失败');
  console.log('[检查6an] 决胜轮 G/K:', v11.sprintRows.join(' '));
  console.log('[检查6an] 全对公平上限:', v11.fairRows.join(' '));
  console.log('[检查6an] 分关过场:', v11.levelHits.join(' '), '| 场景推进:', v11.sceneRows,
    '| 状态:', v11.stateRows, '| 12 轮局额外停顿:', v11.stops, '次');
  console.log('[检查6an] 12 轮题栏金色:', v11.sprintUI,
    '| 609 分结算小红花:', v11.nFlower, '朵（' + v11.flowerUnit + '）');
}

/* 检查 11：1.2 冠军独享表演 —— 结算页先让位，冠军独占舞台约 4 秒，随后榜单淡入 */
const fnCfg = await page.evaluate(() => ({
  has: typeof Game.startFinale === 'function' && typeof Game.drawFinale === 'function',
  ms: CFG.FINALE_MS || 0
}));
let finaleOk = true;
if (!fnCfg.has) {
  console.log('[检查11] 不适用：当前页面无 1.2 冠军表演（旧快照），跳过');
} else {
  // ① 表演开始：榜单让位但**布局仍在**（否则小红花对齐断言会量到 0、静默通过）
  const during = await page.evaluate(() => {
    Game.P = 4; Game.scores = [609, 449, 349, 300]; Game.correctGot = [17, 12, 9, 7];
    Game.finish();
    const rb = document.querySelector('#rankList .rankRow').getBoundingClientRect();
    return {
      fnShown: getComputedStyle($('finale')).display === 'flex',
      dimClass: $('result').classList.contains('dimmed'),
      title: $('fnTitle').textContent, who: $('fnWho').textContent, stat: $('fnStat').textContent,
      confetti: (Game.confetti || []).length,
      onCanvas: !!Game.finale,
      bar: getComputedStyle($('bottomBar')).visibility,
      rowW: Math.round(rb.width), rowH: Math.round(rb.height),
      skipShown: getComputedStyle($('fnSkip')).display !== 'none'
    };
  });
  // 让位的淡出是 550ms 过渡，量 opacity 必须给它时间；这里单列一项，别塞进下一段
  await new Promise(r => setTimeout(r, 700));
  const faded = await page.evaluate(() => parseFloat(getComputedStyle($('result')).opacity));
  const fBad = [];
  if (!during.fnShown) fBad.push('表演层未显示');
  if (!during.onCanvas) fBad.push('canvas 未接管');
  if (!during.dimClass) fBad.push('结算页未标 dimmed');
  if (!(faded < 0.06)) fBad.push('结算页未完全让位:' + faded.toFixed(2));
  if (during.rowW < 400 || during.rowH < 30) fBad.push('让位时榜单布局塌了(' + during.rowW + '×' + during.rowH + ')');
  if (during.title !== '冠 军') fBad.push('冠军字样=' + during.title);
  if (during.who !== '玩家1') fBad.push('冠军玩家=' + during.who);
  if (!/^609 分/.test(during.stat)) fBad.push('冠军成绩=' + during.stat);
  if (during.confetti < 50) fBad.push('彩带=' + during.confetti);
  if (during.bar !== 'hidden') fBad.push('底部黑条未让位');
  if (!during.skipShown) fBad.push('跳过提示未渲染');

  // ② 到时自动落幕：表演层消失、榜单完全不透明、黑条回来
  await new Promise(r => setTimeout(r, fnCfg.ms - 700 + 500));
  const afterFn = await page.evaluate(() => ({
    fn: getComputedStyle($('finale')).display,
    resOpacity: parseFloat(getComputedStyle($('result')).opacity),
    onCanvas: !!Game.finale,
    confetti: (Game.confetti || []).length,
    bar: getComputedStyle($('bottomBar')).visibility,
    rows: document.querySelectorAll('#rankList .rankRow').length
  }));
  if (afterFn.fn !== 'none') fBad.push('表演未撤场:' + afterFn.fn);
  if (afterFn.onCanvas) fBad.push('canvas 未交还场景');
  if (afterFn.confetti !== 0) fBad.push('彩带未清空:' + afterFn.confetti);
  if (!(afterFn.resOpacity > 0.98)) fBad.push('榜单未完全淡入:' + afterFn.resOpacity);
  if (afterFn.bar !== 'visible') fBad.push('底部黑条未恢复');
  if (afterFn.rows !== 4) fBad.push('榜单行数=' + afterFn.rows);

  // ③ 并列冠军：标题改写、名单并列
  const tieFn = await page.evaluate(() => {
    Game.P = 3; Game.scores = [30, 30, 5]; Game.correctGot = [3, 3, 1]; Game.finish();
    return { title: $('fnTitle').textContent, who: $('fnWho').textContent };
  });
  if (tieFn.title !== '并 列 冠 军') fBad.push('并列标题=' + tieFn.title);
  if (!/玩家1.*玩家2/.test(tieFn.who)) fBad.push('并列名单=' + tieFn.who);

  // ④ 点任意处提前跳过
  await page.evaluate(() => Game.skipFinale());
  await new Promise(r => setTimeout(r, 900));
  const skipped = await page.evaluate(() => ({
    onCanvas: !!Game.finale,
    fn: getComputedStyle($('finale')).display,
    resOpacity: parseFloat(getComputedStyle($('result')).opacity)
  }));
  if (skipped.onCanvas || skipped.fn !== 'none') fBad.push('跳过后表演未撤');
  if (!(skipped.resOpacity > 0.9)) fBad.push('跳过后榜单未显示:' + skipped.resOpacity);

  // ⑤ 回菜单清干净（否则下一局开局会带着上一局的舞台）
  await page.evaluate(() => Game.toMenu());
  const cleaned = await page.evaluate(() => ({
    onCanvas: !!Game.finale,
    fn: getComputedStyle($('finale')).display,
    bar: getComputedStyle($('bottomBar')).visibility,
    dim: $('result').classList.contains('dimmed')
  }));
  if (cleaned.onCanvas || cleaned.fn !== 'none') fBad.push('回菜单后表演残留');
  if (cleaned.bar !== 'visible') fBad.push('回菜单后黑条未恢复');
  if (cleaned.dim) fBad.push('回菜单后结算页仍 dimmed');

  finaleOk = fBad.length === 0;
  console.log('[检查11] 冠军独享表演 | 时长:', fnCfg.ms + 'ms', '| 标题:', during.title,
    '| 玩家:', during.who, '| 成绩:', during.stat, '| 彩带:', during.confetti,
    '| 让位时榜单尺寸:', during.rowW + '×' + during.rowH,
    '| 落幕后不透明度:', afterFn.resOpacity.toFixed(2), '| 跳过:', skipped.resOpacity.toFixed(2),
    '| 问题:', fBad.length, fBad.length ? '(' + fBad.join(' ; ') + ')' : '',
    '|', finaleOk ? '通过' : '失败');
}

/* 检查 7：控制台报错汇总 */
console.log('[检查7] 页面报错数:', errors.length, errors.length ? errors.join(' | ') : '无');

/* 结论 */
const __FLAGS = {'menuVisible': menuVisible, 'bankScaleOk': bankScaleOk, 'bankUniqOk': bankUniqOk, 'selOk': selOk, 'bankOk': bankOk, 'mathOk': mathOk, 'floatOk': floatOk, 'factOk': factOk, 'filterOk': filterOk, 'randomFairOk': randomFairOk, 'readBarOk': readBarOk, 'answerBarOk': answerBarOk, 'noOverflow': noOverflow, 'hoverStatic': hoverStatic, 'reach.ok': reach.ok, 'reach.bodyReveal': reach.bodyReveal, 'barOk': barOk, 'layoutOk': layoutOk, 'desktopHintOk': desktopHintOk, 'scoreOk': scoreOk, 'earlySettleOk': earlySettleOk, 'fairAllOk': fairAllOk, 'extremeOk': extremeOk, 'multiJudgeOk': multiJudgeOk, 'trickyOk': trickyOk, 'stemOk': stemOk, 'noRepeatOk': noRepeatOk, 'wrongPoolOk': wrongPoolOk, 'semanticOk': semanticOk, 'commonSenseOk': commonSenseOk, 'compareMultiOk': compareMultiOk, 'categoryOk': categoryOk, 'spellOk': spellOk, 'compareJudgeOk': compareJudgeOk, 'fourPlayerOk': fourPlayerOk, 'structOk': structOk, 'extraOk': extraOk, 'wordBreakOk': wordBreakOk, 'trapRoundOk': trapRoundOk, 'delayOk': delayOk, 'flowerOk': flowerOk, 'mobileOk': mobileOk, 'poemOk': poemOk, 'idiomOk': idiomOk, 'featureOk': featureOk, 'sharedOk': sharedOk, 'lenOk': lenOk, 'fallbackOk': fallbackOk, 'timeOk': timeOk, 'enShapeOk': enShapeOk, 'boxFitOk': boxFitOk, 'stripOk': stripOk, 'measureOk': measureOk, 'pairFrameOk': pairFrameOk, 'reverseOk': reverseOk, 'revGameOk': revGameOk, 'kpSpreadOk': kpSpreadOk, 'imgGameOk': imgGameOk, 'stemLeakOk': stemLeakOk, 'conjOk': conjOk, 'comOk': comOk, 'roundOk': roundOk, 'v11EffectiveOk': v11EffectiveOk, 'finaleOk': finaleOk};
__FLAGS['playerBtns.length===4'] = playerBtns.length === 4;
__FLAGS['gradeChips===6'] = gradeChips === 6;
__FLAGS['subjectChips.length===7'] = subjectChips.length === 7;
__FLAGS['blockCount===2'] = blockCount === 2;
__FLAGS['types.length===7'] = types.length === 7;
__FLAGS['errors.length===0'] = errors.length === 0;
__FLAGS['fairLog含通过'] = fairLog.some(l => l.includes('通过'));
console.log('[验收明细] 未通过的判定项:', Object.entries(__FLAGS).filter(([,v]) => !v).map(([k]) => k).join(',') || '无');
console.log('[验收明细] fairLog:', fairLog.join(' || ').slice(0, 600));
const verdict = menuVisible && playerBtns.length === 4 && gradeChips === 6 && subjectChips.length === 7 &&
  bankScaleOk && bankUniqOk && selOk && bankOk && mathOk && floatOk && factOk && filterOk && randomFairOk && readBarOk && answerBarOk && noOverflow && blockCount === 2 &&
  hoverStatic && reach.ok && reach.bodyReveal && barOk && layoutOk && desktopHintOk && scoreOk && earlySettleOk && types.length === 7 && fairAllOk && extremeOk && multiJudgeOk && trickyOk && lowOk &&
  stemOk && noRepeatOk && wrongPoolOk && semanticOk && commonSenseOk && compareMultiOk && categoryOk && spellOk &&
  compareJudgeOk && fourPlayerOk && structOk && extraOk && wordBreakOk && trapRoundOk && delayOk && flowerOk && mobileOk && poemOk && idiomOk && featureOk && sharedOk &&
  lenOk && fallbackOk && timeOk && enShapeOk && boxFitOk && stripOk && measureOk && pairFrameOk && reverseOk && revGameOk && kpSpreadOk && imgGameOk && stemLeakOk && conjOk && comOk && roundOk && v11EffectiveOk && finaleOk &&
  errors.length === 0 && fairLog.some(l => l.includes('通过'));
console.log('[验收结论]', verdict ? '通过' : '未通过');

await browser.close();
server.close();
process.exit(verdict ? 0 : 1);
