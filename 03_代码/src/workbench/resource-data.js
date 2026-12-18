/* 资源目录：稳定 ID 与路径用于后续查找、预览和替换。 */
const RESOURCE_CATEGORIES = [
  { id: 'character', name: '角色', description: '正式小鸟角色三视图；尚未被游戏调用的原图标为储备。' },
  { id: 'animation', name: '动画', description: '只统计独立角色动作；每个动作下登记四色版本。' },
  { id: 'effect', name: '特效', description: '盲盒、命中与场景特效，不计入角色动作。' },
  { id: 'motion', name: '其他动效', description: '过场、镜头、对象衔接和页内动效，不计入角色动作。' },
  { id: 'expression', name: '表情', description: '角色的正常、答对及答错表情，当前由程序绘制。' },
  { id: 'scene', name: '场景', description: '局前使用湖畔 PNG 背景；知识抢答场景含程序绘制内容，具体以各资源条目为准。' },
  { id: 'icon', name: '图标', description: '局前科目图标；规范版题图统一登记在题库。' },
  { id: 'audio', name: '音频', description: '倒计时音频文件与 Web Audio 程序合成音效。' },
  { id: 'question', name: '题库', description: '历史迁移参考与技术规范；当前正式题库和图库见首页题库管理。' },
  { id: 'recommendation', name: '建议待确认', description: '盘点中提出的建议，并非已确认需求；交付规格待确认。' },
  { id: 'mode', name: '模式缺口', description: '新模式相关资源坑位；表现形式及资源明细待确认。' }
];
const RESOURCE_GAME_BASE = '线上 PC v1.18（024600a）；既有程序表现沿用 v1.16';
const PLANNING_SOURCE = {
  setup:'《开局配置与准备需求 v1.0》', result:'《对局中断与结算需求 v1.0》',
  height:'《模式设计：冲顶大战 v1.1》', team:'《模式设计：2v2 协作对战 v1.1》',
  school:'《模式设计：升学模式 v1.1》'
};
const PLANNED_RESOURCE_FORMATS = {
  animation:'动效需求', effect:'特效需求', motion:'动效需求', audio:'音频需求', icon:'科目图标', scene:'场景表现', mode:'模式需求'
};
const CHARACTER_ANIMATION_COLORS = ['yellow','teal','blue','purple'];
const CHARACTER_PROFILE_SOURCE = '《角色性格与命名 v1.2》';
// 性格只指导演出，不改变角色机制或已有动作编号。
const CHARACTER_PROFILES = {
  yellow: { name:'闹闹', color:'黄色小鸟', traits:'运动、勇敢', personality:'精力旺盛，敢抢先，动作最快、幅度最大。', performances:['小踏步，尾羽急抖','连跳展翅欢叫','炸毛后抖羽昂头','弹跳扑翅长鸣','垂尾背坐，敷衍扑翅'] },
  teal: { name:'皮皮', color:'青绿色小鸟', traits:'好胜、调皮', personality:'爱显摆、输了嘴硬，总比别人多一个小动作。', performances:['转头侦察，单脚换重心','挺胸眨眼，得意甩尾','缩成球再梳羽，装没事','昂首踱步，长叫收尾','慢半拍扑翅，尾羽急抖'] },
  blue: { name:'聪聪', color:'蓝色小鸟', traits:'好奇、知识渊博', personality:'沉稳、爱琢磨，答对不张扬，答错会反思。', performances:['平稳呼吸，歪头思考','点头半展翅','收羽低头，再抬头恢复','半展翅缓挥，点头致意','跟节拍认真扑翅'] },
  purple: { name:'乐乐', color:'紫色小鸟', traits:'音乐、自信', personality:'自带节拍，待机也有律动，把起跳和庆祝当表演。', performances:['摇摆点头，尾羽跟拍','半转身鸣唱，展翅定格','仰头张喙，再抖羽微笑','踏拍展翅，昂头长鸣','摊翅跟拍，演成一场秀'] }
};
const CHARACTER_ANIMATION_SOURCE = '《动画需求清单 v1.0》';
// 一个编号对应一套动作设计；各角色版本分别登记，保留既有节点 ID。
const CHARACTER_ANIMATIONS = [
  { code:'G0', name:'开场打招呼', scope:'四模式', trigger:'每局配置完成进入场景时播放；重开与单人也播，不跳过，播完转 G1。', id:'ANIM-ROUND-GREETING', note:'v1.16 的 roundCard 卡片不是打招呼动作。' },
  { code:'G1', name:'待机', scope:'四模式＋主界面', trigger:'开场后、等待出题或判定时循环。', legacy:'IDLE', note:'v1.16 程序参考：呼吸与轻晃。' },
  { code:'G2', name:'上跳·轻跳', scope:'四模式', trigger:'短距离上跳作答；知识抢答顶选科目也复用。只做上跳，触块由特效表现。', legacy:'JUMP', note:'线上 PC v1.18 已有答题跳跃和程序跳选科目；正式 G2 未接入。' },
  { code:'G3', name:'上跳·飞升', scope:'仅答题冲顶', trigger:'低处玩家扑腾飞向答案，最长 3 秒。', id:'ANIM-HEIGHT-FLY-HIT', note:'与 G2 分开制作；循环与收尾结构待定，撞击由特效表现。' },
  { code:'G4', name:'答对表演', scope:'四模式', trigger:'答对揭晓时播，配合穿盒与彩纸。', legacy:'CORRECT', note:'知识抢答已有闹闹答对起跳与下落序列，登记于 G2／G6；不据此认定独立 G4 表演已完成。' },
  { code:'G5', name:'答错·受击表演', scope:'四模式', trigger:'撞错盲盒；组队竞答 T1（拳头或掉落方块命中）也复用。', legacy:'WRONG', note:'知识抢答已有闹闹答错起跳与下落序列，登记于 G2／G7；不据此认定独立 G5 或组队竞答 T1 已完成。' },
  { code:'G6', name:'下落·答对', scope:'四模式', trigger:'答对表演后欢快下落，按模式规则落位；冲顶落稳上一级。', id:'ANIM-HEIGHT-RISE-LAND', note:'与 G7 分开制作；不改变各模式的得分与进度规则。' },
  { code:'G7', name:'下落·答错', scope:'四模式', trigger:'受击后以不同姿态下落；冲顶降一级或按规则原位落稳。', id:'ANIM-HEIGHT-FALL-LAND', note:'未撞者保持原位，不另立动作。' },
  { code:'M1', name:'入口选中', scope:'主界面', trigger:'选中模式入口时播放；四入口复用，与待机区分。', id:'ANIM-MENU-SELECT', note:'PC v1.18 有底框抬高与程序小鸟选中反馈；正式 M1 动作仍缺失，底框归 UI 页面总览。' },
  { code:'T1', name:'被击受击', scope:'组队竞答', trigger:'拳头或掉落方块命中，仅靠特效区分来源。', reuse:'G5' },
  { code:'T3', name:'待救援循环', scope:'组队竞答', trigger:'生命归零后原地疲惫等待，循环至回归或对局结束。', id:'ANIM-TEAM-RESCUE-IDLE', note:'救援进度及玩家标识见 UI 页面总览「组队竞答对局」。' },
  { code:'T4', name:'复活回归', scope:'组队竞答', trigger:'救援达标且比赛继续时，下一题以 1 命回归。', id:'ANIM-TEAM-REVIVE', note:'与 T3 待救援循环分开。' },
  { code:'E1', name:'胜利庆祝', scope:'四模式共用', trigger:'胜者或胜队结算前表演；知识抢答冠军演出复用。', id:'ANIM-RESULT-WIN-CELEBRATE', note:'v1.63 知识抢答结算嵌入闹闹、皮皮动作；聪聪、乐乐暂回退闹闹，动态与逐帧验收待完成。' },
  { code:'E2', name:'不情愿的庆祝', scope:'四模式共用', trigger:'未获胜方轻松地配合庆祝；合伙平局双方播 E1，不播 E2。', id:'ANIM-RESULT-RELUCTANT-CELEBRATE', note:'正式时长上限待定，不新增结算页。' },
  { code:'E3', name:'毕业表演', scope:'升学挑战', trigger:'毕业考试通过后，在对局内毕业过场播放。', id:'ANIM-SCHOOL-GRADUATION-ACTION', note:'不等于毕业过场整体或结算页颁证；颁证时角色复用 G1 或 G4。' }
];
const plannedResources = (category, group, source, entries) => entries.map(([id,name,note, format]) => ({
  id, name, category, group, source, note, format:format || PLANNED_RESOURCE_FORMATS[category], status:'缺失', planningGap:true, previewKind:'无独立预览'
}));
const RESOURCES = [
  { id:'SCENE-TEAM-RESULT-261218', name:'组队竞答结算素材', category:'scene', group:'组队竞答', source:'TeamQuiz-DevKit-261218-v2 / 30_result / PAGE30', format:'JPG、PNG、WOFF2', type:'结算场景与四色角色静帧', path:'../assets/ui/team-result/lake.jpg', previews:[{label:'湖岸背景',path:'../assets/ui/team-result/lake.jpg'},{label:'红胜台',path:'../assets/ui/team-result/red/podium.png'},{label:'蓝胜台',path:'../assets/ui/team-result/blue/podium.png'},{label:'平局台',path:'../assets/ui/team-result/draw/podium.png'},{label:'返回焦点',path:'../assets/ui/team-result/common/home_focus.png'},{label:'重玩焦点',path:'../assets/ui/team-result/common/retry_focus.png'}], status:'待确认', note:'v1.108 本地接入 V2 三态台面、角色静帧、特效、按钮焦点图和字体；按 PAGE30 坐标布局，动态及线上状态以实际核验为准。' },
  ...[
    ['CHAR-BIRD-YELLOW', 'yellow'],
    ['CHAR-BIRD-TEAL', 'teal'],
    ['CHAR-BIRD-BLUE', 'blue'],
    ['CHAR-BIRD-PURPLE', 'purple']
  ].map(([id, role], index) => {
    const profile = CHARACTER_PROFILES[role];
    const previews = ['正面', '侧面', '背面'].map(label => ({
      label, path: `../assets/characters/official-turnarounds/角色${index + 1}_${label}.png`
    }));
    return { id, name:`${profile.name} · ${profile.color}`, category:'character', role,
      source:'正式角色三视图原图', format:'PNG 三视图 · 1024 × 1024',
      type:'正式角色三视图', path:previews[0].path, previews, status:'待确认',
      note:'v1.21 局前改用 PAGE-01 素材包中的角色图；本组三视图保留原图参考，接入状态不因工作台展示而改变。' };
  }),
  ...[
    ['ANIM-BOX-HIT','正确盲盒反馈','游戏代码：答案块正确反馈'],
    ['ANIM-BOX-MISS','错误盲盒反馈','游戏代码：答案块错误反馈']
  ].map(([id,name,source])=>({id,name,category:'effect',group:'盲盒反馈',source,format:'程序动画',path:'../index.html',status:'程序表现待抽离',previewKind:'程序预览',note:'由游戏运行时绘制/驱动，不是独立特效素材。'})),
  ...CHARACTER_ANIMATIONS.filter(({ reuse }) => !reuse).flatMap((action) => {
    const { code, name, legacy, id, trigger, note } = action;
    return CHARACTER_ANIMATION_COLORS.map((role, index) => {
      const color = {yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'}[role];
      const sample = code === 'G2' && role === 'blue';
      const title = `${code} · ${color}小鸟 · ${name}`;
      // 原共用制作位沿用原 ID，其余三色独立登记；都不是已制作素材。
      if (!legacy) {
        const slotId = index === 0 ? id : `${id}-${role.toUpperCase()}`;
        return { ...plannedResources('animation','角色动作',CHARACTER_ANIMATION_SOURCE,[[slotId,title,`${trigger} ${note}`,'角色动作制作位']])[0], role, actionCode:code };
      }
      return { id:`ANIM-${role.toUpperCase()}-${legacy}`, name:title, category:'animation', group:'角色动作', role, actionCode:code, source:`${CHARACTER_ANIMATION_SOURCE}及${RESOURCE_GAME_BASE}`, format:'程序参考／正式动作待制作', path:'../index.html', status:'程序表现待抽离', previewKind:'程序代表帧', note:`${note} 正式动作未交付。${sample ? ' 蓝鸟已有 12 帧试样，姿态幅度待验收；历史试样含触块表现，只供参考。' : ''}`, ...(sample ? { preview:'./previews/blue-light-jump-sample.png' } : {}) };
    });
  }),
  ...CHARACTER_ANIMATION_COLORS.flatMap((role)=>[
    {id:`FACE-${role.toUpperCase()}-NORMAL`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·正常表情`,category:'expression',role,source:`游戏代码：B9.${role} 图层 / b9Head()`,format:'程序绘制',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'表情随角色由程序绘制，不是独立素材。'},
    {id:`FACE-${role.toUpperCase()}-HAPPY`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·答对表情`,category:'expression',role,source:'游戏代码：b9Head(mood="happy") / b9MoodIcon()',format:'程序绘制',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'答对闭眼笑脸及头顶星星；当前无单独表情文件。'},
    {id:`FACE-${role.toUpperCase()}-SAD`,name:`${({yellow:'黄色',teal:'青绿色',blue:'蓝色',purple:'紫色'})[role]}角色·答错表情`,category:'expression',role,source:'游戏代码：b9Head(mood="sad") / b9MoodIcon()',format:'程序绘制',path:'../index.html',status:'待确认',previewKind:'无独立预览',note:'答错表情及头顶乌云由代码绘制；当前无单独表情文件。'}
  ]),
  {id:'SCENE-LOBBY-LAKE',name:'局前湖畔背景',category:'scene',source:'PAGE-01 正式素材 · 修正版',format:'PNG · 2816 × 1584',path:'../assets/shared/backgrounds/lake-day-stage.png',preview:'../assets/shared/backgrounds/lake-day-stage.png',status:'已接入',reviewBase:'fc08449ff010a06973ec14145dbd18e9e3e9a6e2',previewKind:'正式素材',note:'开场、局前与 v1.55 知识抢答对局复用此运行背景；原图 2816 × 1584，舞台设计尺寸为 1920 × 1080。'},
  {id:'SCENE-CAMPUS-HOME',name:'主界面·校园舞台分层素材',category:'scene',source:'PAGE-01 校园舞台·弧面一体台·四入口错题回顾版',format:'JPG / PNG 分层',path:'../assets/ui/page-01/campus-stage/舞台/campus.jpg',preview:'../assets/ui/page-01/campus-stage/舞台/campus.jpg',status:'已接入',previewKind:'正式素材',note:'v1.107 主界面使用校园背景、弧面台、四入口双态与错题勾叉；页面动态效果待核验。'},
  {id:'SCENE-TITLE-COVER',name:'开场 Logo 素材',category:'scene',source:'PAGE-01 正式素材',format:'PNG · 透明图层',path:'../assets/ui/page-01/login/login-logo.png',preview:'../assets/ui/page-01/login/login-logo.png',status:'已接入',reviewBase:'fc08449ff010a06973ec14145dbd18e9e3e9a6e2',previewKind:'正式素材',note:'开场由湖景、Logo、四鸟、装饰与按钮分层装配；Logo 已由游戏开场引用。'},
  ...[
    ['SCENE-01','清晨的草地','morning'],['SCENE-02','正午的湖畔','noon'],['SCENE-03','黄昏的山谷','dusk'],['SCENE-04','傍晚的海边','evening'],['SCENE-05','雪后的原野','snow']
  ].map(([id,name,key])=>({id,name,category:'scene',source:'游戏代码：SCENES[] / Canvas 场景快照',format:'PNG 场景预览',path:'../index.html',status:'待确认',preview:`../assets/scenes/${key}.png`,previewKind:'程序绘制快照',archivePath:`../../../05_资产管理/美术/场景/预览/${key}.png`,note:'预览 PNG 为程序绘制快照，不是游戏运行依赖的场景素材。'})),
  {id:'MOTION-LAKE-SETUP',name:'局前卡片焦点与年级滑窗',category:'motion',group:'页内动效',source:'v1.20 lake-lobby.js / lake-lobby.css',format:'程序动效',path:'../ui/lake-lobby.js',status:'程序表现待抽离',previewKind:'无独立预览',note:'数字卡焦点回弹、年级窗口切换为程序表现；不计角色动作，线上验收待核实。'},
  {id:'MOTION-LAKE-COVER',name:'开场封面淡出',category:'motion',group:'页内动效',source:'v1.20 lake-lobby.js / lake-lobby.css',format:'程序动效',path:'../ui/lake-lobby.js',status:'程序表现待抽离',previewKind:'无独立预览',note:'封面退出为程序表现；不计角色动作，线上验收待核实。'},
  ...[
    ['UI-ROUND','知识抢答·开场与关卡过场','roundCard／rcMask','v1.16 开局与每跨 12 轮使用同一套暗场和关卡卡片；不是四模式的局前配置动效或升年级过场。'],
    ['UI-FINALE','知识抢答·冠军登场表演','ui/quiz-settlement.html','结算演出中非冠军使用各自失败庆祝动作；聪聪、乐乐小窗以半身构图显示，遮住腿脚，保留拍手动作。动态及设备表现需另行核验。'],
    ['ANIM-RESULT-REVEAL','结算成绩区淡入／展开','startFinale()／skipFinale()／#result.dimmed','v1.16 知识抢答实现冠军表演淡出与小红花榜淡入；其他模式及颁证后展开成绩的接入尚未实现。']
  ].map(([id,name,method,note])=>({id,name,category:'motion',group:id==='ANIM-RESULT-REVEAL'?'页内动效':'过场',source:`${RESOURCE_GAME_BASE}：${method}`,format:'程序动画',path:'../index.html',status:'程序表现待抽离',previewKind:'无独立预览',note})),
  ...[
    ['AUDIO-SPEC-RECOMMEND','音效源文件归档建议','答题音效为 Web Audio 合成；是否需要外部音频文件与音频交付规格待确认。']
  ].map(([id,name,note])=>({id,name,category:'recommendation',source:'资产盘点建议',format:'建议项',path:'../index.html',status:'待确认',note,previewKind:'无预览'})),
  {id:'AUD-TIMER-LOOP',name:'倒计时循环音效',category:'audio',source:'03_代码/src/assets/shared/audio/timer-loop.mp3（游戏实际引用）',format:'MP3 音频',path:'../assets/shared/audio/timer-loop.mp3',archivePath:'../../../05_资产管理/音频/音效/timer-loop.mp3',preview:'../assets/shared/audio/timer-loop.mp3'},
  ...[
    ['AUD-SFX-CORRECT','答对音效','Sfx.right()'],['AUD-SFX-WRONG','答错音效','Sfx.wrong()'],['AUD-SFX-JUMP','跳跃音效','Sfx.jump()'],['AUD-SFX-COMBO','连击音效','Sfx.combo()'],['AUD-SFX-WIN','胜利音效','Sfx.win()'],['AUD-SFX-LEVEL','分关门铃','Sfx.level()'],['AUD-SFX-FINALE','冠军登场音效','Sfx.finale()']
  ].map(([id,name,method])=>({id,name,category:'audio',source:`游戏代码：${method}`,format:'Web Audio 合成音效',path:'../index.html',status:'待确认',previewKind:'无独立音频文件',note:'实时合成，不是随包音频素材；音频交付规格待确认。'})),
  {id:'BANK-FORMAL-SOURCE',name:'正式题库 JSON 与运行图库',category:'question',source:'04_配置/游戏配置/；工作台首页「题库管理」',format:'独立 JSON、索引与 PNG；发布时内嵌',status:'已接入',note:'正式图库只在题库管理展示并按当前修订核验，资源库保留历史迁移参考。'},
  ...[
    ['Q-STEM-PNG-RUNTIME-V119','题干正式图片接入','question','已接入','PC v1.19 将规范 PNG 打包进游戏，支持题干独立大图区及双组计数。'],
    ['Q-ANSWER-IMAGE-V119','答案图片接入','question','已接入','PC v1.19 的纯图选项已使用正式 PNG，亦支持可选文字附图；未批量补绘。'],
    ['Q-VOICE','全题库题干预录音频','audio','缺失','需求要求全量题干音频按题目 ID 管理，新题同步录制；开启配音时缺音频题不入池。v1.16 无逐题题干音频。'],
    ['AUD-QUESTION-VOICE','题干自动朗读','audio','缺失','题目展示后自动朗读题干一次，计入倒计时；不朗读答案、不重播。计时 MP3 与答题音效不是该资源。'],
    ['ANIM-QUESTION-REVEAL','题干下抽与答案同步入场','motion','程序表现待抽离','PC 题干下抽与答案淡入同步，到位后开始计时；不计入角色动作。']
  ].map(([id,name,category,status,note])=>({id,name,category,status,note,source:'《题库与题目呈现需求 v1.0》及已提交 v1.16',...(category==='motion'?{group:'页内动效'}:{}),format:category==='motion'?'程序动画':'需求功能/资源',path:'../index.html',previewKind:category==='motion'?'v1.16 程序表现':'无独立预览'})),
  ...[
    ['MODE-2V2','组队竞答（2v2）分队与对局状态','PC v1.18 准备页已有固定红蓝组；对局、生命、队伍能量及救援未接入。此条保留模式内资产缺口。',PLANNING_SOURCE.team],
    ['MODE-HEIGHT','冲顶大战高度与排名表现','PC v1.18 已能选目标级数；对局中的台阶升降、全员同屏镜头和级数排名仍缺失。主界面入口为「答题冲顶」。',PLANNING_SOURCE.height],
    ['MODE-PROMOTION','升学挑战年级与考试状态','v1.16 无年级进度、升年级与毕业考试；普通进度和考试错题额度分别呈现，过场另列。',PLANNING_SOURCE.school],
    ['MODE-GRADUATE','升学挑战毕业、止步与颁证流程','v1.16 无毕业、止步颁证与成长记录；毕业表演在对局内，颁证在结算页。界面布局见 UI 页面总览「升学挑战结算 · 成长记录」。',PLANNING_SOURCE.school]
  ].map(([id,name,note,source])=>({id,name,category:'mode',status:'缺失',note,source,format:'模式需求',previewKind:'无预览'})),
  ...plannedResources('motion','对象与场景动效',PLANNING_SOURCE.setup,[
    ['ANIM-SETUP-SUBJECT-BRICK','科目砖循环滚动、选中上移与固定','PC v1.18 已有从左向右循环、命中后移出队列并固定显示；正式上移过渡和科目砖素材待做。','程序动画／正式表现待制作'],
    ['ANIM-SETUP-SUBJECT-LAND','体感选科·上砖落位衔接','PC v1.18 用程序定位停在选中位置；正式落位动作待做。起跳复用 G2，不另立角色帧动画。','程序动画／正式表现待制作']
  ]).map((item) => ({ ...item, path:'../index.html', status:'程序表现待抽离' })),
  ...[
    ['CHINESE','语文','chinese'],['MATH','数学','math'],['SCIENCE','科学','science'],
    ['MORALS','品德','ethics'],['ENGLISH','英语','english'],['COMPUTER','计算机','computing'],['EXTRA','课外','extras']
  ].map(([id,name,file])=>({id:`ICON-SUBJECT-${id}`,name:`科目图标·${name}`,category:'icon',group:'科目图标',source:'PAGE-01 正式素材',format:'PNG',path:`../assets/ui/page-01/setup/subject-${file}.png`,preview:`../assets/ui/page-01/setup/subject-${file}.png`,status:'已接入',reviewBase:'fc08449ff010a06973ec14145dbd18e9e3e9a6e2',previewKind:'正式素材',note:'局前年级侧挂按实际题库引用；体感选科为另一组素材，分别核对。'})),
  ...plannedResources('scene','冲顶大战场景',PLANNING_SOURCE.height,[
    ['SCENE-HEIGHT-STEPS','冲顶大战·飞升台阶与高度环境','台阶、远近景和低处到高空的背景作为同一飞升场景系统；现有场景可评估复用，不按台阶级数重复列图。']
  ]),
  ...plannedResources('motion','对象与场景动效',PLANNING_SOURCE.height,[
    ['ANIM-HEIGHT-CAMERA','冲顶大战·镜头平滑跟随与拉远','各角色落稳后才平滑调整统一镜头，让全员同屏；题干、时钟与答案仍保持可读。属于镜头／场景动效，不是角色缩放动作。']
  ]),
  ...plannedResources('effect','组队竞答特效',PLANNING_SOURCE.team,[
    ['ANIM-TEAM-FIST','组队竞答·伸缩拳头充能与出拳','两队共用同类装置：答对为对手上方拳头充能，单方蓄满后向目标出拳；充能位置、形态及遮挡处理待设计。不是小鸟的出拳动作。'],
    ['ANIM-TEAM-CANCEL','组队竞答·同题进攻抵消','双方同题充满时两个进攻抵消，显示提示，不播放任何玩家的进攻受击。具体表现待设计，不预设拳头实体互撞。'],
    ['ANIM-TEAM-BOX-DROP','组队竞答·未撞正确方块掉落','第 25 题起，仅倒计时结束时未撞掉的正确答案方块落下；复用既有答案方块，不新加一个对象。方块下落与小鸟受击是不同表现。']
  ]),
  ...plannedResources('audio','组队竞答反馈音效',PLANNING_SOURCE.team,[
    ['AUD-TEAM-ATTACK','组队竞答·拳头进攻音效','区分充能、出拳与命中反馈；现有程序答题音效不能证明团队进攻音效已实现，拆分规格待定。'],
    ['AUD-TEAM-CANCEL','组队竞答·进攻抵消音效','区分进攻抵消与单方命中，音色和音效数量待设计。'],
    ['AUD-TEAM-BOX-DROP','组队竞答·方块掉落音效','用于正确方块在决胜阶段的下落及命中；实际音效拆分待定。'],
    ['AUD-TEAM-RESCUE','组队竞答·救援与复活音效','区分救援反馈和攻击／掉落，实际音效拆分待定。']
  ]),
  ...plannedResources('motion','过场',PLANNING_SOURCE.result,[
    ['ANIM-FINALE-HEIGHT','冲顶大战·胜负表演过场','单人或并列冠军庆祝，其他玩家不情愿庆祝；串联共用庆祝动作后进入成绩区。'],
    ['ANIM-FINALE-TEAM','组队竞答·胜负／平局表演过场','胜队两人庆祝、败队不情愿庆祝；平局两队共同庆祝。串联共用动作，不按队色重复建资产。']
  ]),
  ...plannedResources('motion','过场',PLANNING_SOURCE.school,[
    ['ANIM-SCHOOL-PROMOTION','升学挑战·升年级过场','普通年级达标、揭晓后，轻量成绩单提示升入下一年级，随后年级进度归零。不是 v1.16 竞技分关卡片，可评估复用过场结构。'],
    ['ANIM-SCHOOL-GRADUATE','升学挑战·学段毕业表演','毕业考试通过后，在对局内播放毕业表演；16 年级大学毕业是本局终点，较低学段表演后进入结算或继续升学待确认。四学段复用程度待设计，不与结算页颁证动效混计。']
  ]),
  ...plannedResources('motion','页内动效',`${PLANNING_SOURCE.school}及${PLANNING_SOURCE.result}`,[
    ['ANIM-SCHOOL-CERTIFICATE','升学挑战·结算页颁证动效','普通年级止步或毕业考试失败在成绩区展开前播放；通用颁证表现复用，不按学段拆成四段。毕业表演仍在对局内另列。']
  ]),
  {id:'SCENE-PREVIEW',name:'游戏场景预览',category:'scene',source:'SCENES[] / Canvas 渲染',format:'程序绘制',path:'../index.html',preview:null}
];
const countCharacterActions = (items) => new Set(items.filter(({ category, actionCode }) => category === 'animation' && actionCode).map(({ actionCode }) => actionCode)).size;
const ICON_RESOURCE_NAMES = {
  apple:'苹果', banana:'香蕉', watermelon:'西瓜', sun:'太阳', moon:'月亮', star:'星星', cloud:'云朵', tree:'树', flower:'花', carrot:'胡萝卜',
  cat:'猫', dog:'狗', bird:'小鸟', fish:'鱼', rabbit:'兔子', panda:'熊猫', duck:'鸭子', frog:'青蛙', butterfly:'蝴蝶', bee:'蜜蜂',
  car:'汽车', boat:'帆船', plane:'飞机', train:'火车', house:'房子', book:'书本', pencil:'铅笔', umbrella:'雨伞', ball:'球', balloon:'气球'
};
// 此处为固定历史迁移参考，实际运行图片及接入状态在独立题库模块核对。
const OPTION_ONLY_QUESTION_IMAGES = new Set(['watermelon','sun','moon','duck','frog','butterfly','bee','car','boat','plane','train','house','book','pencil']);
const LEGACY_QUESTION_ICON_DIRS = [
  ['fruit', 'apple banana watermelon carrot'], ['nature', 'sun moon star cloud tree flower'],
  ['animal', 'cat dog bird fish rabbit panda duck frog butterfly bee'], ['object', 'car boat plane train house book pencil umbrella ball balloon']
];
RESOURCES.push(...Object.entries(ICON_RESOURCE_NAMES).map(([key, name], index) => {
  const kind = OPTION_ONLY_QUESTION_IMAGES.has(key) ? 'option' : 'shared';
  const file = `${kind}/${kind}-${key}.png`;
  const oldFile = `ICON-${String(index + 1).padStart(3, '0')}_${key}.svg`;
  const oldDir = LEGACY_QUESTION_ICON_DIRS.find(([, keys]) => keys.split(' ').includes(key))[0];
  return { id:`Q-PNG-${key.toUpperCase()}`, name, category:'question', type:'规范题图',
    group:kind === 'shared' ? '题干与选项共用' : '选项专用', source:`存量图形 ICONS.${key}`,
    format:'透明 PNG · 512 × 512', status:'储备',
    archivePath:`../../../05_资产管理/美术/题图/${file}`, publishedPreview:`./question-bank/${file}`,
    legacyPaths:[`03_代码/src/assets/icons/${oldFile}`, `05_资产管理/美术/图标/图标库/${oldDir}/${oldFile}`],
    note:'历史迁移参考，与原 SVG 像素一致；运行版以正式题库目录为准。' };
}));

/* 仅复核定义与关联文件均未改变的旧节点；本次新增节点直接声明状态。 */
const RESOURCE_STATUS_REVIEW_BASE = 'f3fc58c9d4a25f7806f079f06a4b8a4be597477e';
const RESOURCE_REVIEW_IDS = new Set([
  'Q-IMAGE-INLINE','Q-IMAGE-EXTERNAL','Q-ANSWER-IMAGE','Q-VOICE','AUD-QUESTION-VOICE','ANIM-QUESTION-REVEAL',
  'ANIM-BOX-HIT','ANIM-BOX-MISS','AUD-TIMER-LOOP',
  'AUD-SFX-CORRECT','AUD-SFX-WRONG','AUD-SFX-WIN','AUD-SFX-LEVEL','AUD-SFX-FINALE'
]);
const RESOURCE_DEFINITION_REVIEW_BASE = 'c1a463b98712e1ad09c7e303a3ed0a2ec8377e2a';
const RESOURCE_DEFINITION_REVIEW_IDS = new Set([
  'UI-ROUND','UI-FINALE','MODE-2V2','MODE-HEIGHT','MODE-PROMOTION','MODE-GRADUATE'
]);
for (const resource of RESOURCES) {
  if (/^ICON-\d{3}$/.test(resource.id) || (resource.category === 'audio' && resource.id.startsWith('AUD-SFX-'))) resource.status = '程序表现待抽离';
  if (['character', 'scene', 'accessory', 'animation', 'expression'].includes(resource.category) && !resource.id.endsWith('PREVIEW') && (!resource.status || resource.status === '待确认')) resource.status = '程序表现待抽离';
  if (!resource.status) resource.status = '待确认';
  if (RESOURCE_REVIEW_IDS.has(resource.id)) resource.reviewBase = RESOURCE_STATUS_REVIEW_BASE;
  // 定义变更已独立提交，后续提交只复核状态，不改节点与关联游戏文件。
  if (RESOURCE_DEFINITION_REVIEW_IDS.has(resource.id)) resource.reviewBase = RESOURCE_DEFINITION_REVIEW_BASE;
  // 题干朗读条目的新定义已提交；复核后仍缺独立素材与实现。
  if (resource.id === 'AUD-QUESTION-VOICE') resource.reviewBase = '04b395a9c782f6f80d3ab2c876c154901b856b37';
  // G/M/T/E 角色动作及选科落位：按新定义复核，试样与程序表现不算正式交付。
  if (resource.actionCode || resource.id === 'ANIM-SETUP-SUBJECT-LAND') resource.reviewBase = '713868ef91c9eb10b4aba1193d4dcff8ebeacf84';
  // 两项动作仅更新界面归属说明，正式动作仍缺失。
  if (['ANIM-MENU-SELECT','ANIM-TEAM-RESCUE-IDLE'].includes(resource.id)) resource.reviewBase = '967b6a0f04fae41d4d107ba08ccb12a363a55051';
  // 只修正升学颁证的界面归属说明，流程实现仍缺失。
  if (resource.id === 'MODE-GRADUATE') resource.reviewBase = '9b24bbc31a9cfd4787b47f9bc3a0bd80a18fba6e';
  if (resource.id === 'AUD-TIMER-LOOP') { resource.status = '已接入'; resource.actualParams = '知识抢答与组队竞答普通回合音量 0.75，决胜回合 1.0；暂停恢复保持当前音量。'; resource.note = 'v1.103 调整 timer-loop.mp3；知识抢答按题栏决胜阶段、组队按第25题起判定。'; }
  if (!resource.note) resource.note = '游戏运行入口预览，不是独立素材；盘点以已提交 v1.16 为准。';
  if (resource.category === 'expression' || /^ANIM-(YELLOW|TEAL|BLUE|PURPLE)-/.test(resource.id) || resource.id.startsWith('ANIM-BOX-') || resource.id === 'ANIM-QUESTION-REVEAL') resource.suggestedParams = '建议方案待确认：身体与表情独立制作序列帧，尺寸、帧率及时长待确认。';
  // 复核 v1.18 变动后的状态；未确认的资源及未受影响的升学模式缺口不重置基线。
  if (resource.status !== '待确认' && !['MODE-PROMOTION','MODE-GRADUATE','BANK-FORMAL-SOURCE','Q-STEM-PNG-RUNTIME-V119','Q-ANSWER-IMAGE-V119'].includes(resource.id)) resource.reviewBase = 'b6f3b6b448e1fa531ca787c7b55f13b828ead9a8';
  // 历史迁移参考图原件和登记路径未变；仅在前一提交释明其与正式图库的区别。
  if (resource.id.startsWith('Q-PNG-')) resource.reviewBase = '61359196716836f80dd93247b436fbb9caa6aaf6';
  // 高清三视图已逐张核对；储备只表示正式素材已入库，未被游戏调用。
  if (resource.type === '正式角色三视图' && ['CHAR-BIRD-YELLOW','CHAR-BIRD-TEAL','CHAR-BIRD-BLUE','CHAR-BIRD-PURPLE'].includes(resource.id)) resource.reviewBase = 'ed640e531c968d8d19dcdc51d2116298507cddf7';
}

// 闹闹运行序列按已有动作制作位登记；代表帧不等于完整动作验收。
const NAONAO_SEQUENCE_INFO = {
  G0: [['登场 · 36 帧', 'entrance/frame_001.png']],
  G1: [['待机 · 12 帧', 'idle-12/frame_0000.png']],
  G2: [['答对起跳 · 6 帧', 'success-up-6/frame_0000.png'], ['答错起跳 · 6 帧', 'fail-up-6/frame_0000.png']],
  G6: [['答对下落 · 6 帧', 'success-down-6/frame_0000.png']],
  G7: [['答错下落 · 6 帧', 'fail-down-6/frame_0000.png']]
};
for (const resource of RESOURCES) {
  const frames = resource.role === 'yellow' && NAONAO_SEQUENCE_INFO[resource.actionCode];
  if (!frames) continue;
  resource.previews = frames.map(([label, file]) => ({label, path:`../assets/characters/naonao-sequences/${file}`}));
  // 跟踪整组序列帧，而不仅仅跟踪卡片里的首帧。
  const root = '../assets/characters/naonao-sequences/';
  resource.path = root + frames[0][1].split('/')[0] + '/';
  if (frames.length > 1) resource.archivePath = root + frames[1][1].split('/')[0] + '/';
  resource.previewKind = '序列代表帧';
  resource.status = '待确认';
  resource.planningGap = false;
  resource.format = 'PNG 序列帧 · 12 fps';
  resource.note = `游戏已接入闹闹序列，12 fps；预览为代表帧，动态验收以实际对局为准。${resource.actionCode === 'G0' ? '登场不等同于完整打招呼需求。' : ''}`;
}

// 四色动作资源登记在已有动作位，不新增重复条目；缺失的下落使用本角色普通待机。
for (const resource of RESOURCES) {
  const role = {teal:'pipi', blue:'congcong', purple:'lele'}[resource.role];
  if (!role) continue;
  const actions = {
    G0:[['登场 · 36 帧','entrance']],
    G1:[['待机 · 12 帧','idle'],[`失落待机 · ${role === 'lele' ? 13 : 12} 帧`,'sad-idle']],
    G2:[['答对起跳 · 15 帧','success-up'],['答错起跳 · 6 帧','fail-up']]
  }[resource.actionCode];
  if (actions) {
    const root=`../assets/characters/${role}-sequences/`;
    resource.previews=actions.map(([label,folder])=>({label,path:`${root}${folder}/frame_0000.png`}));
    resource.path=`${root}${actions[0][1]}/`;
    if(actions[1]) resource.archivePath=`${root}${actions[1][1]}/`;
    resource.previewKind='序列代表帧';resource.status='待确认';resource.planningGap=false;
    resource.format='PNG 序列帧 · 12 fps';
    resource.note='已接入对应角色的动作序列；同一动作共用一个全局最终缩放值。预览为代表帧，动态验收以实际对局为准。';
  } else if (['G6','G7'].includes(resource.actionCode)) {
    resource.note='本角色正式下落序列暂缺，游戏临时使用本角色普通待机首帧；不代表正式下落动作已交付。';
  }
}

// 仅复核本次调整定义的旧节点；状态和关联文件不变。
for (const resource of RESOURCES) {
  const revisedActionSlot = resource.category === 'animation' && resource.role === 'yellow' && !!resource.actionCode && !['G1','G2','G4','G5'].includes(resource.actionCode);
  if (revisedActionSlot || ['effect','motion'].includes(resource.category)) resource.reviewBase = '698d1bc5570532b97d03b225e3c8fd567129be61';
  // 正式素材已核对文件与线上引用；储备不代表全面验收通过。
  if (['SCENE-LOBBY-LAKE','SCENE-TITLE-COVER'].includes(resource.id) || resource.id.startsWith('ICON-SUBJECT-')) resource.reviewBase = '8e8a9d89024d24c460cb4f6c10b03e0294731764';
  // 公共湖景及倒计时音效已逐项核对线上引用，复核迁移后的路径与状态。
  if (['SCENE-LOBBY-LAKE','AUD-TIMER-LOOP'].includes(resource.id)) resource.reviewBase = '752abe1a9b5fd6a1ce03c88c36fd6853d20d9e90';
  // v1.38 仅更改准备页标题及版本标识，上述已复核资源文件与用途不变。
  if (['SCENE-LOBBY-LAKE','AUD-TIMER-LOOP','ANIM-QUESTION-REVEAL','SCENE-TITLE-COVER'].includes(resource.id) || resource.id.startsWith('ICON-SUBJECT-')) resource.reviewBase = 'a3925b54491aac073dd8e464c77c9e53f0ea1554';
}
