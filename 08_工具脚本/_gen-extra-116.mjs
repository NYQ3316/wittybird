/* 把题库候选 JSON 生成 index.html 里 buildLowExtra() 的 1.16 代码块
   路径基于脚本自身位置解析，不依赖运行目录 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));            // 本脚本所在目录：wittybird/08_工具脚本
const ROOT = path.resolve(HERE, '..');                                // wittybird 根目录
const SRC_JSON = path.join(ROOT, '05_资产管理/题库/_low-candidates.json');
const a = JSON.parse(fs.readFileSync(SRC_JSON, 'utf8'));
const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const arr = xs => '[' + xs.map(q).join(', ') + ']';
let out = '';
for (const g of [1, 2]) {
  const list = a.filter(x => x.g === g);
  if (!list.length) continue;
  out += `\n  /* ===== 1.16 新增：${g} 年级课外常识 ${list.length} 题 ===== */\n`;
  const kps = [...new Set(list.map(x => x.kp))];
  for (const kp of kps) {
    const grp = list.filter(x => x.kp === kp);
    out += `  // ${kp}（${grp.length} 题）\n`;
    for (const it of grp) {
      // 答案只有「对/错」的是判断题：运行时按 judge 处理（两选项），
      // 写成 single 会被 MIN_WRONG=3 逼着去别的题借两个荒谬选项
      const isJudge = !Array.isArray(it.a) && (it.a === '对' || it.a === '错');
      const type = Array.isArray(it.a) ? 'feature' : (isJudge ? 'judge' : 'single');
      const ans = Array.isArray(it.a) ? arr(it.a) : arr([it.a]);
      out += `  lowPush(${g}, P, '${type}', ${q(kp)}, ${q(it.s)},\n    ${ans}, ${arr(it.w)});\n`;
    }
  }
}
fs.writeFileSync(path.join(HERE, '_extra-116.js'), out);
console.log('生成', a.length, '题，', out.split('\n').length, '行');
