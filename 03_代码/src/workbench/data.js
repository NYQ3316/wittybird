/* 工作台数据：所有事项随仓库版本管理，修改后提交即可同步给协作者。 */
const WORKBENCH_VERSION = '0.2.49';
// 首页和资源库共用同一次盘点请求；失败时各自保留待确认状态。
const WORKBENCH_INVENTORY = location.protocol === 'file:' ? null : fetch('./auto-inventory.json', { cache: 'no-store' }).then((response) => {
  if (!response.ok) throw new Error('盘点数据不可用');
  return response.json();
});
// 提前接住失败，避免使用方尚未订阅时产生未处理的拒绝。
WORKBENCH_INVENTORY?.catch(() => {});
const LIVE_GAME = { version: '1.167', label: '网页 PC v1.167', commit: 'd180cc3 起主线；v1.167 首题前仅重试失败动作帧，题库截至 c0ae826a，部署状态以记录为准', run: 'https://github.com/NYQ3316/wittybird/actions/workflows/deploy-pages.yml?query=branch%3Amain' };
const PROJECT_META = {
  name: '跳跃答题体感游戏',
  gameVersion: LIVE_GAME.version,
  branch: 'main',
  repository: 'NYQ3316/wittybird',
  gameEntry: '../index.html',
  liveEntry: 'https://nyq3316.github.io/wittybird/',
  workbenchEntry: './',
  updatedAt: '2026-12-22'
};

/* 状态颜色和排序统一由工作台渲染，数据文件只描述事实。 */
const STATUS = {
  DONE: '已完成',
  VERIFIED: '已验证',
  ACTIVE: '进行中',
  TODO: '待处理',
  LATER: '暂不处理'
};

/* 共享节点只统计一次；模式流程内引用它们。分支按触发环节挂载，不另设兜底分类。 */
const UI_PAGE_GROUPS = [
  { id: 'entry', title: '入口', stages: [{ title: '启动后', pages: ['PAGE-01'] }] },
  { id: 'shared', title: '共用开局界面', stages: [{ title: '按模式复用', pages: ['PAGE-03', 'PAGE-04', 'PAGE-05'] }, { title: '局前配置完成 → 进入场景 → G0 开场 → G1 待机', pages: ['PAGE-19'] }] },
  { id: 'summit', title: '答题冲顶（冲顶大战）', setup: ['PAGE-17', 'PAGE-03', 'PAGE-04', 'PAGE-05'], openingNext: '首题', stages: [
    { title: '局前配置', pages: ['PAGE-17'] },
    { title: '开场后出首题 → 对局 → 同题统一判胜', pages: ['PAGE-08'] },
    { title: '正常结束 → 胜负表演 → 级数榜', pages: ['PAGE-31', 'PAGE-18'] }
  ] },
  { id: 'quiz', title: '知识抢答', setup: ['PAGE-02', 'PAGE-03', 'PAGE-04', 'PAGE-05'], openingNext: 'PAGE-06', stages: [
    { title: '局前配置', pages: ['PAGE-02'] },
    { title: '开场后体感选科 → 答题循环', pages: ['PAGE-06', 'PAGE-07', 'PAGE-15'] },
    { title: '正常结束 → 冠军 → 排名', pages: ['PAGE-14', 'PAGE-11'] }
  ] },
  { id: 'school', title: '升学挑战', setup: ['PAGE-03', 'PAGE-05'], openingNext: 'PAGE-20', stages: [
    { title: '开场后入学 → 年级准备 → 普通答题', pages: ['PAGE-20', 'PAGE-21', 'PAGE-10'] },
    { title: '普通年级达标 ↻ 下一年级', pages: ['PAGE-22'] },
    { title: '考试年级达标 → 考试', pages: ['PAGE-23', 'PAGE-24'] },
    { title: '考试通过 → 对局内毕业表演', pages: ['PAGE-25'] },
    { title: '止步／考试失败或学段毕业 → 成长记录', pages: ['PAGE-28'] }
  ] },
  { id: 'teams', title: '组队竞答', setup: ['PAGE-03', 'PAGE-05'], openingNext: '首题', stages: [
    { title: '开场后出首题 → 常规对局 → 决胜阶段', pages: ['PAGE-09', 'PAGE-29'] },
    { title: '正常结束 → 胜负表演 → 队伍战报', pages: ['PAGE-32', 'PAGE-30'] }
  ] },
  { id: 'exceptions', title: '对局暂停', stages: [
    { title: '对局中支路', pages: ['PAGE-12'] }
  ] }
];

const UI_SOURCES = {
  entry: '《游戏主界面需求》§2–4',
  setup: '《开局配置与准备需求》',
  animation: '《动画需求清单 v1.0》',
  questions: '《题库与题目呈现需求 v1.0》',
  end: '《对局中断与结算需求 v1.0》',
  quiz: '《模式设计_竞技模式 v1.1》',
  summit: '《模式设计_冲顶大战 v1.1》',
  school: '《模式设计_升学模式 v1.1》',
  teams: '《模式设计_2v2协作对战 v1.1》',
  review: '《错题挑战模式需求 V1.0》',
  flow: '1099《跳跃答题》流程图本地导出',
  base: '已提交 v1.16（2b55ec4）'
};

const UI_QUESTION_PAGES = new Set(['PAGE-07', 'PAGE-08', 'PAGE-09', 'PAGE-10', 'PAGE-24']);
const UI_MULTIPLAYER_PAGES = new Set(['PAGE-07', 'PAGE-08', 'PAGE-09']);
// 角色动作附在触发页，显示为流程提示，不计作页面或状态卡。
const UI_ANIMATION_CUES = {
  'PAGE-01': '入口被选中：M1；未选中：G1 待机',
  'PAGE-06': '标题剪影跳跃撞“选”字，首次手动命中后收起；G2 轻跳顶选，科目砖移动单列为场景动效',
  'PAGE-07': 'G2 上跳 → G4／G5 结果 → G6／G7 下落',
  'PAGE-08': 'G2 轻跳／G3 飞升 → G4／G5 结果 → G6／G7 下落并落稳',
  'PAGE-09': 'T1 受击复用 G5；归零 T3 待救援，救回 T4 复活',
  'PAGE-10': '左右两项跳跃选答；撞砖后落在对应砖下，超时留在原位',
  'PAGE-14': '冠军独享 E1，王冠和彩带仍属于过场表现',
  'PAGE-19': 'G0 打招呼 → G1 待机（每局、重开及单人均播放）',
  'PAGE-24': '左右两项跳跃选答；撞砖后落在对应砖下，超时留在原位',
  'PAGE-25': '考试通过后毕业证与评级同屏；确认后进入路线或成长记录',
  'PAGE-28': '普通年级与毕业考止步使用成绩单，不颁年级证书',
  'PAGE-31': '胜者 E1，未获胜者 E2',
  'PAGE-32': '胜队 E1，败队 E2；平局两队 E1'
};

// 组件细节随所属页面维护，不另设资产条目或统计口径。
const UI_PAGE_COMPONENT_NOTES = {
  'PAGE-01': '选中入口底框抬高，切换时旧入口复位；从首个配置环节返回时恢复原焦点。主界面支持返回开场封面并保留配置。',
  'PAGE-02': '局前选项区分未选中、聚焦、已确认三种状态，其他配置页复用。',
  'PAGE-07': 'C1 题匣、计时细轨、答案砖、玩家头像积分牌与撞击飘分随对局页维护；题号留在题干；顶部年级科目栏只显示年级和科目，不追加调试月份。',
  'PAGE-09': '在原位置显示队伍标识、救援进度与门槛，区分在场、待救援和下一题待回归。待救援者不生成可作答方块；决胜阶段保留标识，并区分掉落与进攻伤害。',
  'PAGE-10': '左右两项答案；跳跃提交一次，超时反馈不撞砖；毕业考试共用此选答口径。'
};

// PC 上线证据与正式制作口径分开：页面标记不代表真机或正式动画验收。
const LIVE_LOBBY_UI = {
  'PAGE-01': 'v1.107 起使用校园舞台与弧面一体台素材，入口从左至右为组队竞答、知识抢答、升学挑战、错题回顾；错题书签按本机有效记录显示数量与勾叉（N=0 绿色、N>0 红色）。v1.106 替换有声启动视频，登录页播放 B01；线上动态待验。',
  'PAGE-02': 'v1.122 起题量卡改为翻页题册整屏图与热区，12／24／36／60 题，默认 24 题；翻页动效以整屏切换呈现。',
  'PAGE-03': 'v1.116 年级卡下增加语音辅读开关（1～2 年级默认开、3～6 默认关）并补齐左右翻页箭头；v1.146 起 4～6 年级侧页改为底板＋独立学科图标分层，图标按定版库还原。开关只控制题干朗读，组队经 team-start 同步同一布尔值。',
  'PAGE-04': 'v1.122 起人数卡改为湖蓝圆角牌＋主角特征小鸟（A 案），聚焦放大换表情；知识抢答 2～4 人、组队固定 4 人，均不展示概念鸟。',
  'PAGE-05': 'v1.145 按 C 轻盈玻璃取景窗接入静态／动态素材与完整识别状态机（250ms 稳定、举手、满色、暂离宽限、抱臂拒绝、冷却）；非组队模式接入，组队仍用原双队准备卡。Q／R／U／P 模拟入场与撤销，真实摄像与体感待移植。',
  'PAGE-06': 'v1.148 起选科箱按轨道显示尺寸 222×179、顶边中心锚点，采用空箱底板＋独立图标＋实时文字三层；v1.154 修复分层箱初始隐藏写错对象。撞「选」字引导与命中先后补齐保留，结果展示约两秒后切游戏画面。',
  'PAGE-07': 'v1.120 按 V2.1 对齐顶栏白字、题匣与计时条，圈叉定位到箱面；v1.141 起判定符号上移至答案箱上方（正确绿勾、错误红叉），v1.124 起用蓝色挂签收题，v1.159 单题作答 7 秒，v1.160 末三秒倒计时音效、v1.143 绿勾专用素材、v1.161 连胜与决胜标签。真实题库与语音在读题结束后计时，无正确答案时揭晓播 S17。',
  'PAGE-19': 'v1.108 入场驶入距离 0px、时长 0ms，保留起始等待 350ms、登场错峰 200ms、3 秒登场动作和齐跳；席位坐标不变。线上动态待核验。',
  'PAGE-11': 'v1.121 总榜按玩家 ID 复用局内登场与待机帧，单卡缺帧保留有效画面；v1.156 修复动画画布撑开网格行导致角色下移压住花牌。沿用 V1.9 净景和两张 368×148 公共按钮，默认选中再来一局。冠军演出采用 8 张胜利及鼓掌图集，每组 72 帧、24fps；线上动态仍待核验。',
  'PAGE-17': '冲顶入口已在 v1.83 替换为错题回顾；原三段数字卡仅作历史参考，当前无法从主界面进入。'
};

const UI_PAGE_OVERVIEW = [
  { id: 'PAGE-01', title: '主界面／模式选择', type: '独立页面', modes: '四模式共用', status: '已存在', preview: 'modes', path: '启动游戏 → 选择模式 → 对应首个配置页', note: '正式角色动作与真机遥控器不在 PC 页面完成范围。', source: UI_SOURCES.entry },
  { id: 'PAGE-02', title: '题目数量选择', type: '配置页', modes: '知识抢答', status: '已存在', preview: 'options', path: '确认知识抢答 → 选择题数 → 起始年级', note: 'v1.122 起为翻页题册整屏图与热区；12／24／36／60 题，默认 24 题；不设计题量不足提示或自动降档。', source: `${UI_SOURCES.setup} §3.1；交接表 v1.122` },
  { id: 'PAGE-03', title: '起始年级选择', type: '配置页', modes: '四模式共用', status: '已存在', preview: 'grades', path: '进入年级配置 → 确认 → 按模式到人数选择或体感准备', note: 'v1.116 增加语音辅读开关（1～2 年级默认开、3～6 关）与左右翻页箭头；v1.146 起 4～6 年级侧页改为底板＋独立学科图标分层。科目按题库覆盖展示。', source: `${UI_SOURCES.setup} §3.3；交接表 v1.116／v1.146` },
  { id: 'PAGE-04', title: '人数选择', type: '配置页', modes: '知识抢答', status: '已存在', preview: 'players', path: '确认起始年级 → 确认人数 → 体感准备', note: 'v1.122 起湖蓝圆角牌＋主角特征小鸟，聚焦放大换表情。知识抢答 2～4 人；升学固定一人、组队固定四人，均不经过本页。', source: `${UI_SOURCES.setup} §3.5；交接表 v1.122` },
  { id: 'PAGE-05', title: '体感准备', type: '独立页面', modes: '知识抢答、升学挑战、组队竞答', status: '部分存在', preview: 'ready', path: '最后一个配置页 → 按键模拟识别 → 锁定 → 抢答选科／重开进局或组队对局', note: 'v1.145 起非组队用 C 玻璃取景窗＋完整识别状态机，组队沿用双队准备卡。知识抢答与组队已接准备后交接；升学固定单人补舞台中心。真实摄像与体感待移植。', source: `${UI_SOURCES.setup} §4–7；交接表 v1.145` },
  { id: 'PAGE-06', title: '体感选科', type: '互动场景', modes: '知识抢答', status: '部分存在', preview: 'subjects', path: '知识抢答首次全员锁定 → 跳跃选科 → 结果 → 共用入场', note: 'v1.148 起空箱 222×179、底板＋图标＋实时文字三层；撞「选」字引导、无人手选随机同科、部分手选无放回补齐、全员手选自动结算。真实摄像及体感待验，旧预览不代表当前画面。', source: '交接表 v1.118／v1.146／v1.148／v1.154' },
  { id: 'PAGE-07', title: '知识抢答对局', type: '游戏场景', modes: '知识抢答', status: '已存在', preview: 'game', path: '开局或换关 → 出题／作答／揭晓 → 下一题、换关或冠军表演', note: 'V2.1 题匣、计时与顶栏白字；判定符号在答案箱上方（正确绿勾、错误红叉），蓝色挂签收题；单题 7 秒、末 3 秒倒计时音效，连胜／决胜标签调用正式素材。配图题独立大图区。真实题库与语音在读题结束后计时；线上读题、听感与语音内容待核验。', source: `${UI_SOURCES.quiz} §2、§6–7；交接表 v1.124／v1.141／v1.159／v1.161` },
  { id: 'PAGE-08', title: '冲顶大战对局', type: '游戏场景', modes: '答题冲顶（入口已移除）', status: '缺失', preview: 'summit', path: '台阶答题 → 同题全员落稳后判胜 → 下一题或胜负表演', note: '历史需求：v1.83 起主界面冲顶入口已替换为错题回顾，当前无法进入对局。台阶、同题统一判胜等规则仅作历史参考。', source: `${UI_SOURCES.summit} §4–5、§7–9；交接表 v1.83` },
  { id: 'PAGE-09', title: '组队竞答对局', type: '游戏场景', modes: '组队竞答', status: '已存在', preview: 'teams', path: '四人准备完成 → 同题统一结算 → 下一题、决胜提示或胜负表演', note: 'v1.108 起组队对局与结算已接入（team-competition.html），语音后 6 秒可作答、按生命判胜、队分＝队员答对次数×10。图片题暂不纳入组队题池；真实体感断流处理待移植，正式入口完整对局与混音待线上验证。', source: `${UI_SOURCES.teams} §5–7、§9–12；交接表 v1.108` },
  { id: 'PAGE-10', title: '普通年级挑战', type: '游戏场景', modes: '升学挑战', status: '缺失', preview: 'progress', path: '年级准备 → 答题揭晓 → 下一题／升年级／考试／止步结算', note: '进度上限按年级从 10 增至 25 格，新年级进度归 0。答对 +1、答错或超时 −1；1→0 仍继续，扣前为 0 再答错或超时止步。', source: `${UI_SOURCES.school} §4–6、§8` },
  { id: 'PAGE-11', title: '知识抢答结算 · 小红花榜', type: '结果页', modes: '知识抢答', status: '已存在', preview: 'results', path: '冠军表演结束 → 小红花榜 → 重新准备或返回主界面', note: 'v1.121 总榜按玩家 ID 复用局内登场／待机帧，单卡缺帧保留有效画面；v1.156 修复角色下移压花牌。沿用 V1.9 净景、公共按钮与 24fps 冠军演出。线上完整对局与重开返回待验，旧快照不代表当前画面。', source: `${UI_SOURCES.end} §2、§5.1；交接表 v1.121／v1.156` },
  { id: 'PAGE-12', title: '暂停菜单', type: '覆盖层', modes: '四模式共用', status: '部分存在', preview: 'pause', path: '局内按 Esc → 回到游戏或退出游戏', note: 'v1.60 知识抢答对局入场、出题、答题及换题支持暂停，默认选中回到游戏；主机按键和其他模式待移植或接入。', source: `${UI_SOURCES.end} 第四节「主动暂停」；1737475` },
  { id: 'PAGE-14', title: '冠军表演', type: '结算前过场', modes: '知识抢答', status: '已存在', preview: 'champion', path: '末题结算 → 单冠锦旗或并列同屏 → 排名', note: 'v1.115 接入 24fps 冠军演出（8 张胜利／鼓掌图集，每组 72 帧）；v1.114 保持逐帧锚点，落地显示波纹，锦旗／头像／分数依次揭示，330ms 渐入总榜。镜头、影子与石环实画校准仍待核验。', source: `${UI_SOURCES.end} §3、§5.1；交接表 v1.115` },
  { id: 'PAGE-15', title: '换关过场', type: '对局中过场', modes: '知识抢答', status: '已存在', preview: 'transition', path: '做完每组 12 题且仍有后续题 → 换场景与关卡标题 → 继续答题', note: '原型为约 2.6 秒的换关表现；与开场可共用程序模板，不等同于其他模式的阶段提示。', source: `${UI_SOURCES.quiz} §6；${UI_SOURCES.base} #roundCard / LEVEL_INTRO_MS` },
  { id: 'PAGE-17', title: '胜利数量选择', type: '配置页', modes: '答题冲顶（入口已移除）', status: '缺失', preview: 'options3', path: '原：确认答题冲顶 → 选择目标台阶数 → 起始年级', note: 'v1.83 起冲顶入口替换为错题回顾，本配置页当前无法从主界面进入；原三段数字卡仅作历史参考。', source: `${UI_SOURCES.setup} §3.2；交接表 v1.83` },
  { id: 'PAGE-18', title: '冲顶大战结算 · 级数榜', type: '结果页', modes: '答题冲顶（入口已移除）', status: '缺失', preview: 'summitResult', path: '胜负表演 → 淡入级数榜 → 按原配置重新体感准备或返回', note: '历史需求，冲顶入口已移除。达标者同为第一，其余按级数排名、同级并列；当前无对局入口。', source: `${UI_SOURCES.end} §2、§3、§5.2` },
  { id: 'PAGE-19', title: '共用开场演出', type: '入场过场', modes: '知识抢答、升学挑战、组队竞答', status: '部分存在', preview: 'opening', path: '局前配置完成 → 进入场景 → 开场演出 → 体感选科／首题／入学或年级准备', note: 'v1.108 驶入距离 0px、时长 0ms，保留 350ms 起始等待、登场错峰、3 秒动作与齐跳；v1.91 调整聪聪／乐乐登场倍率并从待机首帧衔接。升学与组队对局尚未完整接入。素材调用不等于线上动态验收完成。', source: `${UI_SOURCES.animation} §2、§4；交接表 v1.91／v1.108` },
  { id: 'PAGE-20', title: '小学入学通知', type: '流程提示', modes: '升学挑战', status: '缺失', preview: 'opening', path: '一年级入场 → 小学入学通知书 → 路线', note: '仅从一年级入场显示小学入学通知书，其他起始年级直接看路线。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-21', title: '年级开始／本级目标', type: '流程提示', modes: '升学挑战', status: '缺失', preview: 'level', path: '暂不考虑', note: '当前升学方案暂不考虑此页面。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-22', title: '年级升级表演', type: '晋级过场', modes: '升学挑战', status: '缺失', preview: 'promotion', path: '年级达标 → 揭示 → 路线 → 升级表演 → 新年级', note: '按已确认流程呈现，不将跳过的年级计为完成。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-23', title: '毕业考试通知', type: '流程提示', modes: '升学挑战', status: '缺失', preview: 'examReady', path: '学段达标 → 居中考试通知 → 考试出题', note: '使用居中纸质通知组件，文案仅「考试通知」，不另做全屏标题页，不加规则或按钮。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-24', title: '毕业考试答题', type: '游戏场景', modes: '升学挑战', status: '缺失', preview: 'exam', path: '考试通知 → 答题／揭晓 → 下一题／毕业证／止步成绩单', note: '左栏题序、右栏三颗角色生命；24 题、初始 3 命，答错或超时占一题并扣一命，归零立即止步，末题归零优先止步。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-25', title: '学段毕业证与评级', type: '流程提示', modes: '升学挑战', status: '缺失', preview: 'graduation', path: '毕业考通过 → 毕业证与评级 → 确认 → 路线升学／大学成长记录', note: '毕业证与评级同屏；确认后进入路线升学，大学学士证书确认后进入成长记录。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-28', title: '升学挑战 · 成绩单', type: '结果页', modes: '升学挑战', status: '缺失', preview: 'schoolResult', path: '年级结算／毕业考止步 → 成绩单', note: '成绩单按科目、评价、正确率三列呈现；年级结算不颁年级证书。静态稿与正式游戏接入分开。', source: `${UI_SOURCES.school}；2026-12-09 已确认需求` },
  { id: 'PAGE-29', title: '第 25 题前 · 决胜规则提示', type: '对局中流程提示', modes: '组队竞答', status: '缺失', preview: 'decisive', path: '第 24 题结束且比赛继续 → 提示新规则 → 第 25 题', note: '说明正常未撞掉的正确方块会掉落。一次性提示单列，持续阶段标识仍挂对局；全屏、覆盖层或页内条幅待定。', source: `${UI_SOURCES.teams} §7.2、§11–12` },
  { id: 'PAGE-30', title: '组队竞答结算', type: '结果页', modes: '组队竞答', status: '已存在', preview: 'teamResult', path: '终局过渡 → 红胜／蓝胜／平局 → 返回主界面或重新体感准备', note: 'v1.108 本地按 V2 PAGE30 坐标接入红胜／蓝胜／平局素材及按钮焦点图，角色为静帧；胜负按存活生命，队分为队员累计答对次数×10，仅显示队分；重玩保留年级并重置准备。真实动态与线上待核验。', source: 'TeamQuiz-DevKit-261218-v2、组队竞答-状态对照说明；用户确认队分口径' },
  { id: 'PAGE-31', title: '冲顶大战胜负表演', type: '结算前过场', modes: '答题冲顶', status: '缺失', preview: 'summitFinale', path: '同题全员落稳并判胜 → 胜负表演 → 淡入级数榜', note: '冠军（可并列）庆祝，其余玩家做不情愿的庆祝；时长和具体编排待表现设计。', source: `${UI_SOURCES.end} §3、§5.2` },
  { id: 'PAGE-32', title: '组队竞答胜负表演', type: '结算前过场', modes: '组队竞答', status: '缺失', preview: 'teamFinale', path: '同题伤害结算并判胜／平局 → 胜负表演 → 淡入队伍战报', note: '胜队两人庆祝，败队做不情愿的庆祝；同题双方全灭时，两队共同庆祝。时长和具体编排待表现设计。', source: `${UI_SOURCES.end} §3、§5.3；${UI_SOURCES.teams} §10.1` }
];

const ITEMS = [
  { id: 'REQ-001', category: '需求管理', title: '答对穿过正确答案盲盒', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '角色穿过正确盒体，在盒顶进入庆祝动作。', file: '../index.html', updated: '2026-11-27' },
  { id: 'REQ-002', category: '需求管理', title: '答对后庆祝定格约 1 秒', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '上升、定格、下落三段式动作；不改计分。', file: '../index.html', updated: '2026-11-27' },
  { id: 'REQ-003', category: '需求管理', title: '答错撞击错误答案盲盒', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '错误跳跃在盒底附近停住，角色保持撞击姿态。', file: '../index.html', updated: '2026-11-27' },
  { id: 'REQ-004', category: '需求管理', title: '错误盲盒局部震动并显示砖纹', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '只震动被撞盲盒，不触发全屏震动。', file: '../index.html', updated: '2026-11-27' },
  { id: 'REQ-005', category: '需求管理', title: '鼓包持续到下一次答题动作结束', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '新动作结束后用新的答题状态替换旧鼓包。', file: '../index.html', updated: '2026-11-27' },
  { id: 'REQ-006', category: '需求管理', title: '未撞盲盒淡出且不揭示结果', status: STATUS.VERIFIED, priority: '中', owner: '动画开发', note: '限时结束时仅淡出未撞方块，保留重玩和学习空间。', file: '../index.html', updated: '2026-11-27' },
  { id: 'REQ-007', category: '需求管理', title: '保持计分、抽题和提前结算规则不变', status: STATUS.VERIFIED, priority: '高', owner: '玩法开发', note: '本轮仅调整反馈表现，不改变核心规则。', file: '../index.html', updated: '2026-11-27' },

  { id: 'ROLE-001', category: '角色资产', title: '红蓝双角色程序绘制资产', status: STATUS.DONE, priority: '高', owner: '程序绘制', note: '当前角色由主文件内联绘制，独立源文件仍待归档。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ROLE-002', category: '角色资产', title: '答对庆祝展翅姿态', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '定格时关闭外层摇摆和内部待机呼吸。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ROLE-003', category: '角色资产', title: '答错撞击姿态与鼓包图标', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '鼓包由玩家状态持有，跨轮保留至下一次动作结束。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ROLE-004', category: '角色资产', title: '角色独立源文件与命名归档', status: STATUS.TODO, priority: '中', owner: '美术资产', note: '目前 05_资产管理/美术/角色 只有占位目录，待补齐源文件。', file: '../../05_资产管理/美术/角色/', updated: '2026-11-27' },

  { id: 'ANI-001', category: '动画资产', title: '上升—定格—下落三段式跳跃', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '350ms 上升 + 1000ms 定格 + 350ms 下落。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ANI-002', category: '动画资产', title: '正确盲盒开盖与粒子反馈', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: '正确盒使用 hit 状态，保留开盖和庆祝粒子。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ANI-003', category: '动画资产', title: '错误盲盒撞击与砖块纹路', status: STATUS.VERIFIED, priority: '高', owner: '动画开发', note: 'miss 状态使用局部 boxKnock，砖缝绘制在盒体背景。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ANI-004', category: '动画资产', title: '快速重开清理旧局飘字', status: STATUS.VERIFIED, priority: '中', owner: '玩法开发', note: 'Game.start() 清空 floatLayer，避免延迟节点残留。', file: '../index.html', updated: '2026-11-27' },
  { id: 'ANI-005', category: '动画资产', title: '动作参数与状态动画拆分归档', status: STATUS.LATER, priority: '低', owner: '待定', note: '建议项，是否需要拆分尚未确认；当前参数集中在单文件。', file: '03_代码/src/core/', updated: '2026-11-27' },

  { id: 'UI-001', category: 'UI 资产', title: '题干栏与计时条布局', status: STATUS.VERIFIED, priority: '高', owner: 'UI 开发', note: '题干下移，计时条上提，减少高跳角色遮挡。', file: '../index.html', updated: '2026-11-27' },
  { id: 'UI-002', category: 'UI 资产', title: '答案盲盒与结果标签', status: STATUS.VERIFIED, priority: '高', owner: 'UI 开发', note: '结果标签按各玩家 jumpAt 单独延迟显示。', file: '../index.html', updated: '2026-11-27' },
  { id: 'UI-003', category: 'UI 资产', title: '答题飘字与计分反馈', status: STATUS.VERIFIED, priority: '中', owner: 'UI 开发', note: '飘字在动作完成后显示，快速重开会清理旧节点。', file: '../index.html', updated: '2026-11-27' },
  { id: 'UI-004', category: 'UI 资产', title: '菜单版本角标与浏览器标题', status: STATUS.DONE, priority: '中', owner: '程序开发', note: '均从 CFG.VERSION 读取，线上游戏为 v1.18。', file: '../index.html', updated: '2026-12-02' },
  { id: 'UI-005', category: 'UI 资产', title: '独立 UI 设计稿与切图归档', status: STATUS.TODO, priority: '低', owner: '美术资产', note: '05_资产管理/美术/UI 当前为占位目录，待补齐可复用资产。', file: '../../05_资产管理/美术/UI/', updated: '2026-11-27' },

  { id: 'DEV-001', category: '功能开发', title: 'jumpPose 读取当前跳跃结果', status: STATUS.VERIFIED, priority: '高', owner: '玩法开发', note: '使用 jumpCorrect 隔离当前动作，不依赖上一轮 iconMood。', file: '../index.html', updated: '2026-11-27' },
  { id: 'DEV-002', category: '功能开发', title: '鼓包生命周期与过期回调保护', status: STATUS.VERIFIED, priority: '高', owner: '玩法开发', note: '通过数组身份、iconAt、jumpAt 和 actionAt 防止跨局污染。', file: '../index.html', updated: '2026-11-27' },
  { id: 'DEV-003', category: '功能开发', title: '浏览器回归：核心反馈与不同盒高', status: STATUS.VERIFIED, priority: '高', owner: '浏览器验收', note: 'Chrome headless 1280×720，pageerror 为 0。', file: '../../06_测试/', updated: '2026-11-27' },
  { id: 'DEV-004', category: '功能开发', title: '游戏主文件 v1.17 变更归档', status: STATUS.ACTIVE, priority: '高', owner: '项目负责人', note: '本地已有未提交改动；工作台提交不得夹带该文件。', file: '../index.html', updated: '2026-11-27' },
  { id: 'DEV-005', category: '功能开发', title: '工作台 Git 共享维护', status: STATUS.ACTIVE, priority: '高', owner: '项目负责人', note: '事项数据写入 data.js，随仓库提交同步。', file: './data.js', updated: '2026-11-27' },
  { id: 'DEV-006', category: '功能开发', title: '工作台 GitHub Pages 在线入口', status: STATUS.VERIFIED, priority: '高', owner: '项目负责人', note: '已随 main 推送并通过线上浏览器验收，工作台可在线访问。', file: './index.html', updated: '2026-11-27' },
  { id: 'DEV-007', category: '功能开发', title: '玩法规则与 v1.19 题库同步', status: STATUS.LATER, priority: '低', owner: '玩法开发', note: '题库文档明确标注与当前 v1.16 代码未同步，不并入本轮。', file: '../../01_需求/策划案/题库与规则说明_v1.19.md', updated: '2026-11-27' }
];

/* 全局需求树以线上 PC 版本为准；正式表现、规则待定与主机移植分别记录。 */
const REQUIREMENT_TREE = [
  { title: '1. 游戏入口与主界面', items: [
    ['启动游戏后进入主界面', '已实现'],
    ['四个模式入口及横向顺序', '已实现', '组队竞答 → 知识抢答 → 升学挑战 → 错题回顾；原冲顶入口已替换。'],
    ['首次进入默认选中知识抢答', '已实现'],
    ['开场及局前正式素材', '部分实现', 'v1.106 起使用有声启动视频、校园舞台登录页与四入口分层素材；局前 PAGE-02～05 已按正式原型接入。按键、鼠标与触屏完整回归及线上动态待核验。'],
    ['入口选中与未选中状态表现', '部分实现', '四席使用正式 PNG 双态；角色静态图随焦点变化，正式 M1 动作待制作。'],
    ['方向键切换及边界停留', '已实现', 'PC 左右切换，首尾不循环；遥控器另列待移植。'],
    ['确认入口并进入局前配置', '已实现', '空格或点选进入当前模式的首步。'],
    ['版本号显示位置', '已实现', '版本号仅显示在登录开场页，不显示在主界面。'],
    ['主界面返回登录页', '已实现', '通过返回键返回开场封面，不新增屏幕按钮；保留模式焦点与已确认配置。'],
    ['从首个局前配置返回并恢复焦点', '已实现', 'ESC 返回，恢复原模式焦点。']
  ] },
  { title: '2. 开局配置与准备', items: [
    ['各模式配置顺序与默认值', '部分实现', '抢答默认 24 题、3 年级；升学固定单人、组队固定四人（各经年级＋准备）；错题回顾直接进入本机玩家记录。升学对局尚未接入。'],
    ['按模式选择人数与固定人数', '已实现', '抢答 2～4 人、升学固定 1 人、组队固定 4 人；错题回顾单人。'],
    ['年级页卡与包含科目展示', '已实现', 'v1.116 起年级卡下含语音辅读开关与左右翻页箭头，1～2 年级默认开、3～6 默认关；v1.146 起 4～6 年级侧页按定版库底板＋独立学科图标分层，科目按题库覆盖展示。线上视觉与开关听感待核验。'],
    ['知识抢答体感选科', '部分实现', '2～4 人支持手选、随机及无放回补齐；标题剪影首次手动命中后收起，结果阶段 2 秒后切入游戏画面。真实摄像与体感设备待接入核验。'],
    ['其他模式默认全部科目', '部分实现', '升学挑战、组队竞答不单独选科；组队已用全科筛题接入对局，升学对局尚未接入。'],
    ['组队竞答固定分队', '已实现', '准备页固定 1P／2P 红组、3P／4P 蓝组；v1.108 起全员准备后进入组队对局。'],
    ['体感识别、准备与人数门槛', '部分实现', '非组队用 C 玻璃取景窗完整识别状态机（稳定 250ms、举手、满色、暂离宽限、抱臂拒绝）；Q／R／U／P 模拟入场与撤销，组队保留双队卡。真机待移植。'],
    ['按位置自动分配不重复角色', '待确认', 'PC 原型按站位分配四色小鸟；正式配色对应关系待定。'],
    ['局前返回与已选配置保留', '已实现', '支持逐级后退并保留配置；从选科回到准备时清除当次已选科目。']
  ] },
  { title: '3. 题库与题目呈现', items: [
    ['按年级与月份匹配选题', '部分实现', '知识抢答开局固定当前月往前 12 个自然月，9 月跨年级；未标月份题按所属年级全年可用，科目及所有保底仍受窗口约束。旧题尚未配置月份，学前题尚未入库；其他适用模式待对局入口实现后接入。'],
    ['题库规模、识字门禁与题面质量', '部分实现', '题库 2026-12-22.34 共 12,898 题（c0ae826a 同步飞书 r4214 采用题）；九位题号。题目语义质量、配音对应及覆盖仍须核验。'],
    ['四模式筛题及升学阶段题源', '部分实现', '知识抢答与组队竞答按所选年级、全科筛题；知识抢答另受 12 个月窗口约束。升学按当前年级、全科（7 年级及以上沿用 6 年级题源）尚未接入对局；错题回顾按本机记录取题。'],
    ['文字题题干与选项', '已实现', '题干与答案按同一时钟入场（V2.1 约 360ms），可作答后待语音结束开始 7 秒倒计时；电视远距离阅读字号与行宽仍待表现设计。'],
    ['题库 JSON 与题图规范 v1.0', '已实现', '已定义 7 题型、难度、图片命名与引用。Schema 和技术说明可在资源库「题库」下载。'],
    ['存量题图整理与接入', '已实现', '正式图库初始为 30 张透明 PNG：16 张共用、14 张选项专用。已随游戏打包；原始迁移图单独归档。'],
    ['独立题库与发布时打包', '已实现', '唯一 JSON、索引和题图随同一 Git 版本校验构建。游戏开局和重开不另请求题库，刷新才切换。'],
    ['题库管理与手动更新', '部分实现', '已有题库管理入口和草稿、修订及发布门禁相关代码；共享服务部署、图片管理及发布闭环需另行核验，不将代码存在视为线上闭环完成。'],
    ['题干外置配图接入', '已实现', '计时条下方有独立大图区，兼容通用配图以及单组、双组计数图。'],
    ['答案辅助图片', '已实现', '支持图片选项和文字答案附图，洗牌时图文同移。存量纯图题已换正式 PNG，未批量补绘文字附图。'],
    ['局前题目配音开关', '已实现', 'v1.116 年级页接入玩家可见的语音辅读开关：1～2 年级默认开、3～6 默认关，上下键反转、按年级暂存、OK 提交；组队经 team-start 同步同一布尔值门控题干朗读。开关只控制题干朗读，不影响音乐音效。'],
    ['题干预录音频与自动播放', '部分实现', 'CFG.QUESTION_VOICE 总闸默认开，并有玩家可见的年级开关；按题号映射专属录音（voice-index.js 约 11,617 个题号、10,192 个唯一音频），无专属录音时回退通用“请看题目作答”提示（OGG 共 22,514 个）。加载失败或 8 秒超时无声出题；线上实际发声与文本一致性待核验。'],
    ['配音筛题与题源 QA', '未实现', '正式配音开启后只抽有题干音频的题，发布前做题源和媒体检查；不设计玩家可见的异常流程。'],
  ] },
  { title: '4. 通用对局流程', items: [
    ['初始化玩家、进入首题', '已实现', '知识抢答走 Game.start／nextRound；组队竞答走 team-competition.html；升学对局尚未接入。'], ['抽题、答案分配及作答计时', '已实现', '知识抢答与组队按配置抽题；单题 7 秒、语音结束起算，末 3 秒倒计时音效。'],
    ['跳跃输入与有效性判断', '部分实现', '已有按键和触屏模拟；真人体感待移植。'],
    ['答对撞击反馈', '部分实现', '知识抢答木箱被撞后碎开、答案独立下飘；v1.141 起答对判定符号上移至箱顶上方（绿勾），v1.161 连胜标签调用正式素材。线上动态验收待核。'],
    ['答错撞击反馈', '部分实现', '原箱去饱和并同步下坠，文字／图片／符号保留原色；错判红叉上移至箱顶上方。角色动作与线上动态验收待核。'],
    ['未撞答案处理', '已实现', '知识抢答未撞不扣分，按题号来源记录到本机错题回顾。'],
    ['成绩展示、下一题与关卡过场', '已实现', '蓝色挂签收题＋合匣动画后进入下一题；收题立即显示，不等判定动画。'], ['各模式结束后进入对应结果流程', '部分实现', '知识抢答与组队竞答已有结算流程；升学、错题回顾结果流程口径待确认。']
  ] },
  { title: '5. 知识抢答（竞技模式）', items: [
    ['知识抢答人数、题数及筛题配置', '已实现', '独立选择题数、年级与人数；首次准备后跳选科目，配置传入对局。'],
    ['正确机会分配', '已实现', '多人先定轮型配额并全局洗牌，再优先分给累计正确位最少者；完整合法局末机会相等，局中差最多 1。知识抢答当前支持 2～4 人。'],
    ['得分、连对及决胜倍率', '已实现', '答对 +10、答错 −5、不跳 0 且不清连对；连对第 3／5／8 次起 ×1.2／1.5／2；个人最后 3 次正确机会额外 ×2，不等于最后 3 题'],
    ['开场、换关与揭晓节奏', '部分实现', 'v1.159 起单题 7 秒，语音结束起算、末 3 秒倒计时音效；v1.124 蓝色挂签＋合匣动画收题，v1.129/130 修复跳题，v1.131 去 timeup 且挂签立即显示。正确位置撞击后等待 2 秒，等待内新作答重新计时。角色入场与线上动态待核。'],
    ['冠军表演、小红花与同分排名', '已实现', 'v1.115 接入 24fps 冠军演出（8 张胜利／鼓掌图集，每组 72 帧）；按真实成绩并列同名次、占位排名，并列冠军逐位演出不可跳过。v1.121 总榜复用局内帧，v1.156 修复角色落点。线上完整演出与重开返回待验。'],
    ['答题反馈与全错轮', '部分实现', '木箱命中后按各玩家撞击时刻独立下落；v1.141 等全部判定完成后清场，避免截止瞬间反馈被同帧清掉；全错轮播 S17 一次。图片、混合答案和线上动态待验。'],
    ['角色动作调试', '部分实现', 'bird-debug.html 为独立开发调试工具，支持动作、坐标、缩放、独立位移、逐帧与参数复制；不计玩家页面。默认动作坐标、缩放和位移时长已与 v1.47 游戏代码核对一致；完整动态预览待线上验收。']
  ] },
  { title: '6. 2V2 协作对战模式（组队竞答）', items: [
    ['四人固定分队与局前准备', '已实现', '准备页固定 1P／2P 红组、3P／4P 蓝组；全员准备后经 team-start 进入组队对局。'],
    ['共同题目与各自撞或不撞', '已实现', 'team-competition.html 按同题作答、语音结束后 6 秒倒计时，期间可提前作答；图片题暂不纳入组队题池。'],
    ['个人生命与多来源伤害', '部分实现', '按每人剩余生命判胜；正式玩法含生命与伤害，具体多来源叠加与真机断流按共用稿仍待核验。'],
    ['团队进攻与同题抵消', '部分实现', '组队页面已编写能量与进攻事件；门槛、同题抵消等时序仍待完整对局联调。'],
    ['队友待救援与递增复活', '部分实现', '救援与复活逻辑已编写，正式入口完整流程与递增门槛待验证。'],
    ['第 25 题起正确方块掉落', '待确认', '正常未撞掉的正确方块可砸伤对应玩家；识别断流按共用稿不撞不受伤，待真机接入核验。'],
    ['动态人数答案部署与机会平衡', '未实现', '正式组队固定 4 人（2v2）；2v1、1v1 权重与公平阈值待设计验证。'],
    ['同题伤害、胜负与结算', '已实现', 'v1.108 起按剩余生命判红胜／蓝胜／平局，队分＝两名队员答对次数×10；PAGE-30 三态结算与焦点图已接入。长局僵局处理待确认。'],
    ['团队进攻、救援与胜负表现', '部分实现', '结算三态已接入（角色为静帧，不宣称动画）；胜队／败队完整动作与战报明细待表现设计与线上核验。']
  ] },
  { title: '7. 冲顶大战模式（历史需求，入口已移除）', items: [
    ['目标级数、起始年级与人数配置', '未实现', '原配置代码保留作历史参考，v1.83 入口已替换为错题回顾，当前无法从主界面进入。'],
    ['答对升一级、答错降一级、不撞不变', '未实现', '玩家始终参赛；低处台阶及底部表现待设计'],
    ['飞行撞击与同题统一结算', '未实现', '有效跳跃即时记录并撞击揭晓，飞行最长 3 秒；全员落稳后判断胜负'],
    ['目标达成、排名与结算', '未实现', '同题多人达标并列第一，不按跳跃先后或识别速度定胜负；其余按级数排名，同级并列'],
    ['全员同屏镜头与固定尺寸题目答案', '未实现', '角色台阶随镜头缩放，答案保持同一视觉高度和大小；极端高度差辨识待设计'],
    ['公平随机机会与多人题库', '未实现', '沿用竞技公平随机思路；终局机会差及题源充足性待验证'],
    ['飞升动作与胜负表演', '未实现', '对局内保留冲顶提示；正常结束先播胜负表演再淡入级数榜，未获胜玩家做不情愿的庆祝'],
    ['追赶体验与长局结束条件', '待确认', '高度差扩大可能形成垃圾时间；追赶机制及长时间僵局处理尚未确定']
  ] },
  { title: '8. 个人升学模式', items: [
    ['单人起始年级、题源与体感准备', '部分实现', 'PC 已接共用 PAGE-03 的 1～6 年级单选和固定单人准备；全科筛题、升学对局及 7 年级以上题源未接入。'],
    ['入场通知与四学段路线', '未实现', '仅从一年级入场显示小学入学通知书；其余起始年级直接看小学、初中、高中、大学四校路线，不把跳过的年级记为完成。'],
    ['左右两项与跳跃选答', '未实现', '仅左右两项，每题最多提交一次；撞砖后落在所撞砖正下方，切题保持原侧，超时留在原位。'],
    ['答案判定与完整揭示', '未实现', '保留题干与选项；超时在题板反馈，不模拟作答或触发撞砖。'],
    ['普通年级进度与止步判定', '未实现', '进度上限为年级序号 + 9，一年级 10 格、大四 25 格；新年级从 0 开始。答对 +1，答错或超时 −1；1→0 继续，扣前已为 0 再错或超时止步。'],
    ['年级升级与学段升学', '未实现', '年级升级为揭示→路线→升级表演→新年级；毕业考通过后毕业证与评级同屏，确认后路线→升学表演；大学学士证书确认后进入成长记录。'],
    ['毕业考试题数与生命', '未实现', '固定 24 题、初始 3 命；答错和超时均占一题并扣一命，生命归零立即止步，末题归零也优先止步；问完仍有生命才通过。'],
    ['成绩单、毕业证与评级', '未实现', '年级结算及毕业考止步使用成绩单；考试通过使用学段毕业证，不额外颁年级证书。毕业考仅统计实际出现学科，每科错 0／1／2 题为 A+／A／B。'],
    ['超时未提交', '未实现', '普通年级扣一格，扣前已为 0 则止步；毕业考占一题并扣一命。题板反馈但不触发撞砖；不改变知识抢答未答口径。']
  ] },
  { title: '9. 结算后与对局中断', items: [
    ['知识抢答：再来一局、返回主界面与焦点', '已实现', '结算默认聚焦「再来一局」，沿用题数、年级、人数及科目，只重做准备；ESC 回结算，返回主界面恢复模式焦点。组队结算可重玩回四人准备；升学对局未接入。'],
    ['正常结算的成绩及操作', '部分实现', '知识抢答按真实成绩并列同名次、占位排名；组队按生命判胜、队分＝答对次数×10。升学成绩单、冲顶级数榜及错题回顾结算口径待确认或实现。'],
    ['结算表演与成绩淡入', '部分实现', '知识抢答 24fps 冠军演出后 330ms 渐入总榜；组队 v1.108 三态结算（角色静帧）。升学成绩单／毕业证与冲顶胜负表演尚未接入。'],
    ['暂停与继续原题', '部分实现', 'v1.60 知识抢答局内 Esc 暂停并可恢复进度，主机按键与其他模式待移植或接入。'],
    ['中途退出及全员断流作废', '部分实现', 'v1.60 局内可主动退出返回模式主界面；全员断流处理和平台退出待移植。'],
    ['单人断流及恢复', '未实现', '不暂停，本题按断流未作答处理，不补算；位置显示断流及恢复，从下一题恢复参与。长期离场处理待确认']
  ] },
  { title: '10. 游戏资源与表现', items: [
    ['角色造型', '部分实现', 'v1.162 起接入四色七动作固定倍率并校正撞箱、空中衔接与接地锚点；知识抢答各角色使用正式动作序列。个别缺失动作仍用替代，身体与表情独立分层尚未完成。'],
    ['身体动作与面部表情', '部分实现', '按角色性格区分演出；使用鸟类体态，确保平视可辨。身体与面部分层，动作盘点不增项'],
    ['游戏场景与 UI', '部分实现', 'v1.135 接入 7 张 1920×1080 场景底图，知识抢答 5 关按关卡切换；局前四页与局内 V2.1 均用正式素材。动态验收待完成。'], ['题目图形与语音素材', '部分实现', '已有题图与约 11,617 个题号的语音映射（10,192 个唯一音频、22,514 个 OGG）；题目内容变化后的匹配、音频覆盖和实际发声均待核验。'],
    ['音效与倒计时音频', '部分实现', '正式 B01～B04、S01～S17 已接入；v1.166 修正对局音乐并移除新题音效，v1.160 末 3 秒倒计时音、v1.113 无正确答案播 S17。实际听感、混音与多人叠音待核验。']
  ] },
  { title: '11. 遥控器界面操作（移植阶段处理）', items: [
    ['方向键切换焦点与清晰焦点反馈', '待移植', 'PC 已有方向键与焦点反馈；真机遥控器键位及反馈待接入。'],
    ['确认键选择及配置操作', '待移植', 'PC 支持空格或指针操作；平台确认键待映射。'],
    ['返回键、暂停及退出操作', '待移植', 'PC 支持局前 ESC 返回及知识抢答局内暂停退出；平台按键和真机操作待接入。'],
    ['各页面遥控器操作与边界校验', '待移植', '覆盖菜单、配置、结算及异常场景；随整体遥控器接入在移植阶段统一校验']
  ] },
  { title: '12. 游戏中体感操作（移植阶段处理）', items: [
    ['多人独立识别与玩家位置映射', '待移植', '目标支持 1～4 人；设备接入和映射在移植阶段完成'],
    ['真机跳跃识别与输入映射', '待移植', '真实体感接入在移植阶段完成；网页键盘与触屏模拟见「通用对局流程」'],
    ['多人同时动作与重复输入处理', '待移植', '设备输入及每题有效次数随真机接入在移植阶段验证'],
    ['识别丢失、重新进入与恢复', '待移植', '处理规则已在共用稿定义（不暂停、按未作答处理）；识别阈值与恢复判断随真机接入在移植阶段验证'],
    ['真机识别准确性、响应与反馈', '待移植', '真实设备验收在移植阶段完成']
  ] },
  { title: '13. 数据埋点（移植阶段处理）', items: [
    ['游戏进入、退出与基础信息上报', '待移植', '已提交网页原型未发现正式埋点；平台接口与接入方式在移植阶段按平台规范接入'],
    ['模式、人数和开局信息上报', '待移植', '上报字段口径随平台接入在移植阶段确认'],
    ['对局、答题与结算数据上报', '待移植', '事件与触发时机随平台接入在移植阶段确认'],
    ['暂停、继续及异常退出数据上报', '待移植', '异常边界随平台接入在移植阶段确认'],
    ['埋点校验与平台联调', '待移植', '按项目埋点规范在移植阶段联调']
  ] },
  { title: '14. 卡路里上报（移植阶段处理）', items: [
    ['卡路里数据获取与玩家关联', '待移植', '数据来源和玩家标识口径随平台接入在移植阶段确认'],
    ['卡路里计算口径与上报时机', '待移植', '计算责任、单位及上报周期随平台接入在移植阶段确认'],
    ['卡路里数据上报与异常处理', '待移植', '平台接口及中断补报规则随平台接入在移植阶段确认'],
    ['卡路里上报联调与验收', '待移植', '真机数据和平台接收结果在移植阶段验证']
  ] },
  { title: '15. 移植团结引擎（主机相关需求统一归入移植阶段）', items: [
    ['引擎工程与目标平台构建', '待移植', '仓库网页原型不代表目标引擎工程完成'],
    ['游戏流程、玩法与题库迁移', '待移植', '讨论稿提及现有团结代码，实际工程和迁移进度在移植阶段核实'],
    ['遥控器、体感与平台能力接入', '待移植', '设备 SDK 和平台接口在移植阶段接入'],
    ['素材、动画及音频适配', '待移植', '资源替换与引擎导入规范在移植阶段核实'],
    ['目标设备性能、构建与真机验收', '待移植', '性能指标及设备测试在移植阶段完成']
  ] },
  { title: '16. 错题挑战／回顾模式（V1.0 需求已登记）', items: [
    ['需求文档与待确认口径', '待确认', `${UI_SOURCES.review} 已登记：主动答错、超时及未作答均收集；错题按人脸角色 ID 归属并跨设备共享。入口汇总数、长列表与空状态文案、升学单题时限与计时起止、身份核对／存储同步／题目答案标识稳定性、题库下架与修正同步均待产品、技术或 QA 确认。`],
    ['跨模式收集个人错题', '部分实现', '本机按座位收集知识抢答答错和正确位未跳（review-store.js）；组队作答错题收集与 v1.165 语音配置待核对，升学及人脸角色 ID 待接入，同座同题合并。'],
    ['模式入口与玩家错题列表', '部分实现', '错题回顾替换原冲顶入口；本机座位列表按数量及最近时间排序，入口汇总数量口径待确认。'],
    ['选择玩家与人脸身份核对', '部分实现', '本机试玩模拟身份确认，不启用摄像头；真实人脸角色 ID 待平台接入。'],
    ['单人挑战与左右跳选答', '部分实现', '单人随机挑战本机错题，左右键选边并确认；目前 20 秒为原型试玩计时，正式升学模式计时口径待核对。'],
    ['按来源生成选项与题库变化', '部分实现', 'V1.0 要求保存人脸角色 ID、题目 ID、来源模式、产生时间、当次对应选项及必要版本／快照；当前 PC 按当前题库生成一对正误选项并支持题目图片，不可用题目暂不显示，保留本机记录避免题库不完整时误删。正式下架清理、稳定选项 ID 和跨模式来源待接入。'],
    ['逐题消除、结算与继续挑战', '部分实现', '本机答对立即保存并消除；结算显示消除数和错误数，未消除可继续挑战；设备及完整线上流程待验。'],
    ['跨设备共享与数据一致性', '未实现', '错题与人脸角色 ID 关联，跨设备共享；身份、存储、稳定题目及答案标识与同步能力均待技术验证。']
  ] },
  { title: '17. 角色动画（动画需求清单 v1.0）', items: [
    ['每局 G0 开场 → G1 待机', '部分实现', '知识抢答已接入四色角色的入场和待机表现；v1.91 调整聪聪、乐乐登场倍率并从待机首帧衔接，v1.167 首题前仅补载失败动作帧并限制补发总量，弱网动态待核验。其他模式尚未接入对局，登场不等同于完整 G0 打招呼需求。'],
    ['三段式：上跳 → 结果表现 → 下落', '部分实现', '知识抢答已接入四色角色各自的胜利和失败下落，每套 12 帧、12 fps；胜利最后一帧到目标点，失败首帧到目标点。独立 G4／G5 表演及其他模式完整接入仍待完成，动态表现待核验。'],
    ['组队竞答角色动作复用与救援', '未实现', '拳头／掉落方块命中（T1）复用 G5，不另做；归零播 T3 待救援循环，救回播 T4 复活。'],
    ['结算庆祝与毕业动作复用', '部分实现', 'v1.115 起知识抢答冠军演出使用四角色 24fps 胜利／鼓掌正式序列（每组 72 帧），v1.162 校正接地锚点；升学毕业动作尚未接入。年级成绩单不颁年级证书，线上动态待核验。'],
    ['四色制作规格与去重数量', '待确认', '原稿 15 个情境 × 4 色为 60；按 T1 复用暂列 14 套设计、56 个配色制作位。基准 12 fps；具体帧数、G3 循环与收尾、E1／E2 时长待定。蓝鸟 G2 的 12 帧试样待验收姿态幅度。']
  ] }
];

/* 筛选、组摘要和首页共用同一状态定义，移植阶段不计入网页需关注。 */
const REQUIREMENT_STATES = [
  { label: '已实现', css: 'req-done', color: 'done' },
  { label: '部分实现', css: 'req-partial', color: 'partial', attention: true },
  { label: '未实现', css: 'req-unimplemented', color: 'missing', attention: true },
  { label: '待确认', css: 'req-unknown', color: 'unknown', attention: true },
  { label: '待移植', css: 'req-porting', color: 'porting' }
];

/* 使用原生 details 提供键盘可操作的展开收起，不影响原事项清单。 */
document.addEventListener('DOMContentLoaded', () => {
  const resource = document.getElementById('resourceLibrary');
  if (!resource || document.getElementById('requirementTree')) return;
  const style = document.createElement('style');
  style.textContent = `
    .ui-page-group{margin:10px 0;border:1px solid #e1e7ef;border-radius:12px;overflow:hidden}.ui-page-group>summary{display:flex;align-items:center;gap:9px;padding:11px 14px;background:#f7f9fc;cursor:pointer;list-style:none}.ui-page-group>summary::-webkit-details-marker{display:none}.ui-page-group>summary:before{content:'›';color:#4774ad;font-size:18px}.ui-page-group[open]>summary:before{content:'⌄'}.ui-group-title{font-weight:800}.ui-group-subtitle,.ui-group-count{color:#718096;font-size:12px}.ui-group-count{margin-left:auto}.ui-group-pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:10px 12px 12px}.ui-page-card{display:grid;grid-template-columns:132px minmax(0,1fr);gap:10px;align-items:center;padding:9px;border:1px solid #e1e7ef;border-left:3px solid #8069c7;border-radius:10px;background:#fff}.ui-page-card.present{border-left-color:#169b82}.ui-page-card.partial{border-left-color:#e89a35}.ui-page-card.missing{border-left-color:#d95d5d}.ui-page-thumb{display:block;width:132px;height:74px;border-radius:7px;background:#eaf1fb}.ui-page-card summary{cursor:pointer;list-style:none}.ui-page-card summary::-webkit-details-marker{display:none}.ui-page-name{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.ui-page-name strong{font-size:14px}.ui-page-state{padding:3px 6px;border-radius:10px;background:#f1edfa;color:#5841a0;font-size:10px;font-weight:800}.ui-page-card.present .ui-page-state{background:#e4f5ed;color:#087154}.ui-page-card.partial .ui-page-state{background:#fff1d7;color:#895100}.ui-page-card.missing .ui-page-state{background:#fde8e8;color:#af3434}.ui-page-brief{margin:5px 0 0;color:#586b82;font-size:12px;line-height:1.4}.ui-page-more{margin-top:7px;padding-top:6px;border-top:1px solid #edf0f5;color:#718096;font-size:11px;line-height:1.45}.ui-page-more a{color:#426aa2}.ui-page-scope{margin-top:12px}.ui-page-scope p{font-size:12px}
    .ui-mode-path{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:9px 12px 0;color:#475e76}.ui-mode-path strong{font-size:12px;margin-right:3px}.ui-mode-path button{border:1px solid #c5d5e7;border-radius:6px;background:#f4f8fd;color:#244e80;padding:6px 8px;font:inherit;font-size:12px;cursor:pointer}.ui-mode-path button:focus-visible,.ui-page-card summary:focus-visible,.ui-page-group>summary:focus-visible{outline:2px solid #2d72e8;outline-offset:2px}.ui-stage+.ui-stage{border-top:1px solid #e1e7ef}.ui-stage h3{margin:9px 12px 0;padding-left:9px;border-left:2px solid #b1c9e7;color:#365677;font-size:13px;line-height:1.4}.ui-page-more strong{color:#253f5b}.ui-page-more div+div{margin-top:4px}.ui-page-scope ul{padding-left:20px;font-size:13px;line-height:1.6}.ui-page-scope li+li{margin-top:5px}
    @media(max-width:760px){.ui-page-overview{padding:16px;margin:16px 0}.ui-page-heading{display:block}.ui-page-counts{justify-content:flex-start;margin-top:12px}.ui-group-pages{grid-template-columns:1fr}.ui-page-card{grid-template-columns:96px minmax(0,1fr)}.ui-page-thumb{width:96px;height:54px}.ui-group-subtitle{display:none}}
    .ui-page-overview{margin:24px 0;padding:24px;border:1px solid #dce4ee;border-radius:18px;background:#fff;color:#14253d;box-shadow:0 12px 30px rgba(19,52,88,.07)}
    .requirement-tree{margin:24px 0;padding:24px;border:1px solid #dce4ee;border-radius:18px;background:#fff;color:#14253d;box-shadow:0 12px 30px rgba(19,52,88,.07)}
    .ui-page-overview[hidden]{display:none}.ui-page-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:18px}.ui-page-heading h2{margin:5px 0 7px;font-size:22px}.ui-page-heading p{margin:0;color:#586b82;font-size:13px;line-height:1.5}.ui-page-counts{display:flex;flex-wrap:wrap;gap:7px}.ui-page-count{display:flex;align-items:center;gap:5px;padding:6px 9px;border-radius:8px;background:#f1edfa;color:#5841a0;font-size:12px;font-weight:700}.ui-page-count b{font-size:18px}.ui-page-count.present{background:#e4f5ed;color:#087154}.ui-page-count.partial{background:#fff1d7;color:#895100}.ui-page-count.missing{background:#fde8e8;color:#af3434}.ui-thumb-label{display:block;margin-top:3px;color:#718096;font-size:10px}.ui-page-thumb{object-fit:cover}.ui-page-scope{border-top:1px solid #dce4ee;color:#586b82}.ui-page-scope summary{padding:10px 2px;cursor:pointer;font-weight:700;color:#426aa2}.ui-page-scope p{line-height:1.5}@media(max-width:760px){.ui-page-overview{padding:16px}.ui-page-heading{display:block}.ui-page-counts{margin-top:12px}}
    .requirement-tree h2{margin:0 0 8px;font-size:22px}.requirement-tree p{margin:0 0 16px;color:#586b82;line-height:1.6}
    .requirement-tree .req-filter{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 8px;font-weight:700}.requirement-tree select{min-height:44px;max-width:100%;padding:8px 36px 8px 12px;border:1px solid #9aaec4;border-radius:8px;background:#fff;color:#14253d;font:inherit}.requirement-tree select:focus-visible,.requirement-tree summary:focus-visible{outline:3px solid #2d72e8;outline-offset:2px}
    .requirement-tree .req-filter-info{font-size:13px}.requirement-tree details{border-top:1px solid #dce4ee}.requirement-tree summary{padding:14px 4px;cursor:pointer;font-weight:700;line-height:1.7}.requirement-tree .req-group-title{margin-right:10px}.requirement-tree .req-counts{display:inline-flex;flex-wrap:wrap;gap:5px;vertical-align:middle;font-size:12px;font-weight:600}.requirement-tree .req-count{padding:2px 7px;border-radius:6px;white-space:nowrap}.requirement-tree .req-count.req-done{background:#e4f5ed}.requirement-tree .req-count.req-partial{background:#fff1d7}.requirement-tree .req-count.req-unimplemented{background:#fde8e8}.requirement-tree .req-count.req-unknown{background:#eee8fb}.requirement-tree .req-count.req-porting{background:#e3edf9}
    .requirement-tree ul{list-style:none;padding:0 4px 12px;margin:0}.requirement-tree [hidden]{display:none}
    .requirement-tree li{display:flex;flex-wrap:wrap;gap:6px 12px;padding:8px 0;line-height:1.5}.requirement-tree .req-name{flex:1 1 190px;min-width:0;overflow-wrap:anywhere}
    .requirement-tree .req-state{font-weight:700;white-space:nowrap}.requirement-tree .req-done{color:#087154}.requirement-tree .req-partial{color:#895100}.requirement-tree .req-unimplemented{color:#af3434}.requirement-tree .req-unknown{color:#5841a0}.requirement-tree .req-porting{color:#4a6fa5}.requirement-tree .req-note{flex-basis:100%;color:#586b82;font-size:13px}
    .module-stat.porting{background:#e3edf9;color:#315a85}.module-segment.porting{background:#638dbb}
    .ui-variant-link{border:1px solid #c5d5e7;border-radius:7px;background:#f5f9fd;color:#244e80;padding:6px 8px;min-height:36px;font:700 12px/1.3 system-ui,sans-serif;cursor:pointer;margin:6px 6px 0 0}.ui-variant-link:focus-visible{outline:2px solid #2d72e8;outline-offset:2px}
    .ui-demo{min-width:0;margin:8px 0 0;border:1px solid #ccdef1;border-radius:10px;background:#eaf2fb;color:#17395c;padding:10px;font:700 12px/1.45 system-ui,sans-serif}.ui-demo figcaption{margin-top:7px;color:#456280;font-size:11px;font-weight:500}.ui-demo-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 8px;margin-bottom:8px}.ui-demo-clock{display:inline-flex;align-items:center;gap:5px;background:#d2e3f6;padding:2px 6px;border-radius:6px;white-space:nowrap}.ui-demo-clock i{width:23px;height:4px;border-radius:3px;background:linear-gradient(90deg,#326dac 68%,#adc7e4 68%)}.ui-demo-voice{border-radius:6px;padding:2px 6px;background:#d9f1e9;color:#11614c}.ui-demo-stem,.ui-demo-voice-row{display:flex;align-items:center;justify-content:space-between;gap:8px;border-radius:8px;background:#fff;padding:8px}.ui-demo-options,.ui-demo-grades,.ui-demo-players{display:grid;gap:5px;margin-top:7px}.ui-demo-options,.ui-demo-players{grid-template-columns:repeat(3,minmax(0,1fr))}.ui-demo-options>span,.ui-demo-players>span,.ui-demo-grades>span{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px;border-radius:7px;background:#d0e2f8;padding:5px 2px;text-align:center}.ui-demo-options em,.ui-demo-players em{font-style:normal}.ui-demo-grades{grid-template-columns:repeat(6,minmax(0,1fr));margin:0 0 8px}.ui-demo-grades>span{display:block;line-height:1.4}.ui-demo-grades small{display:block;font-size:10px;color:#31577b}.ui-demo-grades .selected{outline:2px solid #306caa;background:#fff}.ui-demo-switch{border-radius:20px;padding:3px 8px;background:#e1e8f0;color:#364d64;white-space:nowrap}.ui-demo-switch.on{background:#cbeee2;color:#0c5a45}.ui-demo-alert{margin-top:7px;border:1px solid #e8c487;border-radius:7px;background:#fff0d5;color:#734915;padding:6px}.ui-demo-players .is-paused{background:#ffefcf;color:#754614}.ui-demo-players .is-recovering{background:#d8efe6;color:#155e48}
    @media(max-width:600px){.requirement-tree{padding:16px;margin:16px 0}.requirement-tree summary{min-height:44px;box-sizing:border-box}.requirement-tree li{gap:4px 8px}}
    /* 卡片首屏只露画面、名称与状态；不需要展开详情才能看见示意。 */
    .ui-group-pages{grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));align-items:start}
    .ui-page-card{display:block;padding:9px;min-width:0;overflow-wrap:anywhere}.ui-page-figure{margin:0}.ui-page-figure .ui-page-thumb{width:100%;height:auto;aspect-ratio:16/9;max-height:280px;object-fit:contain}.ui-page-headline{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 8px;margin:8px 0 3px}.ui-page-headline h4{margin:0;font-size:14px}.ui-page-details>summary{color:#426aa2;font-size:12px;line-height:1.5;padding:4px 0}.ui-page-details>summary::before{content:'› ';color:#4774ad}.ui-page-details[open]>summary::before{content:'⌄ '}.ui-page-type{font-size:11px;color:#586b82}.ui-page-card .ui-variant-link{display:block;width:max-content;max-width:100%;text-align:left}.ui-page-extra{margin-top:7px}.ui-page-extra .ui-page-thumb{width:min(100%,200px);height:auto}.ui-page-card [hidden]{display:none}
    @media(max-width:760px){.ui-group-pages{grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr))}.ui-page-figure .ui-page-thumb{max-height:230px}}
    .ui-state-section + .ui-state-section{margin-top:14px}.ui-state-heading{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:6px 0;color:#365677;font-size:13px}.ui-state-heading span{font-size:11px;color:#586b82}.ui-state-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ui-page-card.has-states{grid-column:1/-1;display:flex;flex-direction:column;align-items:stretch;gap:0}.ui-page-card.has-states .ui-page-headline{order:-2;margin-top:0}.ui-page-card.has-states .ui-page-type{order:-1;margin:0 0 4px}.ui-state-card{min-width:0;margin:0;padding:8px;border:1px solid #dce7f2;border-radius:9px;background:#f8fbff;scroll-margin-block:16px}.ui-state-card:focus,.ui-page-card:focus{outline:2px solid #2d72e8;outline-offset:2px}.ui-state-card>figcaption{color:#244e80;font-size:13px;font-weight:800}.ui-state-card .ui-demo{margin:5px 0 0}.ui-state-card p{margin:5px 0 0;color:#456280;font-size:11px;line-height:1.45}.ui-demo-stem.has-picture{display:grid;grid-template-columns:minmax(0,1fr);justify-content:stretch;gap:7px}.ui-demo-stem-picture{display:block;width:100%;height:auto;aspect-ratio:400/188}.ui-demo-answer-cue{display:inline-block;color:#255974;font-size:9px;white-space:nowrap}
    .ui-page-filter{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.ui-page-filter button{padding:8px 14px;border:1px solid #b8cbe0;border-radius:8px;background:#fff;color:#244e80;cursor:pointer}.ui-page-filter button[aria-pressed="true"]{background:#244e80;color:#fff}.ui-page-group[hidden],.ui-stage[hidden],.ui-page-card[hidden]{display:none}.ui-no-snapshot{margin:8px 0;color:#586b82;font-size:12px}
    .ui-state-snapshot{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain}
    @media(max-width:700px){.ui-state-grid{grid-template-columns:minmax(0,1fr)}}
    @media(max-width:380px){.ui-demo-grades{grid-template-columns:repeat(3,minmax(0,1fr))}}
  `;
  document.head.appendChild(style);
  const uiPanel = document.createElement('section');
  uiPanel.id = 'uiPageOverview';
  uiPanel.className = 'ui-page-overview';
  uiPanel.setAttribute('aria-labelledby', 'uiPageOverviewTitle');
  const uiCounts = ['已存在', '部分存在', '缺失', '待确认'].map((status) => ({
    status,
    count: UI_PAGE_OVERVIEW.filter((page) => page.status === status).length
  }));
  /* 缩略图只表达页面结构，不冒充已存在的游戏截图或最终设计稿。 */
  const uiPreview = (page) => {
    // 只挂载游戏实际画面；不存在或未经核实的页面不使用示意图冒充。
    const snapshots = {
      'PAGE-04': 'page04-players.png', 'PAGE-05': 'page05-ready.png',
      'PAGE-06': 'page06-subjects.png', 'PAGE-11': 'page11-results.png',
      'PAGE-14': 'page14-champion.png', 'PAGE-15': 'page15-transition.png'
    };
    const file = snapshots[page.id];
    if (file) return `<img class="ui-page-thumb" src="./previews/${file}" alt="${page.title}的 PC 游戏实际画面" loading="lazy" decoding="async"><span class="ui-thumb-label">游戏 ${['PAGE-14','PAGE-15'].includes(page.id) ? 'v1.27' : 'v1.26'} 实际画面${['PAGE-11','PAGE-14','PAGE-15'].includes(page.id) ? ' · 测试数据／进度' : ''}</span>`;
    const message = page.status === '缺失' ? '游戏中尚无此页面' : page.status === '部分存在' ? '页面部分存在，暂无实际快照' : page.status === '待确认' ? '页面状态待确认，暂无实际快照' : '游戏中已有，暂无实际状态快照';
    return `<p class="ui-no-snapshot">${message}</p>`;
  };
  /* 历史结构图生成逻辑不参与展示。 */
  const unusedUiPreview = (page) => {
    const rectangle = (x, y, width, height, fill, rx = 4) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}"/>`;
    const label = (x, y, text, fill = '#31547d') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700" fill="${fill}">${text}</text>`;
    const star = (x, y) => `<path d="M0-11 3-4 11-4 5 1 7 9 0 5-7 9-5 1-11-4-3-4Z" transform="translate(${x} ${y})" fill="#ad7925"/>`;
    const paper = () => rectangle(48, 27, 96, 58, '#fff8e6') + rectangle(57, 35, 78, 43, '#f1dca3') + star(127, 72);
    const shapes = {
      options3: () => [6,12,23].map((n,i) => { const x=28+i*48; return rectangle(x,31,40,46,i===1?'#3478bd':'#d8cba9',6)+rectangle(x+2,33,36,42,'#fff8e6',5)+label(x+20,59,n); }).join(''),
      opening: () => page.id === 'PAGE-19'
        ? rectangle(25, 22, 142, 62, '#d8e7fb') + '<circle cx="61" cy="53" r="12" fill="#e5b555"/><path d="M64 54q12-20 19-14-3 13-16 20" fill="#ab732a"/>' + label(121, 48, 'G0 打招呼') + label(121, 66, 'G1 待机')
        : rectangle(30, 31, 132, 42, '#d8e7fb') + label(96, 56, '入学与规则'),
      level: () => rectangle(38, 28, 116, 54, '#fff') + label(96, 49, '年级目标') + rectangle(58, 61, 76, 8, '#a9cbed'),
      promotion: () => rectangle(21, 53, 58, 27, '#a9cbed') + rectangle(114, 31, 58, 27, '#b9e3d2') + label(50, 70, '本级完成') + label(143, 48, '下一年级') + '<path d="M81 64 109 44m-12 1 12-1-3 11" fill="none" stroke="#397a68" stroke-width="3"/>',
      examReady: () => rectangle(37, 28, 118, 54, '#fff') + label(96, 48, '毕业考试') + label(96, 66, '已答数 · 错题额度'),
      exam: () => rectangle(29, 25, 134, 12, '#c9daf1') + label(96, 35, '已答数 / 错题额度') + [51, 96, 141].map((x) => rectangle(x - 16, 52, 32, 22, '#91b7e9')).join(''),
      graduation: () => '<path d="M44 49 96 29 148 49 96 69Z M65 57v15q31 21 62 0V57" fill="#607db4"/>' + star(40, 76) + star(151, 68),
      certificate: () => paper() + label(96, 55, '证书 / 奖状'),
      decisive: () => rectangle(27, 30, 138, 46, '#ffefcf') + label(96, 50, '第 25 题前') + label(96, 66, '正确方块会掉落'),
      summit: () => [0, 1, 2, 3].map((i) => rectangle(24 + 36 * i, 74 - 11 * i, 33, 8, '#83afd8') + `<circle cx="${40 + 36 * i}" cy="${66 - 11 * i}" r="6" fill="#dcad5c"/>`).join(''),
      summitResult: () => [33, 51, 69].map((y, i) => rectangle(36, y, 110 - i * 19, 11, i ? '#a9c9eb' : '#e8c76e') + label(25, y + 9, i + 1)).join(''),
      summitFinale: () => rectangle(26, 23, 140, 59, '#d9e8fa') + label(96, 40, '冲顶冠军 · 可并列') + star(76, 58) + star(116, 58) + rectangle(58, 72, 76, 7, '#e6c87f'),
      teamFinale: () => rectangle(18, 27, 75, 49, '#efc3c3') + rectangle(99, 27, 75, 49, '#c6daf3') + label(55, 45, '红队') + label(136, 45, '蓝队') + [39, 70, 121, 152].map((x) => `<circle cx="${x}" cy="61" r="7" fill="${x < 90 ? '#af6068' : '#507eb3'}"/>`).join('') + label(96, 92, '平局两队同庆'),
      schoolResult: () => rectangle(19, 28, 61, 52, '#f7e7b9') + star(50, 57) + [32, 48, 64].map((y) => rectangle(89, y, 80, 9, '#b4cfed')).join(''),
      teamResult: () => rectangle(18, 29, 75, 20, '#efb8b8') + rectangle(99, 29, 75, 20, '#b2ccef') + [18, 99].map((x) => rectangle(x, 57, 75, 8, '#becde1') + rectangle(x, 70, 75, 8, '#d4e1ef')).join(''),
      // 四席及大卡为结构示意，不代表游戏截图。
      modes: () => ['组队竞答','知识抢答','升学挑战','错题回顾'].map((name,i) => { const x=7+i*45; return rectangle(x,28,42,55,i===1?'#397ebc':'#d8cba9',9)+rectangle(x+2,30,38,51,'#fff9e7',7)+`<circle cx="${x+21}" cy="48" r="10" fill="${['#e7bf59','#8bb8df','#85bba8','#b8a0d4'][i]}"/>`+`<text x="${x+21}" y="73" text-anchor="middle" font-size="7" fill="#31547d">${name}</text>`; }).join(''),
      options: () => [12,24,36,60].map((n,i) => { const x=10+i*45; return rectangle(x,31,40,46,i===1?'#3478bd':'#d8cba9',6)+rectangle(x+2,33,36,42,'#fff8e6',5)+label(x+20,59,n); }).join(''),
      grades: () => [1,2,3,4].map((n,i) => { const x=[10,44,78,148][i], focused=i===2; return rectangle(x,focused?28:36,30,focused?51:43,focused?'#3478bd':'#d8cba9',6)+rectangle(x+2,focused?30:38,26,focused?47:39,'#fff8e6',5)+label(x+15,62,n)+(focused?rectangle(108,38,35,32,'#e2f0f6',4)+'<circle cx="116" cy="49" r="3" fill="#508ab4"/><circle cx="125" cy="49" r="3" fill="#508ab4"/><circle cx="134" cy="49" r="3" fill="#daa532"/>':''); }).join(''),
      players: () => [29, 72, 115, 158].map((x) => `<circle cx="${x}" cy="50" r="11" fill="#90b5e8"/>${rectangle(x - 12, 65, 24, 8, '#c5d8f3')}`).join(''),
      ready: () => [29, 72, 115, 158].map((x) => `<circle cx="${x}" cy="47" r="11" fill="#90b5e8"/>${rectangle(x - 13, 63, 26, 10, '#b8dcce')}`).join(''),
      subjects: () => [38, 78, 118, 158].map((x) => `${rectangle(x - 13, 31, 26, 20, '#81a8df')}<circle cx="${x}" cy="70" r="8" fill="#f3c574"/>`).join(''),
      game: () => rectangle(30, 25, 132, 10, '#a8c4e9') + [31, 74, 117, 160].map((x) => rectangle(x - 12, 47, 24, 20, '#8bb3ed') + `<circle cx="${x}" cy="77" r="7" fill="#f3c574"/>`).join(''),
      teams: () => rectangle(17, 28, 76, 8, '#e7a5a5') + rectangle(99, 28, 76, 8, '#a8bfe9') + [37, 69, 123, 155].map((x, i) => `<circle cx="${x}" cy="63" r="10" fill="${i < 2 ? '#de9090' : '#8aaee3'}"/>`).join(''),
      progress: () => rectangle(22, 26, 148, 9, '#c3d5ed') + rectangle(22, 26, 83, 9, '#87b2e7') + rectangle(48, 45, 96, 11, '#b9d0ed') + rectangle(58, 65, 76, 10, '#d8e4f4'),
      results: () => [34, 48, 62, 76].map((y, i) => rectangle(35, y, 122, 10, i === 0 ? '#f0d28b' : '#c6d8ef')).join(''),
      pause: () => rectangle(54, 22, 84, 65, '#fff') + rectangle(76, 42, 40, 10, '#91b7e9') + rectangle(76, 60, 40, 10, '#c5d8ee'),
      notice: () => rectangle(48, 25, 96, 57, '#fff') + rectangle(72, 38, 48, 8, '#ecbaba') + rectangle(65, 56, 62, 8, '#c6d8ef'),
      champion: () => `<circle cx="96" cy="49" r="18" fill="#f0d28b"/>` + rectangle(60, 73, 72, 8, '#e6c87f'),
      transition: () => rectangle(42, 34, 108, 35, '#fff') + rectangle(66, 47, 60, 9, '#a4c0e8')
    };
    const graphic = (shapes[page.preview] || shapes.notice)();
    if (page.previewImage) return `<img class="ui-page-thumb" src="${page.previewImage}" alt="本地 v1.17 合并菜单参考，非独立配置页" loading="lazy"><span class="ui-thumb-label">参考图 · v1.17 旧菜单</span>`;
    return `<svg class="ui-page-thumb" viewBox="0 0 192 108" role="img" aria-label="${page.title}结构示意，非游戏截图"><rect width="192" height="108" rx="8" fill="#eaf1fb"/>${rectangle(14, 10, 164, 7, '#cadcf1')}${graphic}</svg><span class="ui-thumb-label">页面结构示意</span>`;
  };
  // 页面预览使用对应 HTML 状态的快照，不在工作台重绘组件。
  const lakePagePreview = (kind) => {
    const snapshots = {modes:'page01-modes-v126.png', grade:'page-grade-v126.png', rounds:'page-preflight-rounds-v133.png', target:'page-target-v137.png', players:'page-preflight-players-v133.png', ready:'page-preflight-ready-v138.png', recognizing:'page-preflight-recognizing-v138.png', locked:'page-preflight-locked-v138.png', teams:'page-preflight-teams-v138.png'};
    return `<img class="ui-state-snapshot" src="./previews/${snapshots[kind]}" alt="游戏页面状态快照" loading="lazy" decoding="async">`;
  };
  /* 同一页面的各状态独立预览，保持唯一锚点以便引用和计数。 */
  const renderStates = (title, states) => `<section class="ui-state-section" aria-label="${title}"><div class="ui-state-heading"><strong>${title}</strong><span>${states.length} 个状态</span></div><div class="ui-state-grid">${states.map(([id, name, body, caption]) => `<figure class="ui-state-card" id="ui-state-${id}" tabindex="-1"><figcaption>${name}</figcaption>${body ? `<div class="ui-demo">${body}</div>` : ''}<p>${caption}</p></figure>`).join('')}</div></section>`;
  const setupExample = (grade, voice) => {
    // PC 当前只有焦点年级右挂学科；示意不代表实际题库覆盖。
    const cards = [1, 2, 3, 4].map((n) => `<span${grade === n ? ' class="selected"' : ''}>${n}${grade === n ? '<small>● ◇ ✦</small>' : ''}</span>`).join('');
    const planned = voice === null ? '' : `<div class="ui-demo-voice-row"><span>语音辅读（v1.116 已接入，实际发声待核验）</span><span class="ui-demo-switch${voice ? ' on' : ''}">${voice ? '开启' : '关闭'}</span></div>`;
    return `<div class="ui-demo-head"><span>起始年级</span><span>四模式共用</span></div><div class="ui-demo-grades" style="grid-template-columns:repeat(4,minmax(0,1fr))">${cards}</div>${planned}`;
  };
  const setupVariants = [
    ['voice-placeholder', '当前年级页', lakePagePreview('grade'), '游戏实际年级页面快照；学科按题库覆盖显示。'],
    ['voice-on', '1–2 年级配音默认开', setupExample(2, true), 'v1.116 起年级页接入语音辅读开关；1～2 年级默认开，开关状态随年级暂存，实际发声待核验。'],
    ['voice-off', '3 年级起配音默认关', setupExample(3, false), 'v1.116 起 3～6 年级默认关；上下键反转、OK 提交，组队经 team-start 同步同一布尔值。']
  ];
  /* 题干大图承载作答信息；画面与选项分区。 */
  const stemPictureExample = () => `<svg class="ui-demo-stem-picture" viewBox="0 0 400 188" role="img" aria-label="示意图：三只并排的小鸟"><rect width="400" height="188" rx="12" fill="#e3f3f7"/><path d="M0 140Q110 112 200 145T400 138V188H0Z" fill="#c5e7c5"/>${[76, 190, 304].map((x, i) => `<g transform="translate(${x} 96)"><ellipse rx="36" ry="29" fill="${['#efb655','#79c5b0','#83aee4'][i]}"/><path d="M-11 21v13m18-13v13" stroke="#956238" stroke-width="5" stroke-linecap="round"/><circle cx="12" cy="-13" r="20" fill="${['#efb655','#79c5b0','#83aee4'][i]}"/><circle cx="20" cy="-16" r="3.5" fill="#243e58"/><path d="m30-14 14 7-14 6Z" fill="#e0893f"/><path d="M-23 3Q-5-8 7 4Q-4 19-23 3Z" fill="#fff" fill-opacity=".36"/></g>`).join('')}</svg>`;
  const questionExample = ({ image = false, voice = false, playerState = '' } = {}) => {
    const stem = image ? '图里有几只小鸟？' : '下面哪种水果叫苹果？';
    const options = image ? ['2 只', '3 只', '4 只'] : ['香蕉', '苹果', '梨'];
    const cue = (number) => `<span class="ui-demo-answer-cue" aria-hidden="true">${'●'.repeat(number)}</span>`;
    return `<div class="ui-demo-head"><span>答题中</span><span class="ui-demo-clock"><i aria-hidden="true"></i>剩余 08 秒</span>${voice ? '<span class="ui-demo-voice">正在朗读题干</span>' : ''}</div><div class="ui-demo-stem${image ? ' has-picture' : ''}"><span>${stem}</span>${image ? stemPictureExample() : ''}</div><div class="ui-demo-options">${options.map((name, i) => `<span><em>${name}</em>${image ? cue(i + 2) : ''}</span>`).join('')}</div>${playerState ? `<div class="ui-demo-players"><span>1P 作答中</span><span class="${playerState === '断流' ? 'is-paused' : 'is-recovering'}">2P ${playerState}</span><span>3P 作答中</span></div>` : ''}`;
  };
  const questionVariants = [
    ['question-text', '文字题', '<img class="ui-state-snapshot" src="./previews/page07-normal-v139.png" alt="线上游戏文字题实际画面" loading="lazy" decoding="async">', '游戏 v1.39 线上实际对局文字题快照。'],
    ['question-voice', '题干朗读', '', '缺少当前版本截图；v1.116 起年级页有语音辅读开关，局内按题号映射播放专属／通用录音，实际发声待核验。'],
    ['question-image', '图片选项题', '<img class="ui-state-snapshot" src="./previews/page07-image-v136.png" alt="线上游戏图片选项题实际画面" loading="lazy" decoding="async">', '历史快照：游戏 v1.36 定向选题，题目信息栏尚未更新至 v1.39。'],
    ['question-voice-image', '配音＋配图', '', '缺少当前版本截图；v1.116 起语音辅读与按题号朗读已接入，图片题独立大图区并存，发声与题图对应待核验。'],
    ['question-sprint', '决胜阶段', '<img class="ui-state-snapshot" src="./previews/page07-sprint-v139.png" alt="决胜阶段实际画面" loading="lazy" decoding="async">', '游戏 v1.39 线上定向进入状态的实际截图。'],
    ['question-noanswer', '全错轮结束', '<img class="ui-state-snapshot" src="./previews/page07-noanswer-v139.png" alt="全错轮结束实际画面" loading="lazy" decoding="async">', '游戏 v1.39 线上定向进入状态的实际截图。']
  ];
  const interruptionVariants = [
    ['player-dropout', '单人断流', '', '缺失：真实识别断流状态尚未接入。'],
    ['player-recovered', '识别恢复', '', '缺失：真实识别恢复状态尚未接入。']
  ];
  const uiPageById = new Map(UI_PAGE_OVERVIEW.map((page) => [page.id, page]));
  /* 复用节点可从各模式局前路径直接跳到原卡片，避免统计与说明重复。 */
  const renderUiPage = (page) => {
    const stateClass = { '已存在': 'present', '部分存在': 'partial', '缺失': 'missing', '待确认': 'unknown' }[page.status] || 'unknown';
    const extra = page.extra ? `<div class="ui-page-extra"><strong>${page.extra.title}</strong>${uiPreview(page.extra)}<div>${page.extra.note}</div></div>` : '';
    const coverPreview = '<img class="ui-state-snapshot" src="./previews/page01-cover-v126.png" alt="游戏 v1.26 开场封面快照" loading="lazy" decoding="async">';
    const states = page.id === 'PAGE-01' ? renderStates('入口状态', [['title-cover','开场封面',coverPreview,'游戏 v1.26 旧封面快照，不代表 v1.95 校园登录页；新实机快照待更新。'],['lake-modes','四席主界面',lakePagePreview('modes'),'游戏 v1.26 实际主界面状态快照，不显示版本号。']])
      : page.id === 'PAGE-02' ? renderStates('题量配置', [['lake-rounds','题目数量',lakePagePreview('rounds'),'游戏 v1.33 线上实际页面快照。']])
      : page.id === 'PAGE-04' ? renderStates('人数配置', [['lake-players','人数选择',lakePagePreview('players'),'游戏 v1.33 线上实际页面快照。']])
      : page.id === 'PAGE-05' ? renderStates('体感准备', [
        ['ready-waiting','普通等待',lakePagePreview('ready'),'游戏 v1.38 线上实际画面。'],
        ['ready-recognizing','正在识别',lakePagePreview('recognizing'),'按键模拟识别，约 1 秒后自动锁定。'],
        ['ready-locked','已锁定',lakePagePreview('locked'),'全员锁定前再次按键可撤回；知识抢答全员锁定后继续原流程。'],
        ['ready-teams','合伙分队',lakePagePreview('teams'),'游戏 v1.38 线上实际画面，红蓝两队各两人。']
      ])
      : page.id === 'PAGE-17' ? renderStates('目标配置', [['lake-target','目标台阶数',lakePagePreview('target'),'游戏 v1.37 线上实际页面状态快照。']])
      : page.id === 'PAGE-03' ? renderStates('局前配置', setupVariants)
      : page.id === 'PAGE-07' ? renderStates('共用题面', questionVariants) + renderStates('多人识别', interruptionVariants) : '';
    const links = [
      page.id === 'PAGE-02' ? '<button type="button" class="ui-variant-link" data-ui-jump="PAGE-03" data-ui-state="voice-placeholder">查看当前年级页</button>' : '',
      UI_QUESTION_PAGES.has(page.id) && page.id !== 'PAGE-07' ? '<button type="button" class="ui-variant-link" data-ui-jump="PAGE-07" data-ui-state="question-image">查看图片题面状态</button>' : '',
      UI_MULTIPLAYER_PAGES.has(page.id) && page.id !== 'PAGE-07' ? '<button type="button" class="ui-variant-link" data-ui-jump="PAGE-07" data-ui-state="player-dropout">查看多人断流状态</button>' : ''
    ].filter(Boolean);
    const components = UI_PAGE_COMPONENT_NOTES[page.id] ? `<div><strong>页内组件与状态：</strong>${UI_PAGE_COMPONENT_NOTES[page.id]}</div>` : '';
    const cue = UI_ANIMATION_CUES[page.id] ? `<p class="ui-page-type ui-animation-cue"><strong>角色动作：</strong>${UI_ANIMATION_CUES[page.id]}</p>` : '';
    const live = LIVE_LOBBY_UI[page.id] ? `<p class="ui-page-type"><strong>${['PAGE-01','PAGE-02','PAGE-03','PAGE-17'].includes(page.id) ? '代码变更' : LIVE_GAME.label}：</strong>${LIVE_LOBBY_UI[page.id]} <a href="${LIVE_GAME.run}">历史部署记录</a></p>` : '';
    return `<article id="ui-${page.id}" tabindex="-1" class="ui-page-card ${stateClass}${states ? ' has-states' : ''}"><div class="ui-page-figure">${states ? states : uiPreview(page)}</div><div class="ui-page-headline"><h4>${page.title}</h4><span class="ui-page-state">${page.status}</span></div><p class="ui-page-type">${page.modes} · ${page.type}</p>${page.status === '部分存在' ? `<p class="ui-page-brief">${page.note}</p>` : ''}${live}${cue}${links.join('')}<details class="ui-page-details"><summary>页面说明与实现依据</summary><div class="ui-page-more"><div><strong>路径：</strong>${page.path}</div><div><strong>说明：</strong>${page.note}</div>${components}<div><strong>依据：</strong>${page.source}</div>${extra}</div></details></article>`;
  };
  const renderUiGroup = (group) => {
    const count = group.stages.reduce((total, stage) => total + stage.pages.length, 0);
    const step = (id) => `<button type="button" data-ui-jump="${id}">${uiPageById.get(id).title}</button>`;
    const steps = group.setup ? [...group.setup.map(step), step('PAGE-19'), uiPageById.has(group.openingNext) ? step(group.openingNext) : `<span>${group.openingNext}</span>`] : [];
    const livePath = group.id === 'quiz' ? '配置 → 准备 → 全员锁定 → 首次跳选科目 → 首题；重开跳过配置和选科。'
      : group.id === 'teams' ? '年级 → 四人准备 → 组队对局 → 队伍战报；重玩回四人准备。'
      : group.id === 'summit' ? '历史入口已移除；原配置与对局仅作需求参考。'
      : '配置 → 准备；升学对局尚未接入。';
    const setup = steps.length ? `<div class="ui-mode-path"><strong>正式开局顺序</strong>${steps.join('<span aria-hidden="true">›</span>')}</div><div class="ui-mode-path"><strong>PC 已上线</strong><span>${livePath}</span></div>` : '';
    const stages = group.stages.map((stage) => `<section class="ui-stage"><h3>${stage.title}</h3><div class="ui-group-pages">${stage.pages.map((id) => renderUiPage(uiPageById.get(id))).join('')}</div></section>`).join('');
    // 四种状态独立计数，不把部分存在或待确认算作已存在。
    const counts = Object.fromEntries(['已存在', '部分存在', '缺失', '待确认'].map(status => [status, group.stages.flatMap(stage => stage.pages).filter(id => uiPageById.get(id).status === status).length]));
    return `<details class="ui-page-group" data-ui-group="${group.id}" open><summary><span class="ui-group-title">${group.title}</span><span class="ui-group-count">已存在 ${counts['已存在']} · 部分存在 ${counts['部分存在']} · 缺失 ${counts['缺失']} · 待确认 ${counts['待确认']}</span></summary>${setup}${stages}</details>`;
  };
  uiPanel.innerHTML = `
    <div class="ui-page-heading"><div><span class="section-kicker">UI PAGE MAP</span><h2 id="uiPageOverviewTitle">UI 页面总览</h2><p>${UI_PAGE_OVERVIEW.length} 个页面节点；以已发布游戏为准。页内状态单独列明，不重复计入页面；仅展示游戏实际快照。</p></div>
    <div class="ui-page-counts" aria-label="界面实现状态统计">${uiCounts.map(({ status, count }) => `<span class="ui-page-count ${status === '已存在' ? 'present' : status === '部分存在' ? 'partial' : status === '缺失' ? 'missing' : 'unknown'}"><b>${count}</b>${status}</span>`).join('')}</div></div>
    <div class="ui-page-filter" role="group" aria-label="按游戏实际状态筛选"><button type="button" data-ui-filter="all" aria-pressed="true">全部</button><button type="button" data-ui-filter="present" aria-pressed="false">已存在</button><button type="button" data-ui-filter="partial" aria-pressed="false">部分存在</button><button type="button" data-ui-filter="missing" aria-pressed="false">缺失</button></div>
    <div class="ui-page-tree">${UI_PAGE_GROUPS.map(renderUiGroup).join('')}</div>
    <details class="ui-page-scope"><summary>共用题目 UI · 局前配置与对局内</summary><p>30 张正式 PNG 已随 v1.19 打包；题干配图有独立大图区，支持图片选项及文字答案附图。语音辅读开关与按题号朗读已接入（1～2 年级默认开、3～6 默认关），实际发声与内容一致性待核验；状态仍随所属页面，不另计节点。依据：${UI_SOURCES.questions} §3–7；交接表 v1.116。</p></details>
    <details class="ui-page-scope"><summary>错题挑战模式 UI · 待独立登记</summary><p>${UI_SOURCES.review} 已登记到需求树。当前 PC 错题回顾为入口＋本机玩家列表＋单题挑战原型；人脸识别、跨设备共享、空状态与长列表交互待确认，因此暂不新增独立页面节点，避免把待确认设计计为已存在页面。</p></details>
    <details class="ui-page-scope"><summary>共用结算操作</summary><p>知识抢答已上线：默认聚焦「再来一局」，沿用配置只重做准备；「返回主界面」恢复模式焦点。组队竞答可重玩回四人准备；升学挑战及历史冲顶未接入对局与结算，错题回顾为独立本机流程，结算口径待确认。</p></details>
    <details class="ui-page-scope"><summary>规则待确认（不影响界面盘点）</summary><ul><li><strong>升学考试：</strong>专项稿 §7.1 写错题不计已答数，§7.2 表格有答错已答数 +1；「错满 3 立即结束」与「24 题且错 ≤3 可毕业」的交界也待定。</li><li><strong>毕业后去向：</strong>流程图有「考试通过 → 升学动画 → 继续」的连线，专项稿写学段毕业表演后结算。6／9／12 年级毕业后是结算还是续升待确认。</li><li><strong>毕业是否也播颁证：</strong>共用稿 §5.4 明列止步、考试失败在结算页内颁证，§6 表格另列「学段毕业共用流程」。毕业表演可确认在对局内，毕业后是否还播结算页内颁证未定。</li><li><strong>异常结算：</strong>升学成绩字段保留「异常中断」，但中途退出、全员断流明确作废，不结算；其他异常是否进结果页未定。</li><li><strong>平台与提示形式：</strong>暂停按键、全员断流等待上限、长时间单人断流的处理、合伙决胜前提示的展示形式待定。</li></ul></details>
    <details class="ui-page-scope"><summary>统计口径与资料范围</summary><ul><li>页面、互动场景、独立过场、覆盖层和单次流程提示都列为节点；共享界面只计一次。页内颁证、题干、计时、答案块、角色动作、救援和单人断流不另计。中断作废、横屏提示不纳入页面盘点。</li><li>局前和结算以各自需求稿为准，四份模式稿补充玩法。当前不增设分队、角色选择、设置或帮助页。</li><li>实现状态以当前线上网页游戏为准，不代表真机验收；无真实快照时只显示文字，不使用示意图。</li></ul></details>`;
  uiPanel.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-ui-filter]');
    if (filter) {
      const value = filter.dataset.uiFilter;
      uiPanel.querySelectorAll('[data-ui-filter]').forEach(button => button.setAttribute('aria-pressed', String(button === filter)));
      uiPanel.querySelectorAll('.ui-page-card').forEach(card => { card.hidden = value !== 'all' && !card.classList.contains(value); });
      uiPanel.querySelectorAll('.ui-stage').forEach(stage => { stage.hidden = !stage.querySelector('.ui-page-card:not([hidden])'); });
      uiPanel.querySelectorAll('.ui-page-group').forEach(group => { group.hidden = !group.querySelector('.ui-stage:not([hidden])'); });
      return;
    }
    const jump = event.target.closest('[data-ui-jump]');
    if (!jump) return;
    const target = uiPanel.querySelector(`#ui-${jump.dataset.uiJump}`);
    if (!target) return;
    if (target.hidden) uiPanel.querySelector('[data-ui-filter="all"]').click();
    target.closest('.ui-page-group').open = true;
    const destination = jump.dataset.uiState ? target.querySelector(`#ui-state-${jump.dataset.uiState}`) || target : target;
    destination.focus({ preventScroll: true });
    destination.scrollIntoView({ block: 'nearest' });
  });
  resource.before(uiPanel);

  const section = document.createElement('section');
  section.id = 'requirementTree';
  section.className = 'requirement-tree';
  section.setAttribute('aria-labelledby', 'requirementTreeTitle');
  const heading = document.createElement('h2');
  heading.id = 'requirementTreeTitle';
  heading.textContent = '全局需求树';
  const caption = document.createElement('p');
  caption.textContent = `实现状态对照 ${LIVE_GAME.label}（${LIVE_GAME.commit}）；「已实现」仅指网页范围。「待移植」与「待确认」分开统计。`;
  const liveRun = document.createElement('a');
  liveRun.href = LIVE_GAME.run;
  liveRun.textContent = '查看游戏部署记录';
  caption.append(' ', liveRun);
  section.append(heading, caption);
  const stateClasses = Object.fromEntries(REQUIREMENT_STATES.map(({ label, css }) => [label, css]));
  const attentionStates = new Set(REQUIREMENT_STATES.filter(({ attention }) => attention).map(({ label }) => label));
  const filterLabel = document.createElement('label');
  filterLabel.className = 'req-filter';
  filterLabel.append('状态筛选');
  const filter = document.createElement('select');
  [['all', '全部'], ['attention', `需关注（${[...attentionStates].join('、')}）`], ...REQUIREMENT_STATES.map(({ label }) => [label, label])].forEach(([value, text]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    filter.appendChild(option);
  });
  filterLabel.appendChild(filter);
  const filterInfo = document.createElement('p');
  filterInfo.className = 'req-filter-info';
  filterInfo.textContent = '模块概况始终按全量事项统计；筛选仅改变显示内容。';
  const emptyRequirements = document.createElement('p');
  emptyRequirements.textContent = '没有符合当前筛选条件的事项。';
  emptyRequirements.hidden = true;
  emptyRequirements.setAttribute('role', 'status');
  section.append(filterLabel, filterInfo, emptyRequirements);
  const groups = [];
  REQUIREMENT_TREE.forEach((group) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const title = document.createElement('span');
    title.className = 'req-group-title';
    title.textContent = group.title;
    const counts = document.createElement('span');
    counts.className = 'req-counts';
    REQUIREMENT_STATES.forEach(({ label: status, css }) => {
      const count = group.items.filter((item) => item[1] === status).length;
      if (!count) return;
      const badge = document.createElement('span');
      badge.className = `req-count ${css}`;
      badge.textContent = `${status} ${count}`;
      counts.appendChild(badge);
    });
    summary.append(title, counts);
    const list = document.createElement('ul');
    const entries = [];
    group.items.forEach(([name, status, note]) => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.className = 'req-name';
      label.textContent = name;
      const state = document.createElement('span');
      state.className = `req-state ${stateClasses[status]}`;
      state.textContent = status;
      item.append(label, state);
      if (note) {
        const description = document.createElement('span');
        description.className = 'req-note';
        description.textContent = note;
        item.appendChild(description);
      }
      list.appendChild(item);
      entries.push({ item, status });
    });
    details.append(summary, list);
    section.appendChild(details);
    groups.push({ details, entries });
  });
  filter.addEventListener('change', () => {
    let visibleGroups = 0;
    groups.forEach(({ details, entries }) => {
      let matches = 0;
      entries.forEach(({ item, status }) => {
        const visible = filter.value === 'all'
          || (filter.value === 'attention' ? attentionStates.has(status) : status === filter.value);
        item.hidden = !visible;
        if (visible) matches += 1;
      });
      details.hidden = matches === 0;
      if (matches) visibleGroups += 1;
    });
    emptyRequirements.hidden = visibleGroups !== 0;
  });
  resource.before(section);

  const project = document.querySelector('.project-strip');
  if (!project) return;

  const dashboard = document.createElement('section');
  dashboard.className = 'module-dashboard';
  dashboard.setAttribute('aria-label', '工作台模块');
  const requirementItems = REQUIREMENT_TREE.flatMap((group) => group.items);
  const requirementCount = requirementItems.length;
  const requirementDistribution = REQUIREMENT_STATES.map(({ label, color }) => ({
    label, color, count: requirementItems.filter((item) => item[1] === label).length
  }));
  const distribution = (items, total) => `
    <span class="module-distribution" aria-hidden="true">${items.map(({ count, color }) => `<span class="module-segment ${color}" style="flex:${count}"></span>`).join('')}</span>
    <span class="module-legend">${items.map(({ label, count, color }) => `<span class="module-stat ${color}">${label} <b>${count}</b></span>`).join('')}</span>
    <span class="module-note">共 ${total} 项 · 按当前记录状态统计</span>`;
  const resourceSummary = typeof RESOURCES !== 'undefined' && Array.isArray(RESOURCES)
    ? `<b>${countCharacterActions(RESOURCES)}</b> 个动作 · <b>${RESOURCES.filter(({ category }) => category === 'effect').length}</b> 项特效 · 共 ${RESOURCES.length} 个资源坑位/条目`
    : '坑位/条目数量待确认';
  dashboard.innerHTML = `
    <button type="button" class="module-card" data-panel="requirementTree"><span class="module-kicker">REQUIREMENTS</span><strong>全局需求树</strong><span class="module-intro">${REQUIREMENT_TREE.length} 个模块 · ${requirementCount} 项需求</span>${distribution(requirementDistribution, requirementCount)}<span class="module-note">对照 ${LIVE_GAME.label} · 主机移植另计</span><small>查看需求与实现状态 →</small></button>
    <button type="button" class="module-card" data-panel="uiPageOverview"><span class="module-kicker">UI PAGE MAP</span><strong>UI 页面总览</strong><span class="module-intro">${UI_PAGE_OVERVIEW.length} 个页面、场景、过场与流程提示</span>${distribution(uiCounts.map(({ status, count }) => ({ label: status, count, color: status === '已存在' ? 'done' : status === '部分存在' ? 'partial' : status === '缺失' ? 'missing' : 'unknown' })), UI_PAGE_OVERVIEW.length)}<span class="module-note">按四种玩法分支查看 · 对照 ${LIVE_GAME.label}</span><small>查看页面缺口与依据 →</small></button>
    <button type="button" class="module-card" data-panel="resourceLibrary"><span class="module-kicker">ASSET LIBRARY</span><strong>资源库</strong><span class="module-intro">资源需求坑位概览</span><span class="module-resource-count">${resourceSummary}</span><span class="module-resource-status" data-resource-status>状态待确认</span><span class="module-note">基于发布时已提交文件盘点；后续变化需重新核对</span><small>查看资源分类与详情 →</small></button>
    <button type="button" class="module-card" data-panel="questionBankPanel"><span class="module-kicker">QUESTION BANK</span><strong>题库管理</strong><span class="module-resource-count"><span id="bankHomeVersion">—</span> · <span id="bankHomeCount">—</span></span><span class="module-resource-status" id="bankHomeStatus" aria-live="polite">待核实</span><span class="module-note">题库文件、正式图库与发布状态</span><small>查看题库与更新方式 →</small></button>`;
  section.before(dashboard);
  const resourceStatus = dashboard.querySelector('[data-resource-status]');
  if (location.protocol !== 'file:' && typeof RESOURCES !== 'undefined' && Array.isArray(RESOURCES)) {
    WORKBENCH_INVENTORY.then((data) => {
      if (!Array.isArray(data.records) || !Array.isArray(data.changes) || !Array.isArray(data.history) || !data.summary || typeof data.summary.text !== 'string') throw new Error('盘点数据格式不正确');
      const statuses = ['已接入', '有素材未接入', '程序表现待抽离', '缺失', '待确认', '储备'];
      const records = new Map(data.records.filter((record) => typeof record.id === 'string').map((record) => [record.id, record]));
      const counts = new Map(statuses.map((status) => [status, 0]));
      RESOURCES.forEach((item) => {
        const status = records.get(item.id)?.status;
        const effectiveStatus = statuses.includes(status) ? status : '待确认';
        counts.set(effectiveStatus, counts.get(effectiveStatus) + 1);
      });
      resourceStatus.textContent = statuses.filter((status) => counts.get(status)).map((status) => `${status} ${counts.get(status)}`).join(' · ') || '暂无坑位/条目';
    }).catch(() => { resourceStatus.textContent = '状态待确认'; });
  }

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'module-back';
  back.textContent = '← 返回工作台首页';
  back.hidden = true;
  // 项目状态栏先于所有面板；不能以运行时插入的首页卡片为锚点。
  project.after(back);
  const panels = [section, resource, uiPanel, document.getElementById('questionBankPanel')];
  let lastCard = null;
  const showPanel = (panel) => {
    dashboard.hidden = Boolean(panel);
    project.hidden = Boolean(panel);
    back.hidden = !panel;
    panels.forEach((item) => { item.hidden = item !== panel; });
    if (panel) back.focus({ preventScroll: true });
    else if (lastCard) lastCard.focus({ preventScroll: true });
  };
  const panelFromState = (state) => state && state.workbenchPanel
    ? panels.find((panel) => panel.id === state.workbenchPanel) || null
    : null;
  dashboard.addEventListener('click', (event) => {
    const card = event.target.closest('button[data-panel]');
    if (!card) return;
    lastCard = card;
    const panel = panels.find((item) => item.id === card.dataset.panel);
    if (!panel) return;
    history.pushState({ workbenchPanel: panel.id }, '');
    showPanel(panel);
    window.scrollTo(0, 0);
  });
  back.addEventListener('click', () => history.back());
  window.addEventListener('popstate', (event) => {
    const panel = panelFromState(event.state);
    if (panel) lastCard = dashboard.querySelector(`[data-panel="${panel.id}"]`);
    showPanel(panel);
    window.scrollTo(0, 0);
  });
  const initialPanel = panelFromState(history.state);
  if (initialPanel) lastCard = dashboard.querySelector(`[data-panel="${initialPanel.id}"]`);
  showPanel(initialPanel);
});
