// 游戏资源引用检查：静态路径按引用文件解析，动态路径执行真实生成函数。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, '03_代码/src');
const htmlPath = path.join(src, 'index.html');
const cssPath = path.join(src, 'ui/lake-lobby.css');
const jsPath = path.join(src, 'ui/lake-lobby.js');
const html = fs.readFileSync(htmlPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');
const errors = [];
let checked = 0;

// 仅接受站点相对路径；不把远程地址或内嵌数据当作本地资源。
function check(source, url) {
  if (!url || /^(?:data:|https?:|\/\/|#)/i.test(url)) return;
  if (url.startsWith('/')) { errors.push(`禁止根绝对路径 ${url}`); return; }
  const clean = decodeURIComponent(url.split(/[?#]/)[0]);
  const target = path.resolve(path.dirname(source), clean);
  if (!target.startsWith(src + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) errors.push(`${path.relative(root, source)}: ${url}`);
  checked++;
}

// 只提取静态样式及 HTML 标签，避免把脚本文本误认为真实属性。
for (const block of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
  for (const match of block[1].matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/gi)) check(htmlPath, match[1].trim());
}
for (const match of css.matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/gi)) check(cssPath, match[1].trim());
const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
for (const match of markup.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) check(htmlPath, match[1]);

// 与浏览器相同的路径对象和局前渲染函数，覆盖所有模式及配置状态。
const sandbox = { matchMedia: () => ({ matches: false }), console, URL, document: { baseURI: 'https://example.test/' } };
vm.createContext(sandbox);
vm.runInContext(js + '\nthis.__qa = { GameAssets, LakeLobby };', sandbox);
const { GameAssets, LakeLobby } = sandbox.__qa;
const markupSamples = [LakeLobby.home([{name:'错题回顾',fixedPlayers:1},{name:'知识抢答',minPlayers:2},{name:'升学挑战',fixedPlayers:1},{name:'组队竞答',fixedPlayers:4,theme:'team'}]),
  ...['target','rounds','players','grade'].map(phase => LakeLobby.setup(phase, 'test', [[1,'1'],[2,'2']], () => ['chinese','math','science','morals','english','computer','extra'].map(id => ({id,label:id,isNew:true})))),
  LakeLobby.ready(false,4), LakeLobby.ready(true,4)];
for (const text of markupSamples) for (const match of text.matchAll(/\bsrc="([^"]+)"/g)) check(htmlPath, match[1]);
for (let i = 1; i <= 4; i++) { check(htmlPath, GameAssets.character(i)); check(htmlPath, GameAssets.question(`quiz-avatar-${i}`)); }
for (const name of ['quiz-mark-correct','quiz-mark-wrong','quiz-pipi-smirk']) check(htmlPath, GameAssets.question(name));
check(htmlPath, GameAssets.audio('timer-loop.mp3'));
// PAGE-06 动态文件名覆盖全部七科、四色角色和可跳高光。
for (const id of ['chinese','math','science','morals','english','computer','extra']) {
  for (const prefix of ['boxes','selectedBoxes']) check(htmlPath, `assets/ui/page-06/${prefix}-${id}.png`);
}
const selectionBirds = vm.runInNewContext(fs.readFileSync(path.join(src,'ui/bird-sequences.js'),'utf8')+';BirdSequences');
for (let i = 0; i < 4; i++) check(htmlPath, selectionBirds.idleStart(i));
const rankDir = path.join(src,'assets/ui/page-11/rank398');
const rankReuse = vm.runInNewContext(fs.readFileSync(path.join(rankDir,'layout.js'),'utf8')+';rankLayout.reuse');
if (path.resolve(rankDir,rankReuse['聪聪选科角色'].path) !== path.resolve(src,selectionBirds.idleStart(2))) {
  errors.push('总榜聪聪备用图必须复用正式待机首帧');
}
for (const old of ['ui/page-06/bird-2.png','ui/page-11/rank398/聪聪.png']) {
  if (fs.existsSync(path.join(src,'assets',old))) errors.push('禁止恢复废弃聪聪素材 '+old);
}
check(htmlPath, 'assets/ui/page-06/paper-highlight.png');
// PAGE-07 撞箱的动态拼接路径须逐项检查，避免漏带某个碎片或纸面。
for (const kind of ['text', 'image']) {
  for (let i = 0; i < 5; i++) check(htmlPath, `assets/shared/ui/question/wonder-${kind}-${i}.webp`);
}
check(htmlPath, 'assets/shared/ui/question/wonder-paper.png');
// 正式结算页按局懒加载，头像从结算页所在目录解析。
const settlementPath = path.join(src, 'ui/quiz-settlement.html');
check(htmlPath, 'ui/quiz-settlement.html');
if (fs.existsSync(settlementPath)) {
  for (let i = 1; i <= 4; i++) check(settlementPath, `../assets/shared/ui/question/quiz-avatar-${i}.png`);
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`游戏资源路径检查通过：${checked} 个引用与动态变体`);
