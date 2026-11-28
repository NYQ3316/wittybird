/* 资源目录：稳定 ID 与路径用于后续查找、预览和替换。 */
const RESOURCE_CATEGORIES = [
  { id: 'character', name: '角色', description: '游戏内绘制的小鸟角色及配色；预览副本，当前渲染仍由游戏代码执行。' },
  { id: 'animation', name: '动画', description: '答题跳跃、庆祝、撞击等动作；当前由游戏代码驱动，资源入口先登记原实现位置。' },
  { id: 'scene', name: '场景', description: '游戏 Canvas 绘制场景；当前由代码绘制，后续可在此增加场景快照和替换版本。' },
  { id: 'icon', name: '题目图标', description: '30 个看图题 SVG 图标；从游戏内联图标源生成可浏览的标准 SVG 副本，不改变游戏引用。' },
  { id: 'ui', name: 'UI', description: '游戏题目栏、答案块、计分卡等界面；现有实现为 HTML/CSS，可从此查看游戏页面。' },
  { id: 'audio', name: '音频', description: '倒计时音频文件与 Web Audio 程序合成音效。' },
  { id: 'question', name: '题库', description: '题目目前以内嵌数据存在游戏主文件；此入口指向实际运行源，未复制或改写题库。' }
];
const RESOURCES = [
  ...[
    ['CHAR-BIRD-YELLOW', '小鸟角色·黄色', 'character', '游戏代码：B9.yellow / birdDraw()', '程序绘制', '../index.html'],
    ['CHAR-BIRD-TEAL', '小鸟角色·青绿色', 'character', '游戏代码：B9.teal / birdDraw()', '程序绘制', '../index.html'],
    ['CHAR-BIRD-BLUE', '小鸟角色·蓝色', 'character', '游戏代码：B9.blue / birdDraw()', '程序绘制', '../index.html'],
    ['CHAR-BIRD-PURPLE', '小鸟角色·紫色', 'character', '游戏代码：B9.purple / birdDraw()', '程序绘制', '../index.html']
  ].map(([id,name,category,source,format,path])=>({id,name,category,source,format,path,type:'程序绘制',preview:`../assets/characters/bird-${id.replace('CHAR-BIRD-','').toLowerCase()}.png`,archivePath:`../../../05_资产管理/美术/角色/预览/bird-${id.replace('CHAR-BIRD-','').toLowerCase()}.png`})),
  ...[
    ['ANIM-JUMP-CORRECT','答对跳跃与庆祝动作','游戏代码：jumpPose() / 玩家绘制逻辑'],
    ['ANIM-JUMP-WRONG','答错撞击动作','游戏代码：jumpPose() / 玩家绘制逻辑'],
    ['ANIM-BOX-HIT','正确盲盒开盖反馈','游戏代码：答案块 hit 状态 / CSS 动画'],
    ['ANIM-BOX-MISS','错误盲盒撞击反馈','游戏代码：答案块 miss 状态 / CSS 动画']
  ].map(([id,name,source])=>({id,name,category:'animation',source,format:'程序动画',path:'../index.html'})),
  ...[
    ['SCENE-01','清晨的草地','morning'],['SCENE-02','正午的湖畔','noon'],['SCENE-03','黄昏的山谷','dusk'],['SCENE-04','傍晚的海边','evening'],['SCENE-05','雪后的原野','snow']
  ].map(([id,name,key])=>({id,name,category:'scene',source:'游戏代码：SCENES[] / Canvas 场景快照',format:'PNG 场景图',path:'../index.html',preview:`../assets/scenes/${key}.png`,archivePath:`../../../05_资产管理/美术/场景/预览/${key}.png`})),
  ...[
    ['UI-QUESTION','题目栏与计时条','game-question-live.png'],['UI-ANSWER','答案盲盒','game-question-live.png'],['UI-SCORE','玩家计分卡','game-question-live.png'],['UI-MENU','游戏菜单与设置','game-menu-live.png']
  ].map(([id,name,image])=>({id,name,category:'ui',source:'线上游戏 v1.16 界面截图；游戏代码：index.html 内联 HTML/CSS',format:'网页界面',path:'../index.html',preview:`../assets/ui/${image}`,archivePath:`../../../05_资产管理/美术/UI/${image}`})),
  {id:'AUD-TIMER-LOOP',name:'倒计时循环音效',category:'audio',source:'03_代码/src/timer-loop.mp3',format:'MP3 音频',path:'../assets/audio/sfx/timer-loop.mp3',archivePath:'../../../05_资产管理/音频/音效/timer-loop.mp3',preview:'../assets/audio/sfx/timer-loop.mp3'},
  ...[
    ['AUD-SFX-CORRECT','答对音效','Sfx.right()'],['AUD-SFX-WRONG','答错音效','Sfx.wrong()'],['AUD-SFX-JUMP','跳跃音效','Sfx.jump()'],['AUD-SFX-COMBO','连击音效','Sfx.combo()'],['AUD-SFX-WIN','胜利音效','Sfx.win()']
  ].map(([id,name,method])=>({id,name,category:'audio',source:`游戏代码：${method}`,format:'Web Audio 合成',path:'../index.html'})),
  ...[
    ['BANK-QUESTION-POOL','全学科题目池','Q_POOL'],['BANK-LOW-GRADE','低年级题库','LOW_BANK'],['BANK-KNOWLEDGE-POINTS','学科知识点','KP_TAB']
  ].map(([id,name,source])=>({id,name,category:'question',source:`游戏代码：${source}`,format:'内嵌 JavaScript 数据',path:'../index.html'})),
  ...[
    ['UI-PREVIEW','游戏界面预览','游戏运行入口','HTML/CSS + Canvas'],
    ['SCENE-PREVIEW','游戏场景预览','SCENES[] / Canvas 渲染','程序绘制'],
    ['CHAR-PREVIEW','角色预览（四配色）','B9ORDER / birdDraw()','程序绘制']
  ].map(([id,name,source,format])=>({id,name,category:id.startsWith('UI')?'ui':id.startsWith('SCENE')?'scene':'character',source,format,path:'../index.html',preview:null}))
];
const ICON_RESOURCE_NAMES = {
  apple:'苹果', banana:'香蕉', watermelon:'西瓜', sun:'太阳', moon:'月亮', star:'星星', cloud:'云朵', tree:'树', flower:'花', carrot:'胡萝卜',
  cat:'猫', dog:'狗', bird:'小鸟', fish:'鱼', rabbit:'兔子', panda:'熊猫', duck:'鸭子', frog:'青蛙', butterfly:'蝴蝶', bee:'蜜蜂',
  car:'汽车', boat:'帆船', plane:'飞机', train:'火车', house:'房子', book:'书本', pencil:'铅笔', umbrella:'雨伞', ball:'球', balloon:'气球'
};
RESOURCES.push(...Object.entries(ICON_RESOURCE_NAMES).map(([key,name],index)=>({
  id:`ICON-${String(index+1).padStart(3,'0')}`, name, category:'icon', source:`ICONS.${key}（游戏内联 SVG）`, format:'SVG', path:`../assets/icons/ICON-${String(index+1).padStart(3,'0')}_${key}.svg`, archivePath:`../../../05_资产管理/美术/图标/图标库/${({apple:'fruit',banana:'fruit',watermelon:'fruit',carrot:'fruit',sun:'nature',moon:'nature',star:'nature',cloud:'nature',tree:'nature',flower:'nature',cat:'animal',dog:'animal',bird:'animal',fish:'animal',rabbit:'animal',panda:'animal',duck:'animal',frog:'animal',butterfly:'animal',bee:'animal',car:'object',boat:'object',plane:'object',train:'object',house:'object',book:'object',pencil:'object',umbrella:'object',ball:'object',balloon:'object'})[key]}/ICON-${String(index+1).padStart(3,'0')}_${key}.svg`, preview:`../assets/icons/ICON-${String(index+1).padStart(3,'0')}_${key}.svg`
})));
