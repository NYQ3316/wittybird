/* 工作台数据：所有事项随仓库版本管理，修改后提交即可同步给协作者。 */
const WORKBENCH_VERSION = '0.2.1';
const PROJECT_META = {
  name: '跳跃答题体感游戏',
  gameVersion: '1.17',
  branch: 'main',
  repository: 'NYQ3316/wittybird',
  gameEntry: '../index.html',
  liveEntry: 'https://nyq3316.github.io/wittybird/',
  workbenchEntry: './',
  updatedAt: '2026-11-27'
};

/* 状态颜色和排序统一由工作台渲染，数据文件只描述事实。 */
const STATUS = {
  DONE: '已完成',
  VERIFIED: '已验证',
  ACTIVE: '进行中',
  TODO: '待处理',
  LATER: '暂不处理'
};

const UI_PAGE_OVERVIEW = [
  { id: 'PAGE-01', title: '主界面／模式选择', type: '独立页面', modes: '全模式', status: '缺失', note: 'v1.16 只有合并式菜单，没有四模式入口、默认焦点与方向切换。', source: '游戏主界面需求.md' },
  { id: 'PAGE-02', title: '题目数量选择', type: '独立配置页面', modes: '知识抢答', status: '部分存在', note: '旧菜单含轮次配置，尚未按需求拆页并提供 12、24、36、60 题选项与默认值。', source: '开局配置与准备需求.md' },
  { id: 'PAGE-17', title: '胜利数量选择', type: '独立配置页面', modes: '冲顶大战', status: '缺失', note: '缺少 6、12、23 级目标选择；名称和级数为待试玩验证的初版。', source: '开局配置与准备需求.md' },
  { id: 'PAGE-03', title: '起始年级选择', type: '独立配置页面', modes: '全模式', status: '部分存在', note: '旧菜单有年级选项；缺少 1～6 年级页卡及年级科目图标信息。', source: '开局配置与准备需求.md' },
  { id: 'PAGE-04', title: '人数选择', type: '独立配置页面', modes: '知识抢答、冲顶大战', status: '部分存在', note: 'v1.16 有竞技人数配置，但未按模式限制人数并拆分为独立配置页面；合伙竞答固定四人并在准备页显示队伍，不新增分队页面。', source: '开局配置与准备需求.md' },
  { id: 'PAGE-05', title: '体感准备', type: '独立页面', modes: '全模式', status: '缺失', note: '无玩家识别状态、所需人数、准备确认、角色分配展示或返回上一步流程。', source: '开局配置与准备需求.md' },
  { id: 'PAGE-06', title: '体感选科', type: '互动场景／局前环节', modes: '知识抢答', status: '缺失', note: '需求为体感准备之后滚动科目、跳跃顶选、固定科目砖；不是普通勾选菜单。', source: '开局配置与准备需求.md' },
  { id: 'PAGE-07', title: '知识抢答对局', type: '游戏页面', modes: '知识抢答', status: '已存在', note: 'v1.16 已有题干、计时、答案方块、玩家状态与竞技流程；这些属于页面内组件，不单独计页。', source: '模式设计_竞技模式.md；已提交游戏 v1.16' },
  { id: 'PAGE-08', title: '冲顶大战对局', type: '游戏页面', modes: '冲顶大战', status: '缺失', note: '缺少级数进退、台阶、多人同屏冲顶及目标达成流程。', source: '模式设计_冲顶大战.md' },
  { id: 'PAGE-09', title: '合伙竞答对局', type: '游戏页面', modes: '合伙竞答', status: '缺失', note: '缺少团队生命、拳头能量、队友救援与队伍胜负等模式专属局内表现。', source: '模式设计_2v2协作对战.md' },
  { id: 'PAGE-10', title: '升学挑战对局', type: '游戏页面', modes: '升学挑战', status: '缺失', note: '缺少年级进度、升年级、毕业考试及证书流程表现。', source: '模式设计_升学模式.md' },
  { id: 'PAGE-11', title: '结算页面', type: '独立页面（按模式展示）', modes: '全模式', status: '部分存在', note: 'v1.16 有知识抢答通用排名页；冲顶、合伙竞答、升学挑战的结算信息与差异化版式未实现。', source: '对局中断与结算需求.md；各模式设计稿' },
  { id: 'PAGE-12', title: '暂停页面', type: '独立页面／暂停菜单', modes: '全模式', status: '缺失', note: '需求包含继续、返回主界面；暂停时冻结题目、计时与对局动画。v1.16 无 PAUSE 状态。', source: '对局中断与结算需求.md' },
  { id: 'PAGE-13', title: '中断作废提示', type: '覆盖层／提示', modes: '全模式；中途退出或全员断流', status: '缺失', note: '本局作废并返回主界面，不进入结算；不得展示冠军或领先者结果。', source: '对局中断与结算需求.md' },
  { id: 'PAGE-14', title: '冠军表演', type: '结算流程覆盖层', modes: '知识抢答', status: '已存在', note: 'v1.16 有冠军表演层，属于结算流程过场，不单独作为普通页面；需与结算页联动验收。', source: '对局中断与结算需求.md；已提交游戏 v1.16' },
  { id: 'PAGE-15', title: '关卡／阶段过场', type: '流程覆盖层', modes: '全模式；各模式过关节点不同', status: '部分存在', note: 'v1.16 有通用关卡过场；冲顶、合伙竞答及升学挑战的升级、阶段切换和毕业节点表现未实现。', source: '各模式设计稿；已提交游戏 v1.16' },
  { id: 'PAGE-16', title: '屏幕方向提示', type: '系统提示覆盖层', modes: '全模式（移动端横竖屏适配）', status: '已存在', note: 'v1.16 有竖屏提示层；作为辅助提示覆盖层列示，不属于核心游戏页面。', source: '已提交游戏 v1.16' }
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
  { id: 'UI-004', category: 'UI 资产', title: '菜单版本角标与浏览器标题', status: STATUS.DONE, priority: '中', owner: '程序开发', note: '均从 CFG.VERSION 读取，当前游戏版本为 v1.17。', file: '../index.html', updated: '2026-11-27' },
  { id: 'UI-005', category: 'UI 资产', title: '独立 UI 设计稿与切图归档', status: STATUS.TODO, priority: '低', owner: '美术资产', note: '05_资产管理/美术/UI 当前为占位目录，待补齐可复用资产。', file: '../../05_资产管理/美术/UI/', updated: '2026-11-27' },

  { id: 'DEV-001', category: '功能开发', title: 'jumpPose 读取当前跳跃结果', status: STATUS.VERIFIED, priority: '高', owner: '玩法开发', note: '使用 jumpCorrect 隔离当前动作，不依赖上一轮 iconMood。', file: '../index.html', updated: '2026-11-27' },
  { id: 'DEV-002', category: '功能开发', title: '鼓包生命周期与过期回调保护', status: STATUS.VERIFIED, priority: '高', owner: '玩法开发', note: '通过数组身份、iconAt、jumpAt 和 actionAt 防止跨局污染。', file: '../index.html', updated: '2026-11-27' },
  { id: 'DEV-003', category: '功能开发', title: '浏览器回归：核心反馈与不同盒高', status: STATUS.VERIFIED, priority: '高', owner: '浏览器验收', note: 'Chrome headless 1280×720，pageerror 为 0。', file: '../../06_测试/', updated: '2026-11-27' },
  { id: 'DEV-004', category: '功能开发', title: '游戏主文件 v1.17 变更归档', status: STATUS.ACTIVE, priority: '高', owner: '项目负责人', note: '本地已有未提交改动；工作台提交不得夹带该文件。', file: '../index.html', updated: '2026-11-27' },
  { id: 'DEV-005', category: '功能开发', title: '工作台 Git 共享维护', status: STATUS.ACTIVE, priority: '高', owner: '项目负责人', note: '事项数据写入 data.js，随仓库提交同步。', file: './data.js', updated: '2026-11-27' },
  { id: 'DEV-006', category: '功能开发', title: '工作台 GitHub Pages 在线入口', status: STATUS.VERIFIED, priority: '高', owner: '项目负责人', note: '已随 main 推送并通过线上浏览器验收，工作台可在线访问。', file: './index.html', updated: '2026-11-27' },
  { id: 'DEV-007', category: '功能开发', title: '玩法规则与 v1.19 题库同步', status: STATUS.LATER, priority: '低', owner: '玩法开发', note: '题库文档明确标注与当前 v1.16 代码未同步，不并入本轮。', file: '../../01_需求/策划案/题库与规则说明_v1.19.md', updated: '2026-11-27' }
];

/* 全局需求树以已提交的游戏 v1.16 为基准；规则决策与实现状态分别记录。 */
const REQUIREMENT_TREE = [
  { title: '1. 游戏入口与主界面', items: [
    ['启动游戏后进入主界面', '已实现'],
    ['四个模式入口及横向顺序', '未实现', '主界面稿顺序：答题冲顶、知识抢答、升学挑战、合伙竞答；模式名与既有策划稿需统一核对'],
    ['首次进入默认选中知识抢答', '未实现'],
    ['入口选中与未选中状态表现', '未实现', '底框抬高与主题小鸟选中状态需清晰区分；动画表现细节待设计'],
    ['方向键切换及边界停留', '未实现', 'PC 左右键切换相邻入口，首尾不循环；遥控器遵循平台规范'],
    ['确认入口并进入局前配置', '未实现', 'PC 空格确认；进入对应模式首个局前配置环节'],
    ['从首个局前配置返回并恢复焦点', '未实现', '返回进入前所选模式；结算或其他流程返回焦点规则不在本文范围']
  ] },
  { title: '2. 开局配置与准备', items: [
    ['各模式配置顺序与默认值', '部分实现', '网页已有部分配置；题数 12、24、36、60 默认 24，起始年级默认 3 年级；冲顶 6、12、23 级为待试玩初版'],
    ['按模式选择人数与固定人数', '部分实现', '网页已有竞技人数配置；冲顶 2～4 人、知识抢答 1～4 人，升学固定 1 人、合伙竞答固定 4 人'],
    ['年级页卡与包含科目展示', '未实现', '1～6 年级页卡展示对应科目图标，具体年级解锁规则待确认'],
    ['知识抢答体感选科', '未实现', '体感准备后跳选滚动科目，每人最多 1 科；无人选择随机 1 科，未选满及重复选择处理待确认'],
    ['其他模式默认全部科目', '未实现', '答题冲顶、升学挑战及合伙竞答不设科目选择'],
    ['合伙竞答固定分队', '未实现', '1P、2P 红组；3P、4P 蓝组，准备阶段展示队伍归属'],
    ['体感识别、准备与人数门槛', '未实现', '展示识别与准备状态，达到所需人数且全员准备后进入下一环节；PC 可模拟'],
    ['按位置自动分配不重复角色', '待确认', '无需独立角色选择页；默认角色与玩家编号的对应关系待确定，实际实现状态待核实'],
    ['局前返回与已选配置保留', '未实现', '逐级返回并保留配置；选科返回体感准备时选科结果作废']
  ] },
  { title: '3. 题库与题目呈现', items: [
    ['按年级、科目组织与筛选题目', '已实现'], ['各模式题库与阶段题源', '部分实现', '竞技可筛选；新模式待开发'],
    ['文字题及题干、答案展示', '已实现'], ['图片题及图片展示', '部分实现', '已有内联 SVG 看图题，外部图片支持待核查'],
    ['语音题及题目音频播放', '未实现'], ['低年级题目配音', '未实现'],
    ['中高年级直接阅读', '部分实现', '当前整体以阅读为主'], ['配音适用年级与切换规则', '待确认', '起始年级或当前题目年级待定'],
    ['无题、题目不足及资源加载失败处理', '部分实现', '完整异常处理待核实']
  ] },
  { title: '4. 通用对局流程', items: [
    ['初始化玩家、进入首题', '已实现'], ['抽题、答案分配及作答计时', '已实现'],
    ['跳跃输入与有效性判断', '部分实现', '已有按键和触屏模拟'],
    ['答对穿盒与庆祝反馈', '待确认', '本地 v1.17 新效果尚未纳入线上版本'],
    ['答错撞击与鼓包反馈', '待确认', '本地 v1.17 新效果尚未纳入线上版本'],
    ['未撞盲盒处理', '待确认', '本地 v1.17 新效果尚未纳入线上版本'],
    ['成绩展示、下一题与关卡过场', '已实现'], ['各模式结束后进入对应结果流程', '部分实现', '当前只有竞技结果流程']
  ] },
  { title: '5. 竞技模式', items: [
    ['竞技人数、题数及题库配置', '已实现'], ['正确机会分配', '已实现'],
    ['得分、扣分与倍率', '已实现'], ['对局结束、成绩与排名', '已实现']
  ] },
  { title: '6. 2V2 协作对战模式', items: [
    ['四人固定分队与局前准备', '未实现', '1P、2P 红组；3P、4P 蓝组，四人识别准备后开局'],
    ['共同题目与各自撞或不撞', '未实现', '每人仅撞自己的答案；完整倒计时结束后统一揭示'],
    ['个人生命与多来源伤害', '未实现', '每人初始 3 命；撞错、团队进攻与正确方块掉落伤害可叠加'],
    ['团队进攻与同题抵消', '未实现', '答对为对方头顶拳头充能；初版门槛 5 点待验证，同题双方进攻抵消'],
    ['队友待救援与递增复活', '未实现', '归零后下一题起累计答对，首救需 2 次，此后每次成功门槛 +1；达标后下一题以 1 命回归'],
    ['第 25 题起正确方块掉落', '未实现', '倒计时结束时未撞掉的正确方块砸伤对应玩家'],
    ['动态人数答案部署与机会平衡', '未实现', '支持 2v2、2v1、1v1；权重、概率与公平阈值待设计验证'],
    ['同题伤害、胜负与结算', '未实现', '基于题初状态统一结算；双方同时全灭及僵局处理待确认'],
    ['团队进攻、救援与胜负表现', '未实现', '角色动作需求 10 类、UI 组件 13 类；复用及拳头表现待设计，不等同新增素材数']
  ] },
  { title: '7. 冲顶大战模式', items: [
    ['目标级数、起始年级与人数配置', '未实现', '2～4 人；目标 6、12、23 级为初版建议，需验证局长'],
    ['答对升一级、答错降一级、不撞不变', '未实现', '玩家始终参赛；低处台阶及底部表现待设计'],
    ['飞行撞击与同题统一结算', '未实现', '有效跳跃即时记录并撞击揭晓，飞行最长 3 秒；全员落稳后判断胜负'],
    ['目标达成、排名与结算', '未实现', '同题多人达标建议并列第一，唯一冠军规则待确认'],
    ['全员同屏镜头与固定尺寸题目答案', '未实现', '角色台阶随镜头缩放，答案保持同一视觉高度和大小；极端高度差辨识待设计'],
    ['公平随机机会与多人题库', '未实现', '沿用竞技公平随机思路；终局机会差及题源充足性待验证'],
    ['飞升动作、台阶与冲顶表现', '未实现', '动作需求 9 类、UI 组件 12 类；复用情况及冲顶表现待设计'],
    ['追赶体验与长局结束条件', '待确认', '高度差扩大可能形成垃圾时间；追赶机制及长时间僵局处理尚未确定']
  ] },
  { title: '8. 个人升学模式', items: [
    ['单人起始年级、题源与体感准备', '未实现', '起始年级为小学 1～6 年级，默认 3 年级；默认全部科目，题源不足处理待确认'],
    ['2～4 选项与左右移动选答', '未实现', '初始未选，先移动再跳跃；移动落点、边界及同时输入待确认'],
    ['答案判定与完整揭示', '未实现', '每题最多一次有效提交；保留题干及选项，揭示正确答案后流转'],
    ['普通年级进度与止步颁证', '未实现', '初始 3 格，答对 +1、答错 −1；1 降至 0 后继续，0 格答错才颁证'],
    ['年级目标、升学与毕业节点', '未实现', '年级目标、升级重置及毕业节点待确认；达标后先揭示'],
    ['毕业考试生命与正确目标', '未实现', '3 命，累计错 3 次颁发上一年级证书并结束；正确目标 XX 待定，不回退续关'],
    ['证书、结算与重开', '未实现', '区分最高到达、已完成和证书年级；具体证书映射及跨局记录待确认'],
    ['超时、未作答与中断规则', '待确认', '是否计错、扣资源，以及暂停恢复策略尚未确定']
  ] },
  { title: '9. 结算后与对局中断', items: [
    ['再来一局、返回选择界面', '已实现'], ['各模式重开与配置保留规则', '部分实现', '竞技可重开，新模式待开发'],
    ['暂停、继续与主动退出', '待确认'], ['体感断流与恢复', '待确认']
  ] },
  { title: '10. 游戏资源与表现', items: [
    ['角色造型与配件', '部分实现', '现为程序绘制'],
    ['身体动作与面部表情', '部分实现', '后续拟用序列帧，身体与面部动画独立'],
    ['游戏场景与 UI', '部分实现', '已有程序表现'], ['题目图形与语音素材', '部分实现', '已有图形，题目语音待制作'],
    ['音效与倒计时音频', '已实现']
  ] },
  { title: '11. 遥控器界面操作', items: [
    ['方向键切换焦点与清晰焦点反馈', '未实现', '网页原型菜单未实现方向键焦点导航；真机适配待验证'],
    ['确认键选择及配置操作', '未实现', '网页原型菜单使用指针操作；平台按键映射待确认'],
    ['返回键、暂停及退出操作', '未实现', '网页原型未实现遥控器返回键操作；平台按键规则待确认'],
    ['各页面遥控器操作与边界校验', '待确认', '需覆盖菜单、配置、结算及异常场景']
  ] },
  { title: '12. 游戏中体感操作', items: [
    ['多人独立识别与玩家位置映射', '待确认', '目标支持 1～4 人；设备接入和映射待验证'],
    ['跳跃识别、输入映射与作答判定', '部分实现', '网页已有键盘和触屏模拟，真实体感接入待验证'],
    ['多人同时动作与重复输入处理', '待确认', '需验证设备输入及每题有效次数'],
    ['识别丢失、重新进入与恢复', '待确认', '断流处理及恢复规则待确认'],
    ['真机识别准确性、响应与反馈', '待确认', '真实设备未验收']
  ] },
  { title: '13. 数据埋点', items: [
    ['游戏进入、退出与基础信息上报', '未实现', '已提交网页原型未发现正式埋点上报；平台接口待确认'],
    ['模式、人数和开局信息上报', '未实现', '已提交网页原型未发现正式埋点上报；字段口径待确认'],
    ['对局、答题与结算数据上报', '未实现', '已提交网页原型未发现正式埋点上报；事件与触发时机待确认'],
    ['暂停、继续及异常退出数据上报', '未实现', '已提交网页原型未发现正式埋点上报；异常边界待确认'],
    ['埋点校验与平台联调', '待确认', '需核对项目埋点规范及接入方式']
  ] },
  { title: '14. 卡路里上报', items: [
    ['卡路里数据获取与玩家关联', '待确认', '数据来源和玩家标识口径待确认'],
    ['卡路里计算口径与上报时机', '待确认', '计算责任、单位及上报周期待确认'],
    ['卡路里数据上报与异常处理', '待确认', '平台接口及中断补报规则待确认'],
    ['卡路里上报联调与验收', '待确认', '真机数据和平台接收结果待验证']
  ] },
  { title: '15. 移植团结引擎', items: [
    ['引擎工程与目标平台构建', '待确认', '仓库网页原型不代表目标引擎工程完成'],
    ['游戏流程、玩法与题库迁移', '待确认', '讨论稿提及现有团结代码，实际工程和迁移进度待核实'],
    ['遥控器、体感与平台能力接入', '待确认', '设备 SDK 和平台接口待确认'],
    ['素材、动画及音频适配', '待确认', '资源替换与引擎导入规范待核实'],
    ['目标设备性能、构建与真机验收', '待确认', '性能指标及设备测试结果待确认']
  ] }
];

/* 使用原生 details 提供键盘可操作的展开收起，不影响原事项清单。 */
document.addEventListener('DOMContentLoaded', () => {
  const resource = document.getElementById('resourceLibrary');
  if (!resource || document.getElementById('requirementTree')) return;
  const style = document.createElement('style');
  style.textContent = `
    .ui-page-overview{margin:24px 0;padding:24px;border:1px solid #dce4ee;border-radius:18px;background:#fff;color:#14253d;box-shadow:0 12px 30px rgba(19,52,88,.07)}
    .ui-page-overview[hidden]{display:none}.ui-page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:20px}.ui-page-heading h2{margin:5px 0 8px;font-size:22px}.ui-page-heading p{max-width:760px;margin:0;color:#586b82;line-height:1.6}.ui-page-counts{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}.ui-page-count{display:flex;align-items:center;gap:7px;padding:8px 11px;border-radius:9px;background:#f1edfa;color:#5841a0;font-size:13px;font-weight:700;white-space:nowrap}.ui-page-count b{font-size:20px}.ui-page-count.present{background:#e4f5ed;color:#087154}.ui-page-count.partial{background:#fff1d7;color:#895100}.ui-page-count.missing{background:#fde8e8;color:#af3434}.ui-page-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ui-page-card{padding:16px;border:1px solid #dce4ee;border-left:4px solid #8069c7;border-radius:12px;background:#fff}.ui-page-card.present{border-left-color:#169b82}.ui-page-card.partial{border-left-color:#e89a35}.ui-page-card.missing{border-left-color:#d95d5d}.ui-page-card-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:#60728a;font-size:12px}.ui-page-card-top code{color:#426aa2;font-weight:700}.ui-page-card-top strong{margin-left:auto;color:#5841a0}.ui-page-card.present .ui-page-card-top strong{color:#087154}.ui-page-card.partial .ui-page-card-top strong{color:#895100}.ui-page-card.missing .ui-page-card-top strong{color:#af3434}.ui-page-card h3{margin:10px 0 5px;font-size:17px}.ui-page-card p{margin:7px 0;color:#586b82;font-size:13px;line-height:1.6}.ui-page-card .ui-page-modes{color:#426aa2;font-weight:700}.ui-page-card small{display:block;margin-top:10px;color:#718096;line-height:1.5}.ui-page-scope{margin-top:16px;border-top:1px solid #dce4ee;color:#586b82}.ui-page-scope summary{padding:12px 2px;cursor:pointer;font-weight:700;color:#426aa2}.ui-page-scope p{margin:0 0 4px;line-height:1.6}
    @media(max-width:700px){.ui-page-overview{padding:16px;margin:16px 0}.ui-page-heading{display:block}.ui-page-counts{justify-content:flex-start;margin-top:14px}.ui-page-list{grid-template-columns:1fr}}
    .requirement-tree{margin:24px 0;padding:24px;border:1px solid #dce4ee;border-radius:18px;background:#fff;color:#14253d;box-shadow:0 12px 30px rgba(19,52,88,.07)}
    .requirement-tree h2{margin:0 0 8px;font-size:22px}.requirement-tree p{margin:0 0 16px;color:#586b82;line-height:1.6}
    .requirement-tree .req-filter{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 8px;font-weight:700}.requirement-tree select{min-height:44px;max-width:100%;padding:8px 36px 8px 12px;border:1px solid #9aaec4;border-radius:8px;background:#fff;color:#14253d;font:inherit}.requirement-tree select:focus-visible,.requirement-tree summary:focus-visible{outline:3px solid #2d72e8;outline-offset:2px}
    .requirement-tree .req-filter-info{font-size:13px}.requirement-tree details{border-top:1px solid #dce4ee}.requirement-tree summary{padding:14px 4px;cursor:pointer;font-weight:700;line-height:1.7}.requirement-tree .req-group-title{margin-right:10px}.requirement-tree .req-counts{display:inline-flex;flex-wrap:wrap;gap:5px;vertical-align:middle;font-size:12px;font-weight:600}.requirement-tree .req-count{padding:2px 7px;border-radius:6px;white-space:nowrap}.requirement-tree .req-count.req-done{background:#e4f5ed}.requirement-tree .req-count.req-partial{background:#fff1d7}.requirement-tree .req-count.req-unimplemented{background:#fde8e8}.requirement-tree .req-count.req-unknown{background:#eee8fb}
    .requirement-tree ul{list-style:none;padding:0 4px 12px;margin:0}.requirement-tree [hidden]{display:none}
    .requirement-tree li{display:flex;flex-wrap:wrap;gap:6px 12px;padding:8px 0;line-height:1.5}.requirement-tree .req-name{flex:1 1 190px;min-width:0;overflow-wrap:anywhere}
    .requirement-tree .req-state{font-weight:700;white-space:nowrap}.requirement-tree .req-done{color:#087154}.requirement-tree .req-partial{color:#895100}.requirement-tree .req-unimplemented{color:#af3434}.requirement-tree .req-unknown{color:#5841a0}.requirement-tree .req-note{flex-basis:100%;color:#586b82;font-size:13px}
    @media(max-width:600px){.requirement-tree{padding:16px;margin:16px 0}.requirement-tree summary{min-height:44px;box-sizing:border-box}.requirement-tree li{gap:4px 8px}}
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
  uiPanel.innerHTML = `
    <div class="ui-page-heading"><div><span class="section-kicker">UI PAGE MAP</span><h2 id="uiPageOverviewTitle">UI 页面总览</h2><p>按页面与场景统计需求；局内组件保留在页面内，不单独计页。状态依据已提交游戏 v1.16 静态盘点，不代表验收。</p></div>
    <div class="ui-page-counts" aria-label="页面状态统计">${uiCounts.map(({ status, count }) => `<span class="ui-page-count ${status === '已存在' ? 'present' : status === '部分存在' ? 'partial' : status === '缺失' ? 'missing' : 'unknown'}"><b>${count}</b>${status}</span>`).join('')}</div></div>
    <div class="ui-page-list">${UI_PAGE_OVERVIEW.map((page) => `<article class="ui-page-card ${page.status === '已存在' ? 'present' : page.status === '部分存在' ? 'partial' : page.status === '缺失' ? 'missing' : 'unknown'}"><div class="ui-page-card-top"><code>${page.id}</code><span>${page.type}</span><strong>${page.status}</strong></div><h3>${page.title}</h3><p class="ui-page-modes">适用：${page.modes}</p><p>${page.note}</p><small>依据：${page.source}</small></article>`).join('')}</div>
    <details class="ui-page-scope"><summary>页面统计口径</summary><p>答案方块、计时条、生命、拳头能量、救援进度、断流标识等属于对局页面内组件或状态，不独立计为页面；冠军表演作为结算流程覆盖层列示。需求文档写明不等于游戏功能已经实现。</p></details>`;
  resource.before(uiPanel);

  const section = document.createElement('section');
  section.id = 'requirementTree';
  section.className = 'requirement-tree';
  section.setAttribute('aria-labelledby', 'requirementTreeTitle');
  const heading = document.createElement('h2');
  heading.id = 'requirementTreeTitle';
  heading.textContent = '全局需求树';
  const caption = document.createElement('p');
  caption.textContent = '规则依据三份模式设计稿及既有需求；实现状态基于已提交游戏 v1.16 的静态盘点，不代表验收通过。';
  section.append(heading, caption);
  const statuses = ['已实现', '部分实现', '未实现', '待确认'];
  const stateClasses = { '已实现': 'req-done', '部分实现': 'req-partial', '未实现': 'req-unimplemented', '待确认': 'req-unknown' };
  const filterLabel = document.createElement('label');
  filterLabel.className = 'req-filter';
  filterLabel.append('状态筛选');
  const filter = document.createElement('select');
  [['all', '全部'], ['attention', '需关注（未实现、部分实现、待确认）'], ...statuses.map((status) => [status, status])].forEach(([value, text]) => {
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
    ['未实现', '部分实现', '待确认'].forEach((status) => {
      const count = group.items.filter((item) => item[1] === status).length;
      if (!count) return;
      const badge = document.createElement('span');
      badge.className = `req-count ${stateClasses[status]}`;
      badge.textContent = `${status} ${count}`;
      counts.appendChild(badge);
    });
    if (!counts.childElementCount) {
      const badge = document.createElement('span');
      badge.className = 'req-count req-done';
      badge.textContent = '已实现';
      counts.appendChild(badge);
    }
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
        const visible = filter.value === 'all' || (filter.value === 'attention' ? status !== '已实现' : status === filter.value);
        item.hidden = !visible;
        if (visible) matches += 1;
      });
      details.hidden = matches === 0;
      if (matches) visibleGroups += 1;
    });
    emptyRequirements.hidden = visibleGroups !== 0;
  });
  resource.before(section);

  const toolbar = document.querySelector('.toolbar');
  const summary = document.querySelector('.summary-grid');
  const project = document.querySelector('.project-strip');
  const tabs = document.getElementById('categoryTabs');
  const grid = document.getElementById('itemGrid');
  const empty = document.getElementById('emptyState');
  if (!toolbar || !summary || !project || !tabs || !grid || !empty) return;

  const tracker = document.createElement('section');
  tracker.id = 'trackerPanel';
  tracker.setAttribute('aria-label', '事项追踪');
  toolbar.before(tracker);
  tracker.append(summary, toolbar, tabs, grid, empty);

  const dashboard = document.createElement('section');
  dashboard.className = 'module-dashboard';
  dashboard.setAttribute('aria-label', '工作台模块');
  const requirementItems = REQUIREMENT_TREE.flatMap((group) => group.items);
  const requirementCount = requirementItems.length;
  const requirementDistribution = [
    ['已实现', 'done'], ['部分实现', 'partial'], ['未实现', 'missing'], ['待确认', 'unknown']
  ].map(([label, color]) => ({ label, color, count: requirementItems.filter((item) => item[1] === label).length }));
  const trackerDistribution = [
    [STATUS.VERIFIED, 'done'], [STATUS.DONE, 'complete'], [STATUS.ACTIVE, 'partial'],
    [STATUS.TODO, 'missing'], [STATUS.LATER, 'unknown']
  ].map(([label, color]) => ({ label, color, count: ITEMS.filter((item) => item.status === label).length }));
  const distribution = (items, total) => `
    <span class="module-distribution" aria-hidden="true">${items.map(({ count, color }) => `<span class="module-segment ${color}" style="flex:${count}"></span>`).join('')}</span>
    <span class="module-legend">${items.map(({ label, count, color }) => `<span class="module-stat ${color}">${label} <b>${count}</b></span>`).join('')}</span>
    <span class="module-note">共 ${total} 项 · 按当前记录状态统计</span>`;
  const resourceSummary = typeof RESOURCES !== 'undefined' && Array.isArray(RESOURCES)
    ? `已登记 <b>${RESOURCES.length}</b> 个坑位/条目`
    : '坑位/条目数量待确认';
  dashboard.innerHTML = `
    <button type="button" class="module-card" data-panel="requirementTree"><span class="module-kicker">REQUIREMENTS</span><strong>全局需求树</strong><span class="module-intro">${REQUIREMENT_TREE.length} 个模块 · ${requirementCount} 项需求</span>${distribution(requirementDistribution, requirementCount)}<span class="module-note">基于已提交游戏 v1.16 盘点，不代表验收</span><small>查看需求与实现状态 →</small></button>
    <button type="button" class="module-card" data-panel="uiPageOverview"><span class="module-kicker">UI PAGE MAP</span><strong>UI 页面总览</strong><span class="module-intro">${UI_PAGE_OVERVIEW.length} 个页面／场景与覆盖层</span>${distribution(uiCounts.map(({ status, count }) => ({ label: status, count, color: status === '已存在' ? 'done' : status === '部分存在' ? 'partial' : status === '缺失' ? 'missing' : 'unknown' })), UI_PAGE_OVERVIEW.length)}<span class="module-note">包含结算覆盖层；基于已提交游戏 v1.16</span><small>查看页面缺口与依据 →</small></button>
    <button type="button" class="module-card" data-panel="resourceLibrary"><span class="module-kicker">ASSET LIBRARY</span><strong>资源库</strong><span class="module-intro">资源需求坑位概览</span><span class="module-resource-count">${resourceSummary}</span><span class="module-resource-status" data-resource-status>状态待确认</span><span class="module-note">基于发布时已提交文件盘点；后续变化需重新核对</span><small>查看资源分类与详情 →</small></button>
    <button type="button" class="module-card" data-panel="trackerPanel"><span class="module-kicker">TRACKER</span><strong>事项追踪</strong><span class="module-intro">${ITEMS.length} 项工作事项</span>${distribution(trackerDistribution, ITEMS.length)}<span class="module-note">已验证与已完成分别展示；与需求树独立统计</span><small>查看事项与进展 →</small></button>`;
  section.before(dashboard);
  const resourceStatus = dashboard.querySelector('[data-resource-status]');
  if (location.protocol !== 'file:' && typeof RESOURCES !== 'undefined' && Array.isArray(RESOURCES)) {
    fetch('./auto-inventory.json', { cache: 'no-store' }).then((response) => {
      if (!response.ok) throw new Error('盘点数据不可用');
      return response.json();
    }).then((data) => {
      if (!Array.isArray(data.records) || !Array.isArray(data.changes) || !Array.isArray(data.history) || !data.summary || typeof data.summary.text !== 'string') throw new Error('盘点数据格式不正确');
      const statuses = ['已接入', '有素材未接入', '程序表现待抽离', '缺失', '待确认'];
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
  dashboard.before(back);
  const panels = [section, resource, tracker, uiPanel];
  let lastCard = null;
  const showPanel = (panel) => {
    dashboard.hidden = Boolean(panel);
    project.hidden = Boolean(panel);
    back.hidden = !panel;
    panels.forEach((item) => { item.hidden = item !== panel; });
    if (panel) back.focus();
    else if (lastCard) lastCard.focus();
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
