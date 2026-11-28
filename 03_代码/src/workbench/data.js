/* 工作台数据：所有事项随仓库版本管理，修改后提交即可同步给协作者。 */
const WORKBENCH_VERSION = '0.2.0';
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
