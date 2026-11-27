/* 探针：多人局「对/错」分布实测（1.9 起覆盖 2/3/4 人 × 12/24/36/60 轮全档）
   期望配比（每 12 轮一份，长局按 R/12 等比放大）：
     2 人：4 错×1、1 对 1 错×10、2 对×1                        Σc=12 → 每人 6
     3 人：3 错×1、1 对 2 错×6、2 对 1 错×3、3 对×2             Σc=18 → 每人 6
     4 人：4 错×1、1 对 3 错×6、2 对 2 错×2、3 对 1 错×2、4 对×1 Σc=20 → 每人 5
   校验项：
     ① 每个 c 档每局出现次数是否等于期望；② 每人整局正确机会是否完全相等；
     ③ c≥2 轮是否都抽到多答案特征题且屏幕文本全不同；
     ④ c=0 全错轮是否都是纯单选题、文本全不同（避免"全同 = 全错"的结构泄漏）。
   只读不改。用法：node probe-4p-dist.mjs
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
const PORT = 8132;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(INDEX_HTML));
});
await new Promise(r => server.listen(PORT, r));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.goto('http://localhost:' + PORT, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 400));

// 期望配比：人数 → 每 12 轮各 c 值出现次数
const EXPECT = {
  2: { 0: 1, 1: 10, 2: 1 },
  3: { 0: 1, 1: 6, 2: 3, 3: 2 },
  4: { 0: 1, 1: 6, 2: 2, 3: 2, 4: 1 }
};

for (const P of [2, 3, 4]) {
  for (const R of [12, 24, 36, 60]) {
    const stat = await page.evaluate(({ P, R, EXPECT }) => {
      const GAMES = R === 12 ? 120 : 24;
      const k = Math.round(R / 12);                       // 份数
      const want = {};                                    // 本档期望次数
      for (const c of Object.keys(EXPECT[P])) want[c] = EXPECT[P][c] * k;
      let badMix = 0, badLoad = 0, badFeat = 0, badText = 0, badZero = 0, badZeroText = 0;
      const loads = new Set();
      for (let g = 0; g < GAMES; g++) {
        Game.selRounds = R;
        Game.start(P);
        const tally = {};
        const load = Array(P).fill(0);
        for (let r = 0; r < R; r++) {
          Game.round = r;
          Game.nextRound();
          const c = Game.correctPos.length;
          tally[c] = (tally[c] || 0) + 1;
          Game.correctPos.forEach(i => load[i]++);
          const texts = Game.blocks.map(b => b.val);
          const uniq = new Set(texts).size;
          if (c >= 2) {
            // c≥2 必须是"能给出多个不同正确答案"的题：多答案特征题，或 c=2 时的多选题
            //（多选题 2 个正确答案正好一人一个；c≥3 时不够分，故只允许 c=2）
            const okType = Game.q.type === 'feature' || (Game.q.type === 'multi' && c === 2);
            if (!okType) badFeat++;
            if (uniq !== P) badText++;                     // 屏幕文本必须全不同
          }
          if (c === 0) {
            if (Game.q.type !== 'single') badZero++;       // 全错轮必须是纯单选
            if (uniq !== P) badZeroText++;                 // 文本全不同，杜绝"全同 = 全错"
          }
        }
        // 配比是否与期望完全一致
        const keys = new Set([...Object.keys(tally), ...Object.keys(want)]);
        for (const key of keys) if ((tally[key] || 0) !== (want[key] || 0)) { badMix++; break; }
        if (new Set(load).size !== 1) badLoad++;
        loads.add(load.join(','));
      }
      return { GAMES, want, badMix, badLoad, badFeat, badText, badZero, badZeroText, loads: [...loads].join(' | ') };
    }, { P, R, EXPECT });

    const wantStr = Object.keys(stat.want).sort().map(c => 'c' + c + '×' + stat.want[c]).join(' ');
    const ok = stat.badMix === 0 && stat.badLoad === 0 && stat.badFeat === 0 &&
      stat.badText === 0 && stat.badZero === 0 && stat.badZeroText === 0;
    console.log(`[${P} 人 · ${R} 轮 · ${stat.GAMES} 局] 期望 ${wantStr} | ` +
      `配比不符:${stat.badMix} 次数不等:${stat.badLoad} 特征题缺失:${stat.badFeat} 文本重复:${stat.badText} ` +
      `全错轮非单选:${stat.badZero} 全错轮文本重复:${stat.badZeroText} | 每人次数:${stat.loads} | ` +
      (ok ? '通过' : '失败'));
  }
}

await browser.close();
server.close();
