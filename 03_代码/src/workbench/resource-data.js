/* 资源目录：稳定 ID 与路径用于后续查找、预览和替换。 */
const RESOURCE_CATEGORIES = [
  { id: 'character', name: '角色', description: '游戏内绘制的小鸟角色及配色；预览副本，当前渲染仍由游戏代码执行。' },
  { id: 'animation', name: '动画', description: '按角色动作、对象与场景、过场、页内动效登记；区分 v1.16 程序表现与策划缺口。' },
  { id: 'expression', name: '表情', description: '角色的正常、答对及答错表情，当前由程序绘制。' },
  { id: 'accessory', name: '配件', description: '角色造型中由程序绘制的配件图层，并非独立素材。' },
  { id: 'scene', name: '场景', description: '游戏 Canvas 绘制场景；当前由代码绘制，后续可在此增加场景快照和替换版本。' },
  { id: 'icon', name: '图标', description: '30 个看图题 SVG 预览副本与 7 个待制作的局前科目图标，分组登记。' },
  { id: 'ui', name: 'UI', description: '游戏题目栏、答案块、计分卡等界面；现有实现为 HTML/CSS，可从此查看游戏页面。' },
  { id: 'audio', name: '音频', description: '倒计时音频文件与 Web Audio 程序合成音效。' },
  { id: 'question', name: '题库', description: '题目目前以内嵌数据存在游戏主文件；此入口指向实际运行源，未复制或改写题库。' },
  { id: 'recommendation', name: '建议待确认', description: '盘点中提出的建议，并非已确认需求；交付规格待确认。' },
  { id: 'mode', name: '模式缺口', description: '新模式相关资源坑位；表现形式及资源明细待确认。' }
];
const RESOURCE_GAME_BASE = '已提交 v1.16（2b55ec4）';
const PLANNING_SOURCE = {
  home:'《游戏主界面需求 v1.0》', setup:'《开局配置与准备需求 v1.0》', result:'《对局中断与结算需求 v1.0》',
  height:'《模式设计：冲顶大战 v1.1》', team:'《模式设计：2v2 协作对战 v1.1》',
  school:'《模式设计：升学模式 v1.1》', quiz:'《竞技模式设计说明 v1.1》'
};
const PLANNED_RESOURCE_FORMATS = {
  animation:'动效需求', audio:'音频需求', icon:'科目图标', scene:'场景表现', ui:'界面组件／状态', mode:'模式需求'
};
const CHARACTER_ANIMATION_COLORS = ['yellow','teal','blue','purple'];
const CHARACTER_ANIMATION_SOURCE = '《动画需求清单 v1.0》';
// 一个编号对应一套动作设计；已有四色程序参考保留原 ID，其余使用共用制作卡。
const CHARACTER_ANIMATIONS = [
  { code:'G0', name:'开场打招呼', scope:'四模式', trigger:'每局配置完成进入场景时播放；重开与单人也播，不跳过，播完转 G1。', id:'ANIM-ROUND-GREETING', note:'v1.16 的 roundCard 卡片不是打招呼动作。' },
  { code:'G1', name:'待机', scope:'四模式＋主界面', trigger:'开场后、等待出题或判定时循环。', legacy:'IDLE', note:'v1.16 程序参考：呼吸与轻晃。' },
  { code:'G2', name:'上跳·轻跳', scope:'四模式', trigger:'短距离上跳作答；知识抢答顶选科目也复用。只做上跳，触块由特效表现。', legacy:'JUMP', note:'v1.16 有起跳程序表现。' },
  { code:'G3', name:'上跳·飞升', scope:'仅答题冲顶', trigger:'低处玩家扑腾飞向答案，最长 3 秒。', id:'ANIM-HEIGHT-FLY-HIT', note:'与 G2 分开制作；循环与收尾结构待定，撞击由特效表现。' },
  { code:'G4', name:'答对表演', scope:'四模式', trigger:'答对揭晓时播，配合穿盒与彩纸。', legacy:'CORRECT', note:'v1.16 的表情、星星等程序反馈只作节奏参考，不是正式身体动画。' },
  { code:'G5', name:'答错·受击表演', scope:'四模式', trigger:'撞错盲盒；合伙竞答 T1（拳头或掉落方块命中）也复用。', legacy:'WRONG', note:'v1.16 有静态受击姿势及表情，不是正式身体动画。T1 仅用特效区分伤害来源。' },
  { code:'G6', name:'下落·答对', scope:'四模式', trigger:'答对表演后欢快下落，按模式规则落位；冲顶落稳上一级。', id:'ANIM-HEIGHT-RISE-LAND', note:'与 G7 分开制作；不改变各模式的得分与进度规则。' },
  { code:'G7', name:'下落·答错', scope:'四模式', trigger:'受击后以不同姿态下落；冲顶降一级或按规则原位落稳。', id:'ANIM-HEIGHT-FALL-LAND', note:'未撞者保持原位，不另立动作。' },
  { code:'M1', name:'入口选中', scope:'主界面', trigger:'选中模式入口时播放；四入口复用，与待机区分。', id:'ANIM-MENU-SELECT', note:'底框抬高归 UI-MODE-FOCUS。' },
  { code:'T1', name:'被击受击', scope:'合伙竞答', trigger:'拳头或掉落方块命中，仅靠特效区分来源。', reuse:'G5' },
  { code:'T3', name:'待救援循环', scope:'合伙竞答', trigger:'生命归零后原地疲惫等待，循环至回归或对局结束。', id:'ANIM-TEAM-RESCUE-IDLE', note:'救援进度及玩家标识归 UI-TEAM-RESCUE-STATE。' },
  { code:'T4', name:'复活回归', scope:'合伙竞答', trigger:'救援达标且比赛继续时，下一题以 1 命回归。', id:'ANIM-TEAM-REVIVE', note:'与 T3 待救援循环分开。' },
  { code:'E1', name:'胜利庆祝', scope:'四模式共用', trigger:'胜者或胜队结算前表演；知识抢答冠军演出复用。', id:'ANIM-RESULT-WIN-CELEBRATE', note:'v1.16 冠军悬浮、拍翅及表情是程序参考；正式四色动作缺失，时长上限待定。' },
  { code:'E2', name:'不情愿的庆祝', scope:'四模式共用', trigger:'未获胜方轻松地配合庆祝；合伙平局双方播 E1，不播 E2。', id:'ANIM-RESULT-RELUCTANT-CELEBRATE', note:'正式时长上限待定，不新增结算页。' },
  { code:'E3', name:'毕业表演', scope:'升学挑战', trigger:'毕业考试通过后，在对局内毕业过场播放。', id:'ANIM-SCHOOL-GRADUATION-ACTION', note:'不等于毕业过场整体或结算页颁证；颁证时角色复用 G1 或 G4。' }
];
const plannedResources = (category, group, source, entries) => entries.map(([id,name,note, format]) => ({
  id, name, category, group, source, note, format:format || PLANNED_RESOURCE_FORMATS[category], status:'缺失', planningGap:true, previewKind:'无独立预览'
}));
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
  ...CHARACTER_ANIMATIONS.filter(({ reuse }) => !reuse).flatMap((action) => {
    const { code, name, legacy, id, trigger, note } = action;
    if (!legacy) return plannedResources('animation','角色动作',CHARACTER_ANIMATION_SOURCE,[[id,`${code} · ${name}`,`${trigger} ${note}`,'角色动作制作位（四色）']]).map((item) => ({ ...item, actionCode:code }));
    return CHARACTER_ANIMATION_COLORS.map((role) => {
      const color = {yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'}[role];
      const sample = code === 'G2' && role === 'blue';
      return { id:`ANIM-${role.toUpperCase()}-${legacy}`, name:`${code} · ${color}小鸟 · ${name}`, category:'animation', group:'角色动作', role, actionCode:code, source:`${CHARACTER_ANIMATION_SOURCE}及${RESOURCE_GAME_BASE}`, format:'程序参考／正式动作待制作', path:'../index.html', status:'程序表现待抽离', previewKind:'程序代表帧', note:`${note} 正式动作未交付。${sample ? ' 蓝鸟已有 12 帧试样，姿态幅度待验收；历史试样含触块表现，只供参考。' : ''}`, ...(sample ? { preview:'./previews/blue-light-jump-sample.png' } : {}) };
    });
  }),
  ...CHARACTER_ANIMATION_COLORS.flatMap((role)=>[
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
    ['UI-QUESTION','题目栏与计时条'],['UI-ANSWER','答案盲盒'],['UI-SCORE','玩家计分卡'],['UI-MENU','游戏菜单与设置'],
    ['UI-BOTTOM','底部信息栏'],['UI-FLOAT','答题飘字反馈']
  ].map(([id,name])=>({id,name,category:'ui',source:'游戏界面由 index.html 内联 HTML/CSS 实现',format:'网页界面',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'独立 UI 源素材及交付规格待确认。'})),
  ...[
    ['UI-ROUND','知识抢答·开场与关卡过场','roundCard／rcMask','v1.16 开局与每跨 12 轮使用同一套暗场和关卡卡片；不是四模式的局前配置动效或升年级过场。'],
    ['UI-FINALE','知识抢答·冠军登场表演','startFinale()／drawFinale()','v1.16 放大冠军鸟悬浮拍翅，搭配王冠和彩带，最长约 4.2 秒；同分冠军合并展示。使用已有角色组合表现，不新增独立庆祝素材。'],
    ['ANIM-RESULT-REVEAL','结算成绩区淡入／展开','startFinale()／skipFinale()／#result.dimmed','v1.16 知识抢答实现冠军表演淡出与小红花榜淡入；其他模式及颁证后展开成绩的接入尚未实现。']
  ].map(([id,name,method,note])=>({id,name,category:'animation',group:id==='ANIM-RESULT-REVEAL'?'页内动效':'过场',source:`${RESOURCE_GAME_BASE}：${method}`,format:'程序动画',path:'../index.html',status:'程序表现待抽离',previewKind:'无独立预览',note})),
  {id:'UI-RESULT',name:'知识抢答·小红花结算界面',category:'ui',group:'结算与中断状态',source:`${RESOURCE_GAME_BASE}：finish()／#rankList`,format:'网页界面',path:'../index.html',status:'程序表现待抽离',previewKind:'无独立预览',note:'v1.16 已有小红花榜，第一行金色高亮；同分冠军会在表演中合并，但榜单仍逐行顺序编号。四模式通用焦点和返回流程另见 UI-RESULT-OPERATIONS。'},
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
    ['AUD-QUESTION-VOICE','题干自动朗读','audio','缺失','题目展示后自动朗读题干一次，计入倒计时；不朗读答案、不重播。计时 MP3 与答题音效不是该资源。'],
    ['UI-PROMPT-IMAGE','题干大图展示','ui','缺失','题干文字下方预留独立大图区，外置图片按比例完整展示，不与文字挤在同一行，也不挤占答案区。属于共用题面状态，不另计页面。'],
    ['UI-ANSWER-IMAGE','答案辅助图片展示','ui','缺失','对应答案方块内同时展示文字和可选外置辅助图片，不受配音开关影响。属于共用题面状态，不另计页面。'],
    ['UI-QUESTION-POOL-GUARD','题目范围与题量不足提示','ui','程序表现待抽离','v1.16 已有题库可用量提示及轮数限制；需适配单一年级、科目范围和配音筛题后的题量，不足一局时提示调整范围或关闭配音。'],
    ['ANIM-QUESTION-REVEAL','题干与答案块错落展示','animation','程序表现待抽离','v1.16 已实现题干先显示、约 0.5 秒后答案块按 45ms 错落弹出的程序动效；属于题目呈现动效，不是角色动画。本次题库需求未新增角色动画。']
  ].map(([id,name,category,status,note])=>({id,name,category,status,note,source:'《题库与题目呈现需求 v1.0》及已提交 v1.16',format:category==='animation'?'程序动画':'需求功能/资源',path:'../index.html',previewKind:category==='animation'?'v1.16 程序表现':'无独立预览'})),
  ...[
    ['MODE-SELECT','四模式选择入口','v1.16 只有单一竞技配置菜单。四入口主题与焦点见 UI-MODE-FOCUS；选中角色动效见 ANIM-MENU-SELECT。',PLANNING_SOURCE.home],
    ['MODE-2V2','合伙竞答（2v2）分队与对局状态','v1.16 无固定红蓝组、个人生命、队伍能量或救援进度；角色动作、拳头与方块特效分开登记。',PLANNING_SOURCE.team],
    ['MODE-HEIGHT','冲顶大战高度与排名表现','v1.16 无目标级数、台阶升降、全员同屏镜头或按最终级数排名；含目标提示、玩家身份与级数等页内状态。主界面入口名称为「答题冲顶」。',PLANNING_SOURCE.height],
    ['MODE-PROMOTION','升学挑战年级与考试状态','v1.16 无年级进度、升年级与毕业考试；普通进度和考试错题额度分别呈现，过场另列。',PLANNING_SOURCE.school],
    ['MODE-GRADUATE','升学挑战毕业、止步与颁证流程','v1.16 无毕业、止步颁证与成长记录；毕业表演在对局内，颁证在结算页，证书底板另列。',PLANNING_SOURCE.school],
    ['MODE-RESULT','新模式的结算成绩区','v1.16 只有知识抢答小红花榜；冲顶级数榜、合伙队伍／个人结果（含平局）、升学成长记录与证书呈现尚缺。此处登记成绩区，不重复建结算页或动画。',PLANNING_SOURCE.result]
  ].map(([id,name,note,source])=>({id,name,category:'mode',status:'缺失',note,source,format:'模式需求',previewKind:'无预览'})),
  ...plannedResources('ui','主界面状态',PLANNING_SOURCE.home,[
    ['UI-MODE-FOCUS','四个模式入口的聚焦与选中状态','四个主题入口共用状态规则：选中底框抬高，旧入口底框和小鸟恢复，新入口同步切换；首次默认知识抢答，从首个配置环节返回时恢复原焦点。不是四张独立页面。']
  ]),
  ...plannedResources('ui','局前配置',PLANNING_SOURCE.setup,[
    ['UI-SETUP-OPTIONS','局前配置选项及焦点状态','题数、目标级数、起始年级和人数依模式分步呈现，覆盖未选中、聚焦和已确认。v1.16 的同页人数、轮次和年级按钮可作组件参考，不等同于新流程。'],
    ['UI-SETUP-GRADE-CARDS','起始年级页卡','六个年级页卡，按题库实际覆盖显示科目缩略图；复用七科目图标，不为每个年级另制图标。v1.16 为文字多选，不是页卡。'],
    ['UI-SETUP-MOTION-READY','体感准备区及角色展示状态','涵盖等待识别、已识别、已准备及自动分配角色的展示；合伙竞答附固定分队标识，不设自由分队或独立选角页。'],
    ['UI-SETUP-SUBJECT-BRICK','科目砖滚动区与站位','仅知识抢答在体感准备后使用；科目砖复用答案方块视觉，使用七科图标，最多四块落位。v1.16 仅有文字科目选择，不含体感选科。']
  ]),
  ...plannedResources('animation','对象与场景动效',PLANNING_SOURCE.setup,[
    ['ANIM-SETUP-SUBJECT-BRICK','科目砖循环滚动、选中上移与固定','科目砖从左向右循环，经玩家头顶，被撞选后上移固定并离开滚动队列。使用同一套科目砖，不将各科、各玩家的相同表现重复登记。'],
    ['ANIM-SETUP-SUBJECT-LAND','体感选科·上砖落位衔接','保留角色上砖并等待其他人的场内落位；起跳复用 G2，不另立角色帧动画。此项只登记场景中的落点与站位衔接。']
  ]),
  ...plannedResources('icon','科目图标',PLANNING_SOURCE.setup,[
    ['ICON-SUBJECT-CHINESE','科目图标·语文'], ['ICON-SUBJECT-MATH','科目图标·数学'], ['ICON-SUBJECT-SCIENCE','科目图标·科学'],
    ['ICON-SUBJECT-MORALS','科目图标·品德'], ['ICON-SUBJECT-ENGLISH','科目图标·英语'],
    ['ICON-SUBJECT-COMPUTER','科目图标·计算机'], ['ICON-SUBJECT-EXTRA','科目图标·课外']
  ].map(([id,name])=>[id,name,'起始年级页卡缩略图与体感选科科目砖共用；v1.16 科目入口是文字，不得把现有看图题 SVG 当作这套图标。'])),
  ...plannedResources('scene','冲顶大战场景',PLANNING_SOURCE.height,[
    ['SCENE-HEIGHT-STEPS','冲顶大战·飞升台阶与高度环境','台阶、远近景和低处到高空的背景作为同一飞升场景系统；现有场景可评估复用，不按台阶级数重复列图。']
  ]),
  ...plannedResources('animation','对象与场景动效',PLANNING_SOURCE.height,[
    ['ANIM-HEIGHT-CAMERA','冲顶大战·镜头平滑跟随与拉远','各角色落稳后才平滑调整统一镜头，让全员同屏；题干、时钟与答案仍保持可读。属于镜头／场景动效，不是角色缩放动作。']
  ]),
  ...plannedResources('ui','对局状态',PLANNING_SOURCE.team,[
    ['UI-TEAM-RESCUE-STATE','合伙竞答·待救援与待复活状态','在原位保留队伍标识，清楚区分在场、待救援、下一题待回归；待救援者不生成可作答方块，显示救援进度及门槛。不列为独立动画或页面。'],
    ['UI-TEAM-SUDDEN-DROP','合伙竞答·第 25 题阶段提示','第 25 题前提示正确方块不撞就会下落；之后保留阶段标识，并区分不同伤害来源。不是独立页面。']
  ]),
  ...plannedResources('animation','对象与场景动效',PLANNING_SOURCE.team,[
    ['ANIM-TEAM-FIST','合伙竞答·伸缩拳头充能与出拳','两队共用同类装置：答对为对手上方拳头充能，单方蓄满后向目标出拳；充能位置、形态及遮挡处理待设计。不是小鸟的出拳动作。'],
    ['ANIM-TEAM-CANCEL','合伙竞答·同题进攻抵消','双方同题充满时两个进攻抵消，显示提示，不播放任何玩家的进攻受击。具体表现待设计，不预设拳头实体互撞。'],
    ['ANIM-TEAM-BOX-DROP','合伙竞答·未撞正确方块掉落','第 25 题起，仅倒计时结束时未撞掉的正确答案方块落下；复用既有答案方块，不新加一个对象。方块下落与小鸟受击是不同表现。']
  ]),
  ...plannedResources('audio','合伙竞答反馈音效',PLANNING_SOURCE.team,[
    ['AUD-TEAM-ATTACK','合伙竞答·拳头进攻音效','区分充能、出拳与命中反馈；现有程序答题音效不能证明团队进攻音效已实现，拆分规格待定。'],
    ['AUD-TEAM-CANCEL','合伙竞答·进攻抵消音效','区分进攻抵消与单方命中，音色和音效数量待设计。'],
    ['AUD-TEAM-BOX-DROP','合伙竞答·方块掉落音效','用于正确方块在决胜阶段的下落及命中；实际音效拆分待定。'],
    ['AUD-TEAM-RESCUE','合伙竞答·救援与复活音效','区分救援反馈和攻击／掉落，实际音效拆分待定。']
  ]),
  ...plannedResources('animation','过场',PLANNING_SOURCE.result,[
    ['ANIM-FINALE-HEIGHT','冲顶大战·胜负表演过场','单人或并列冠军庆祝，其他玩家不情愿庆祝；串联共用庆祝动作后进入成绩区。'],
    ['ANIM-FINALE-TEAM','合伙竞答·胜负／平局表演过场','胜队两人庆祝、败队不情愿庆祝；平局两队共同庆祝。串联共用动作，不按队色重复建资产。']
  ]),
  ...plannedResources('animation','过场',PLANNING_SOURCE.school,[
    ['ANIM-SCHOOL-PROMOTION','升学挑战·升年级过场','普通年级达标、揭晓后，轻量成绩单提示升入下一年级，随后年级进度归零。不是 v1.16 竞技分关卡片，可评估复用过场结构。'],
    ['ANIM-SCHOOL-GRADUATE','升学挑战·学段毕业表演','毕业考试通过后，在对局内播放毕业表演；16 年级大学毕业是本局终点，较低学段表演后进入结算或继续升学待确认。四学段复用程度待设计，不与结算页颁证动效混计。']
  ]),
  ...plannedResources('ui','对局状态',PLANNING_SOURCE.school,[
    ['UI-SCHOOL-ENTRY','升学挑战·入学／年级／考试开始提示','提示年级、目标和操作；考试准备说明考试资源，不把入学标题视为另一个结算页。'],
    ['UI-SCHOOL-ANSWER-SELECTION','升学挑战·答案选择与揭示状态','单人先左右移动选择再跳跃提交；初始无选项、选中及锁定揭示均为答题页内状态。复用答案盲盒视觉。']
  ]),
  ...plannedResources('animation','页内动效',`${PLANNING_SOURCE.school}及${PLANNING_SOURCE.result}`,[
    ['ANIM-SCHOOL-CERTIFICATE','升学挑战·结算页颁证动效','普通年级止步或毕业考试失败在成绩区展开前播放；通用颁证表现复用，不按学段拆成四段。毕业表演仍在对局内另列。']
  ]),
  ...plannedResources('ui','升学证书底板',`${PLANNING_SOURCE.school}及${PLANNING_SOURCE.result}`,[
    ['UI-CERTIFICATE-PRIMARY','小学证书底板','同学段各年级共用，明确标注小学及对应年级。','证书底板'],
    ['UI-CERTIFICATE-MIDDLE','初中证书底板','同学段各年级共用，明确标注初中及对应年级。','证书底板'],
    ['UI-CERTIFICATE-HIGH','高中证书底板','同学段各年级共用，明确标注高中及对应年级。','证书底板'],
    ['UI-CERTIFICATE-UNIVERSITY','大学证书底板','同学段各年级共用，明确标注大学及对应年级。','证书底板'],
    ['UI-CERTIFICATE-ENCOURAGEMENT','鼓励奖状','从起始年级挑战但尚未完成任何年级时使用，不标注年级。','奖状底板']
  ]),
  ...plannedResources('ui','结算与中断状态',PLANNING_SOURCE.result,[
    ['UI-RESULT-OPERATIONS','通用结算操作及焦点状态','再来一局为默认焦点并重走完整配置；返回主界面恢复本模式焦点。v1.16 已有两个按钮，但再来一局直接开新局，返回旧配置菜单，不是此状态与流程。'],
    ['UI-PAUSE','对局暂停界面','继续或结束本局返回主界面，暂停冻结题目、倒计时和动画；退出作废不结算，不另建中断提示页。'],
    ['UI-MOTION-DROPOUT','体感断流与恢复状态','在玩家位置显示识别丢失和恢复，不作为独立页面；全员断流按中止处理，不展示结算。']
  ]),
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

/* 仅复核定义与关联文件均未改变的旧节点；本次新增节点直接声明状态。 */
const RESOURCE_STATUS_REVIEW_BASE = 'f3fc58c9d4a25f7806f079f06a4b8a4be597477e';
const RESOURCE_REVIEW_IDS = new Set([
  'Q-IMAGE-INLINE','Q-IMAGE-EXTERNAL','Q-ANSWER-IMAGE','Q-VOICE','UI-QUESTION-AUDIO','AUD-QUESTION-VOICE',
  'UI-PROMPT-IMAGE','UI-ANSWER-IMAGE','UI-QUESTION-POOL-GUARD','ANIM-QUESTION-REVEAL',
  'ANIM-BOX-HIT','ANIM-BOX-MISS','UI-ANSWER','UI-MENU','AUD-TIMER-LOOP',
  'AUD-SFX-CORRECT','AUD-SFX-WRONG','AUD-SFX-WIN','AUD-SFX-LEVEL','AUD-SFX-FINALE'
]);
const RESOURCE_DEFINITION_REVIEW_BASE = 'c1a463b98712e1ad09c7e303a3ed0a2ec8377e2a';
const RESOURCE_DEFINITION_REVIEW_IDS = new Set([
  'UI-ROUND','UI-FINALE','UI-RESULT','MODE-SELECT','MODE-2V2','MODE-HEIGHT','MODE-PROMOTION','MODE-GRADUATE','MODE-RESULT'
]);
for (const resource of RESOURCES) {
  if (/^ICON-\d{3}$/.test(resource.id) || (resource.category === 'audio' && resource.id.startsWith('AUD-SFX-'))) resource.status = '程序表现待抽离';
  if (['character', 'scene', 'accessory', 'animation', 'expression', 'ui'].includes(resource.category) && !resource.id.endsWith('PREVIEW') && (!resource.status || resource.status === '待确认')) resource.status = '程序表现待抽离';
  if (!resource.status) resource.status = '待确认';
  if (RESOURCE_REVIEW_IDS.has(resource.id)) resource.reviewBase = RESOURCE_STATUS_REVIEW_BASE;
  // 定义变更已独立提交，后续提交只复核状态，不改节点与关联游戏文件。
  if (RESOURCE_DEFINITION_REVIEW_IDS.has(resource.id)) resource.reviewBase = RESOURCE_DEFINITION_REVIEW_BASE;
  // 题图和朗读条目的新定义已提交；复核后仍缺独立素材与实现。
  if (['AUD-QUESTION-VOICE','UI-PROMPT-IMAGE','UI-ANSWER-IMAGE'].includes(resource.id)) resource.reviewBase = '04b395a9c782f6f80d3ab2c876c154901b856b37';
  // G/M/T/E 角色动作及选科落位：按新定义复核，试样与程序表现不算正式交付。
  if (resource.actionCode || resource.id === 'ANIM-SETUP-SUBJECT-LAND') resource.reviewBase = '713868ef91c9eb10b4aba1193d4dcff8ebeacf84';
  if (resource.id === 'AUD-TIMER-LOOP') { resource.status = '已接入'; resource.actualParams = '游戏运行时循环播放；播放音量设置为 1.0。'; resource.note = '已提交 v1.16 通过 audio 元素引用 timer-loop.mp3。'; }
  if (!resource.note) resource.note = '游戏运行入口预览，不是独立素材；盘点以已提交 v1.16 为准。';
  if (['character','expression'].includes(resource.category) || /^ANIM-(YELLOW|TEAL|BLUE|PURPLE)-/.test(resource.id) || resource.id.startsWith('ANIM-BOX-') || resource.id === 'ANIM-QUESTION-REVEAL') resource.suggestedParams = '建议方案待确认：身体与表情独立制作序列帧，尺寸、帧率及时长待确认。';
}
