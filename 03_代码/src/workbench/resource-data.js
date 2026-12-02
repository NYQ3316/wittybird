/* 资源目录：稳定 ID 与路径用于后续查找、预览和替换。 */
const RESOURCE_CATEGORIES = [
  { id: 'character', name: '角色', description: '游戏内绘制的小鸟角色及配色；预览副本，当前渲染仍由游戏代码执行。' },
  { id: 'animation', name: '动画', description: '答题跳跃、庆祝、撞击等动作；当前由游戏代码驱动，资源入口先登记原实现位置。' },
  { id: 'expression', name: '表情', description: '角色的正常、答对及答错表情，当前由程序绘制。' },
  { id: 'accessory', name: '配件', description: '角色造型中由程序绘制的配件图层，并非独立素材。' },
  { id: 'scene', name: '场景', description: '游戏 Canvas 绘制场景；当前由代码绘制，后续可在此增加场景快照和替换版本。' },
  { id: 'icon', name: '题目图标', description: '30 个看图题 SVG 图标；从游戏内联图标源生成可浏览的标准 SVG 副本，不改变游戏引用。' },
  { id: 'ui', name: 'UI', description: '游戏题目栏、答案块、计分卡等界面；现有实现为 HTML/CSS，可从此查看游戏页面。' },
  { id: 'audio', name: '音频', description: '倒计时音频文件与 Web Audio 程序合成音效。' },
  { id: 'question', name: '题库', description: '题目目前以内嵌数据存在游戏主文件；此入口指向实际运行源，未复制或改写题库。' },
  { id: 'recommendation', name: '建议待确认', description: '盘点中提出的建议，并非已确认需求；交付规格待确认。' },
  { id: 'mode', name: '模式缺口', description: '新模式相关资源坑位；表现形式及资源明细待确认。' }
];
const RESOURCES = [
  ...[
    ['CHAR-BIRD-YELLOW', '小鸟角色·黄色', 'character', '游戏代码：B9.yellow / birdDraw()', '程序绘制', '../index.html'],
    ['CHAR-BIRD-TEAL', '小鸟角色·青绿色', 'character', '游戏代码：B9.teal / birdDraw()', '程序绘制', '../index.html'],
    ['CHAR-BIRD-BLUE', '小鸟角色·蓝色', 'character', '游戏代码：B9.blue / birdDraw()', '程序绘制', '../index.html'],
    ['CHAR-BIRD-PURPLE', '小鸟角色·紫色', 'character', '游戏代码：B9.purple / birdDraw()', '程序绘制', '../index.html']
  ].map(([id,name,category,source,format,path])=>({id,name,category,source,format,path,type:'程序绘制',role:id.replace('CHAR-BIRD-','').toLowerCase(),status:'待确认',previewKind:'程序绘制快照',note:'PNG 为程序绘制快照，不是游戏运行所需的独立角色素材。',preview:`../assets/characters/bird-${id.replace('CHAR-BIRD-','').toLowerCase()}.png`,archivePath:`../../../05_资产管理/美术/角色/预览/bird-${id.replace('CHAR-BIRD-','').toLowerCase()}.png`})),
  ...[
    ['ANIM-BOX-HIT','正确盲盒反馈','游戏代码：答案块正确反馈'],
    ['ANIM-BOX-MISS','错误盲盒反馈','游戏代码：答案块错误反馈']
  ].map(([id,name,source])=>({id,name,category:'animation',source,format:'程序动画',path:'../index.html',status:'待确认',previewKind:'程序预览',note:'由游戏运行时绘制/驱动，不是独立动画素材。'})),
  ...['yellow','teal','blue','purple'].flatMap((role,index)=>[
    ...[
      ['JUMP','跳跃动作','birdDraw() / 玩家跳跃绘制逻辑'],
      ['CORRECT','答对动作','birdDraw() / 答对状态'],
      ['WRONG','答错动作','birdDraw() / 答错状态'],
      ['IDLE','待机动作','birdDraw() / 待机呼吸与轻摆']
    ].map(([action,title,source])=>({id:`ANIM-${role.toUpperCase()}-${action}`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·${title}`,category:'animation',role,source:`游戏代码：${source}；角色 ci=${index}`,format:'程序动画',path:'../index.html',status:'待确认',previewKind:'程序预览',note:'动作由游戏主文件运行时绘制/驱动，不是独立动画素材。'})),
    {id:`FACE-${role.toUpperCase()}-NORMAL`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·正常表情`,category:'expression',role,source:`游戏代码：B9.${role} 图层 / b9Head()`,format:'程序绘制',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'表情随角色由程序绘制，不是独立素材。'},
    {id:`FACE-${role.toUpperCase()}-HAPPY`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·答对表情`,category:'expression',role,source:'游戏代码：b9Head(mood="happy") / b9MoodIcon()',format:'程序绘制',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'答对闭眼笑脸及头顶星星；当前无单独表情文件。'},
    {id:`FACE-${role.toUpperCase()}-SAD`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·答错表情`,category:'expression',role,source:'游戏代码：b9Head(mood="sad") / b9MoodIcon()',format:'程序绘制',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'答错表情及头顶乌云由代码绘制；当前无单独表情文件。'}
  ]),
  ...[
    ['ACC-YELLOW-HEADBAND','黄色角色·头带','band','B9.yellow.L'],
    ['ACC-TEAL-HAT','青绿色角色·帽子与帽檐线','hat / hatLine','B9.teal.L'],
    ['ACC-TEAL-BELT','青绿色角色·腰带','belt','B9.teal.L'],
    ['ACC-BLUE-GOGGLE','蓝色角色·护目镜与镜片','goggle / lens','B9.blue.L'],
    ['ACC-BLUE-BOW','蓝色角色·蝴蝶结','bow','B9.blue.L'],
    ['ACC-YELLOW-SCARF','黄色角色·围巾','scarf / scarfDn','B9.yellow.L'],
    ['ACC-PURPLE-MINT','紫色角色·薄荷色装饰层','mint','B9.purple.L'],
    ['ACC-PURPLE-HEADPHONES','紫色角色·耳机及左右耳罩','phone / earcupL / earcupR','B9.purple.L']
  ].map(([id,name,part,source])=>({id,name,category:'accessory',role:id.includes('YELLOW')?'yellow':id.includes('TEAL')?'teal':id.includes('BLUE')?'blue':'purple',source:`游戏代码：${source}（图层 ${part}）`,format:'程序绘制图层',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'配件直接嵌在角色代码图层中，并非独立文件；准确设计命名待确认。'})),
  ...[
    ['SCENE-01','清晨的草地','morning'],['SCENE-02','正午的湖畔','noon'],['SCENE-03','黄昏的山谷','dusk'],['SCENE-04','傍晚的海边','evening'],['SCENE-05','雪后的原野','snow']
  ].map(([id,name,key])=>({id,name,category:'scene',source:'游戏代码：SCENES[] / Canvas 场景快照',format:'PNG 场景预览',path:'../index.html',status:'待确认',preview:`../assets/scenes/${key}.png`,previewKind:'程序绘制快照',archivePath:`../../../05_资产管理/美术/场景/预览/${key}.png`,note:'预览 PNG 为程序绘制快照，不是游戏运行依赖的场景素材。'})),
  ...[
    ['UI-QUESTION','题目栏与计时条','game-question-live.png'],['UI-ANSWER','答案盲盒','game-question-live.png'],['UI-SCORE','玩家计分卡','game-question-live.png'],['UI-MENU','游戏菜单与设置','game-menu-live.png'],
    ['UI-ROUND','关卡过场卡片',''],['UI-RESULT','结算界面',''],['UI-FINALE','冠军登场界面',''],['UI-BOTTOM','底部信息栏',''],['UI-ROTATE','竖屏提示',''],['UI-FLOAT','答题飘字反馈','']
  ].map(([id,name,image])=>({id,name,category:'ui',source:'游戏界面由 index.html 内联 HTML/CSS 实现',format:'网页界面',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'独立 UI 源素材及交付规格待确认。'})),
  ...[
    ['UI-SOURCE-RECOMMEND','UI 独立源文件归档建议','待确认是否需要独立 UI 设计稿/切图；现有游戏界面由 HTML/CSS 实现。'],
    ['ICON-SPEC-RECOMMEND','题目图标规格确认建议','待确认 SVG 图标的交付规范与导出要求；当前目录不据此假定尺寸、色彩或命名参数。'],
    ['AUDIO-SPEC-RECOMMEND','音效源文件归档建议','答题音效为 Web Audio 合成；是否需要外部音频文件与音频交付规格待确认。']
  ].map(([id,name,note])=>({id,name,category:'recommendation',source:'资产盘点建议',format:'建议项',path:'../index.html',status:'待确认',note,previewKind:'无预览'})),
  {id:'AUD-TIMER-LOOP',name:'倒计时循环音效',category:'audio',source:'03_代码/src/timer-loop.mp3（游戏实际引用）',format:'MP3 音频',path:'../timer-loop.mp3',archivePath:'../../../05_资产管理/音频/音效/timer-loop.mp3',preview:'../timer-loop.mp3'},
  ...[
    ['AUD-SFX-CORRECT','答对音效','Sfx.right()'],['AUD-SFX-WRONG','答错音效','Sfx.wrong()'],['AUD-SFX-JUMP','跳跃音效','Sfx.jump()'],['AUD-SFX-COMBO','连击音效','Sfx.combo()'],['AUD-SFX-WIN','胜利音效','Sfx.win()'],['AUD-SFX-LEVEL','分关门铃','Sfx.level()'],['AUD-SFX-FINALE','冠军登场音效','Sfx.finale()']
  ].map(([id,name,method])=>({id,name,category:'audio',source:`游戏代码：${method}`,format:'Web Audio 合成音效',path:'../index.html',status:'待确认',previewKind:'无独立音频文件',note:'实时合成，不是随包音频素材；音频交付规格待确认。'})),
  ...[
    ['BANK-QUESTION-POOL','全学科题目池','Q_POOL'],['BANK-LOW-GRADE','低年级题库','LOW_BANK'],['BANK-KNOWLEDGE-POINTS','学科知识点','KP_TAB']
  ].map(([id,name,source])=>({id,name,category:'question',source:`游戏代码：${source}`,format:'内嵌 JavaScript 数据',path:'../index.html',status:'已接入',note:'已提交 v1.16 将题库数据内嵌于游戏主文件。'})),
  ...[
    ['Q-IMAGE-INLINE','v1.16 内联题目图形','question','已接入','v1.16 有 54 道题干内联 SVG 配图；100 道 type=image 题在答案块展示内联 SVG。此项记录现状，不代表已满足外置 PNG/JPG 与辅助理解图片需求。'],
    ['Q-IMAGE-EXTERNAL','题干外置 PNG/JPG 图片及旧图迁移','question','缺失','题库只存图片引用；需求要求外置图片文件，现有 30 个 SVG 图标转为 PNG 并统一管理。v1.16 运行时仍使用主文件内联 SVG。'],
    ['Q-ANSWER-IMAGE','答案辅助理解图片','question','缺失','文字答案可附外置图片并显示于对应答案方块；有合适图片时始终显示，不受配音开关影响，无合适图片时保留文字。'],
    ['Q-VOICE','全题库题干预录音频','audio','缺失','需求要求全量题干音频按题目 ID 管理，新题同步录制；开启配音时缺音频题不入池。v1.16 无逐题题干音频。'],
    ['UI-QUESTION-AUDIO','局前题目配音开关','ui','缺失','四模式全年级可选；1～2 年级默认开、3 年级及以上默认关。依据本局起始年级设置默认值，局中不切换。'],
    ['AUD-QUESTION-VOICE','题干自动朗读与失败降级','audio','缺失','题目展示后自动朗读题干一次，计入倒计时；不朗读答案、不重播。播放失败跳过，不阻塞作答；计时 MP3 与答题音效不是该资源。'],
    ['UI-PROMPT-IMAGE','题干配图展示与图片失败占位','ui','缺失','题干区展示题干外置图片；加载失败保留文字并显示占位，不阻塞作答。此为 PAGE-07 页内呈现及降级，不单列 UI 页面。'],
    ['UI-ANSWER-IMAGE','答案辅助图片展示与失败占位','ui','缺失','对应答案方块中显示外置辅助图片；图片加载失败保留答案文字并显示占位，不阻塞作答。此为 PAGE-07 页内呈现，不单列 UI 页面。'],
    ['UI-QUESTION-POOL-GUARD','题目范围与题量不足提示','ui','程序表现待抽离','v1.16 已有题库可用量提示及轮数限制；需适配单一年级、科目范围和配音筛题后的题量，不足一局时提示调整范围或关闭配音。'],
    ['ANIM-QUESTION-REVEAL','题干与答案块错落展示','animation','程序表现待抽离','v1.16 已实现题干先显示、约 0.5 秒后答案块按 45ms 错落弹出的程序动效；属于题目呈现动效，不是角色动画。本次题库需求未新增角色动画。']
  ].map(([id,name,category,status,note])=>({id,name,category,status,note,source:'《题库与题目呈现需求 v1.0》及已提交 v1.16',format:category==='animation'?'程序动画':'需求功能/资源',path:'../index.html',previewKind:category==='animation'?'v1.16 程序表现':'无独立预览'})),
  ...[
    ['MODE-SELECT','模式选择界面','四种模式选择尚未实现，界面及素材待确认。'],
    ['MODE-2V2','2V2 分队、生命及复活表现','分队、生命与复活未实现；具体素材、规则待确认。'],
    ['MODE-HEIGHT','一站到底高度及排名表现','高度与排名未实现；具体素材与模式名称待确认。'],
    ['MODE-PROMOTION','升学阶段与晋升表现','阶段晋升、题库切换和升学动画未实现；具体素材待确认。'],
    ['MODE-GRADUATE','升学毕业与止步表现','毕业、止步与结束表演未实现；具体素材待确认。'],
    ['MODE-RESULT','新模式结算界面','目前仅有竞技结果流程；新模式结算表现待确认。']
  ].map(([id,name,note])=>({id,name,category:'mode',status:'待确认',note,source:'REQUIREMENT_TREE：新模式待开发',format:'待确认',path:'../index.html',previewKind:'无预览'})),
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
  id:`ICON-${String(index+1).padStart(3,'0')}`, name, category:'icon', source:`ICONS.${key}（游戏内联 SVG）`, format:'SVG 预览副本', status:'待确认', previewKind:'内联图标 SVG 副本', note:'游戏实际使用主文件内联 SVG；此文件为可浏览副本，交付规格待确认。', path:`../assets/icons/ICON-${String(index+1).padStart(3,'0')}_${key}.svg`, archivePath:`../../../05_资产管理/美术/图标/图标库/${({apple:'fruit',banana:'fruit',watermelon:'fruit',carrot:'fruit',sun:'nature',moon:'nature',star:'nature',cloud:'nature',tree:'nature',flower:'nature',cat:'animal',dog:'animal',bird:'animal',fish:'animal',rabbit:'animal',panda:'animal',duck:'animal',frog:'animal',butterfly:'animal',bee:'animal',car:'object',boat:'object',plane:'object',train:'object',house:'object',book:'object',pencil:'object',umbrella:'object',ball:'object',balloon:'object'})[key]}/ICON-${String(index+1).padStart(3,'0')}_${key}.svg`, preview:`../assets/icons/ICON-${String(index+1).padStart(3,'0')}_${key}.svg`
})));

/* 对照已发布的上一版盘点，复核题干配音与外置图片需求的资源状态。 */
const QUESTION_STATUS_REVIEW_BASE = 'fc40dc54408adb8582603f599263df8ac07fb773';
const QUESTION_REVIEW_IDS = new Set(['Q-VOICE','UI-QUESTION-AUDIO','UI-PROMPT-IMAGE','UI-ANSWER-IMAGE']);
for (const resource of RESOURCES) {
  if (resource.category === 'icon' || (resource.category === 'audio' && resource.id.startsWith('AUD-SFX-'))) resource.status = '程序表现待抽离';
  if (['character', 'scene', 'accessory', 'animation', 'expression', 'ui'].includes(resource.category) && !resource.id.endsWith('PREVIEW') && (!resource.status || resource.status === '待确认')) resource.status = '程序表现待抽离';
  if (!resource.status) resource.status = '待确认';
  if (QUESTION_REVIEW_IDS.has(resource.id)) resource.reviewBase = QUESTION_STATUS_REVIEW_BASE;
  if (resource.id === 'AUD-TIMER-LOOP') { resource.status = '已接入'; resource.actualParams = '游戏运行时循环播放；播放音量设置为 1.0。'; resource.note = '已提交 v1.16 通过 audio 元素引用 timer-loop.mp3。'; }
  if (!resource.note) resource.note = '游戏运行入口预览，不是独立素材；盘点以已提交 v1.16 为准。';
  if (['character','animation','expression'].includes(resource.category)) resource.suggestedParams = '建议方案待确认：身体与表情独立制作序列帧，尺寸、帧率及时长待确认。';
}
