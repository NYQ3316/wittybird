/* 把图标源文件里定稿的 30 个图标注入 index.html
   —— 只替换「图形定义块」+ ICONS_LAZY 键表 + WORDS.picture + nameMap，不动出题逻辑。
   路径基于脚本自身位置解析，不依赖运行目录 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));            // 本脚本所在目录：wittybird/08_工具脚本
const ROOT = path.resolve(HERE, '..');                                // wittybird 根目录
const ICONS_SRC = path.join(ROOT, '05_资产管理/美术/图标/_icons.mjs');
const INDEX_HTML = path.join(ROOT, '03_代码/src/index.html');

const mod = fs.readFileSync(ICONS_SRC, 'utf8');
const startInMod = mod.indexOf('// 太阳光芒');
const body = mod.slice(startInMod).replace(/export /g, '').trimEnd();

let html = fs.readFileSync(INDEX_HTML, 'utf8');

// ① 文档注释 + 图形定义块
const docStart = html.indexOf('/* ---------- 看图识物图形');
const rayStart = html.indexOf('const rays = Array.from');
if (docStart < 0 || rayStart < 0) throw new Error('找不到图形定义块起点');
const iconObjStart = html.indexOf('const ICONS = {', rayStart);
const iconObjEnd = html.indexOf('\n};', iconObjStart);
if (iconObjStart < 0 || iconObjEnd < 0) throw new Error('找不到 ICONS 闭合位置');

const NEW_DOC = `/* ---------- 看图识物图形：内联 SVG，无外部依赖 ----------
   30 个图形，一套图四种用法（不引外部素材）：
     ① 当选项（image 题）：语文「看图识物」问名称/量词；科学「看图辨物」问属性
     ② 当题干（pic 字段）：数学「看图列式」数一数、看图判断数量、两组相加（pic.b）
     ③ 互为干扰项：问"会飞"时其它动物当错项，不需要第二个素材库
     ④ 同一图形跨年级复用：一年级问「哪个是……」，二年级问「哪一只/哪一棵……」
   美术风格（1.16 起）：粗描边 #2B2620 5px + 高饱和平涂色块，主体占画布 80%~90%，
   52px 的题干尺寸下仍认得出；不用渐变、不用细线，避免大屏远看"发灰、单薄"。
   每个图形可问的属性（改题必须按这张表，否则会出现"另一个选项也对"的送分/判错）：
     apple 苹果：水果 / 红色 / 长在树上        banana 香蕉：水果 / 黄色 / 弯弯（"蕉"字超纲，不进题干）
     watermelon 西瓜：水果 / 绿皮红瓤 / 又大又圆
     sun 太阳：天上 / 白天 / 圆 / 自己会发光   moon 月亮：天上 / 晚上 / 有时弯有时圆 / 自己不发光
     star 星星：天上 / 晚上 / 一闪一闪         cloud 白云：天上 / 白色 / 会变成雨落下来
     tree 大树：植物 / 长在土里 / 绿叶子 / 结果子    flower 花：植物 / 有花瓣 / 香 / 会开
     carrot 萝卜：长在土里 / 橙色 / 蔬菜
     cat 小猫：动物 / 喵喵叫 / 有毛 / 四条腿   dog 小狗：动物 / 汪汪叫 / 看家 / 四条腿
     bird 小鸟：动物 / 有翅膀 / 会飞 / 住在树上  fish 小鱼：动物 / 在水里 / 会游 / 没有脚
     rabbit 兔子：动物 / 长耳朵 / 爱吃萝卜     panda 熊猫：动物 / 黑白两色 / 国宝 / 吃竹子
     duck 鸭子：动物 / 在水里 / 嘎嘎叫 / 会游   frog 青蛙：动物 / 呱呱叫 / 会跳 / 小时候是蝌蚪
     butterfly 蝴蝶：昆虫 / 花翅膀 / 会飞      bee 蜜蜂：昆虫 / 会采蜜 / 会飞 / 黄黑条纹
     car 汽车：车 / 有轮子 / 路上跑 / 载人      boat 小船：在水上 / 会浮 / 有帆
     plane 飞机：在天上飞 / 有翅膀 / 载人      train 火车：铁路上跑 / 很长 / 载人
     house 房子：住人 / 有门有窗 / 有屋顶      book 书：学习用 / 能读 / 有页
     pencil 铅笔：学习用 / 能写字             umbrella 伞：遮雨 / 下雨用
     ball 皮球：圆的 / 能拍 / 是玩具          balloon 气球：能吹大 / 会飞 / 很轻
   约束：问"会飞"就不许把白云/蝴蝶/蜜蜂放进干扰项，问"水果"就不许放香蕉、西瓜——
   同一道题里不能有两个都符合的图形。 */
`;

html = html.slice(0, docStart) + NEW_DOC + body + html.slice(iconObjEnd + 3);

// ② ICONS_LAZY 键表（@image 校验用）
const keys = [...mod.matchAll(/^  ([a-z]+): `<svg/gm)].map(m => m[1]);
html = html.replace(
  /function ICONS_LAZY\(\) \{ return \{[^}]*\}; \}/,
  `function ICONS_LAZY() { return {${keys.map(k => k + ':1').join(',')}}; }`
);

// ③ WORDS.picture：低年级看图题的图形池
html = html.replace(
  /  picture: \[[^\]]*\],/,
  `  picture: [${keys.map(k => `'${k}'`).join(',')}],`
);

// ④ nameMap：生成通路里的「哪个是X？」名称表
const CN = {
  apple: '苹果', banana: '香蕉', watermelon: '西瓜', sun: '太阳', moon: '月亮', star: '星星',
  cloud: '白云', tree: '大树', flower: '花', carrot: '萝卜', cat: '小猫', dog: '小狗',
  bird: '小鸟', fish: '小鱼', rabbit: '兔子', panda: '熊猫', duck: '鸭子', frog: '青蛙',
  butterfly: '蝴蝶', bee: '蜜蜂', car: '汽车', boat: '小船', plane: '飞机', train: '火车',
  house: '房子', book: '书', pencil: '铅笔', umbrella: '伞', ball: '皮球', balloon: '气球'
};
const nameMapSrc = 'const nameMap = {' + keys.map(k => `${k}:'${CN[k]}'`).join(',') + '};';
html = html.replace(/const nameMap = \{[^}]*\};/, nameMapSrc);

fs.writeFileSync(INDEX_HTML, html);
console.log('注入完成，图标数', keys.length, '：', keys.join(','));
