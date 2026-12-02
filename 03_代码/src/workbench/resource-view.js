/* 分类资源清单，并提供可读的图标、音频和游戏页面预览。 */
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  let activeCategory = 'all';
  let activeView = 'type';
  let zoom = 1;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>\'\"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  let inventoryRecords = new Map();
  let changedIds = new Set();
  const allowedStatuses = ['已接入','有素材未接入','程序表现待抽离','缺失','待确认'];
  const declaredStatusOf = (item) => allowedStatuses.includes(item.status) ? item.status : '待确认';
  const statusOf = (item) => {
    const record = inventoryRecords.get(item.id);
    return allowedStatuses.includes(record?.status) ? record.status : '待确认';
  };
  const groupStats = (items) => {
    const labels = [['缺失', '缺失'], ['有素材未接入', '未接入'], ['程序表现待抽离', '待抽离'], ['待确认', '待确认']];
    const counts = labels.map(([status, label]) => [label, items.filter((item) => statusOf(item) === status).length]).filter(([, count]) => count > 0);
    return `<span class="tree-count">${items.length} 项</span>${counts.length ? `<span class="tree-stats">${counts.map(([label, count]) => `${label} ${count}`).join(' · ')}</span>` : ''}`;
  };
  const roleOf = (item) => { const role = item.roleName || item.role || item.character || (item.id.startsWith('CHAR-BIRD-') ? item.id.slice(10).toLowerCase() : item.category === 'character' ? item.name : '通用资源'); return ({yellow:'黄色小鸟',teal:'青绿色小鸟',blue:'蓝色小鸟',purple:'紫色小鸟'})[role] || role; };
  const groupOf = (item) => item.group || (item.id === 'ANIM-QUESTION-REVEAL' ? '页内动效' : item.id.startsWith('ANIM-BOX-') ? '对象与场景动效' : /^ICON-\d{3}$/.test(item.id) ? '看图题图标' : ({character:'角色造型',animation:'角色动作',expression:'表情',accessory:'配件'}[item.category] || RESOURCE_CATEGORIES.find((category) => category.id === item.category)?.name || '其他'));
  const openGroups = new Set();
  const closedUiGroups = new Set();
  // 表情按状态横向对比；配件按佩戴位置分组，不暗示四个角色复用同一配件。
  const expressionGroups = [
    ['NORMAL', '正常表情', '未触发答题结果时。'],
    ['HAPPY', '答对表情', '答对时切换开心表情。'],
    ['SAD', '答错表情', '答错时切换难过表情。']
  ];
  const accessoryGroups = [
    ['head', '头部配件', ['ACC-YELLOW-HEADBAND','ACC-TEAL-HAT','ACC-BLUE-GOGGLE','ACC-PURPLE-HEADPHONES']],
    ['body', '身上装饰', ['ACC-YELLOW-SCARF','ACC-TEAL-BELT','ACC-BLUE-BOW','ACC-PURPLE-MINT']]
  ];
  const accessoryIds = new Set(accessoryGroups.flatMap(([, , ids]) => ids));
  const paramsMarkup = (item) => {
    const actual = item.actualParams || item.params;
    const suggested = item.suggestedParams || item.recommendedParams;
    const format = (value) => typeof value === 'object' ? Object.entries(value).map(([key, val]) => `${key}: ${val}`).join(' · ') : String(value);
    if (!actual && !suggested) return '';
    return `<div class="resource-params">${actual ? `<p><b>实际参数</b><span>${escapeHtml(format(actual))}</span></p>` : ''}${suggested ? `<p><b>建议值，待确认</b><span>${escapeHtml(format(suggested))}</span></p>` : ''}</div>`;
  };
  // 工作台专用的 v1.16 程序快照，不作为游戏素材，也不计入独立资源盘点。
  const programPreview = (item) => {
    if (item.category === 'animation') {
      const match = /^ANIM-(YELLOW|TEAL|BLUE|PURPLE)-(IDLE|JUMP|WRONG|CORRECT)$/.exec(item.id);
      if (match) return [`./previews/actions-v116/${match[1].toLowerCase()}-${match[2].toLowerCase()}.png`, '代表帧'];
    }
    if (item.category === 'expression' && /^FACE-(YELLOW|TEAL|BLUE|PURPLE)-(NORMAL|HAPPY|SAD)$/.test(item.id)) {
      return [`./previews/appearance-v116/${item.id.toLowerCase()}.png`, '表情局部'];
    }
    if (item.category === 'accessory' && accessoryIds.has(item.id)) {
      return [`./previews/appearance-v116/${item.id.toLowerCase()}.png`, '图层快照'];
    }
    return [];
  };
  // UI 预览仅复用这些线框骨架；文字是工作台示例，不推断正式样式或实现状态。
  const uiInk = {blue: ['#dcecff','#234f83'], green: ['#d9f1e8','#225b47'], amber: ['#faedcf','#775017'], red: ['#fbe3e7','#8c3849'], purple: ['#eae2fa','#59447f'], gray: ['#eaf0f5','#465a70']};
  const uiText = (x, y, text, size = 12, fill = '#243e58', anchor = 'start', weight = 600) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${escapeHtml(text)}</text>`;
  const uiBox = (x, y, w, h, fill = '#fff', stroke = '#c1d1e1', r = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
  const uiLine = (path, stroke = '#6c86a1', dash = '') => `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const uiPill = (x, y, w, label, tone = 'gray') => {
    const [fill, ink] = uiInk[tone];
    return uiBox(x,y,w,22,fill,fill,6) + uiText(x+w/2,y+15,label,11,ink,'middle',700);
  };
  const uiMeter = (x, y, w, ratio, tone = 'blue') => uiBox(x,y,w,6,'#e2eaf2','#e2eaf2',3) + uiBox(x,y,w*ratio,6,uiInk[tone][1],uiInk[tone][1],3);
  const uiBoard = (title, content) => uiBox(16,15,288,128,'#f9fcff') + uiBox(16,15,288,26,'#e8f0f9','#c1d1e1') + uiText(29,33,title) + content;
  const uiPicture = (x, y, failed = false) => uiBox(x,y,68,48,failed ? '#f1f4f8' : '#deedf9') + (failed
    ? uiLine(`M${x+29} ${y+10}l10 10m-10 0l10-10`) + uiText(x+34,y+36,'图片不可用',10,'#465a70','middle')
    : `<circle cx="${x+48}" cy="${y+13}" r="4" fill="#416d9b"/>` + uiLine(`M${x+9} ${y+35}l14-15 11 11 8-7 16 11Z`));
  const uiPerson = (x, y, tone) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${uiInk[tone][0]}" stroke="${uiInk[tone][1]}" stroke-width="1.5"/>` + uiLine(`M${x-12} ${y+19}c0-14 24-14 24 0`,uiInk[tone][1]);
  const uiOptions = (labels, selected, y = 82) => labels.map((label,i) => uiPill(30+i*66,y,62,label,i === selected ? 'blue' : 'gray')).join('');
  const uiPlayers = (labels, title, foot) => uiBoard(title, labels.map(([label, tone], i) => {
    const x = 30+i*89;
    return uiBox(x,51,82,64,'#fff') + uiPerson(x+41,65,tone) + uiPill(x+4,89,74,label,tone);
  }).join('') + uiText(30,132,foot,11));
  const uiModal = (top, title, buttons, foot) => uiBox(16,15,288,128,'#e2eaf4')
    + uiText(28,33,top,11,'#465a70') + uiLine('M27 118H293 M38 53H74 M246 53H282','#a4b8cf','4 4')
    + uiBox(63,39,194,87) + uiText(160,62,title,15,'#243e58','middle',700)
    + buttons.map(([label,tone], i) => uiPill(73+i*89,72,85,label,tone)).join('')
    + uiText(160,113,foot,10,'#465a70','middle');
  const uiCertificate = (stage, grade, tone) => {
    const [fill, ink] = uiInk[tone];
    return uiBox(45,15,230,128,fill,ink,4) + uiBox(52,22,216,114,'#fff',ink,3)
      + uiLine('M63 39V32H75 M245 32H257V39 M63 119V126H75 M245 126H257V119',ink)
      + uiText(160,47,'升学挑战',11,ink,'middle') + uiText(160,73,stage,19,ink,'middle',700)
      + (grade ? uiText(160,93,grade,12,ink,'middle') : '') + uiPill(105,104,110,'成长记录',tone);
  };
  const uiQuestion = (title, label, answer = false) => uiBoard(title,
    uiBox(28,50,264,answer ? 23 : 36) + uiText(39,answer ? 66 : 72,label,answer ? 12 : 14)
    + (answer ? uiOptions(['A','B','C','D'],1,86) : uiMeter(35,104,238,.62,'green') + uiText(35,128,'剩余时间',11) + uiText(273,128,'00:08',12,'#234f83','end')));
  const uiPicturePair = (title, answer = false) => uiBoard(title, [false,true].map((failed,i) => {
    const x = 28+i*137;
    const panel = uiBox(x,49,127,83,failed ? '#f5f8fc' : '#fff');
    return panel + (answer
      ? uiPill(x+7,57,24,'A','blue') + uiPicture(x+36,55,failed) + uiText(x+63,122,'答案 A · 苹果',11,'#243e58','middle')
      : uiText(x+63,67,'这是什么水果？',11,'#243e58','middle') + uiPicture(x+30,75,failed));
  }).join(''));
  const uiSketches = {
    'UI-QUESTION': ['question', () => uiQuestion('题目栏 · 第 04 题','哪一项是正确答案？')],
    'UI-ANSWER': ['answers', () => uiQuestion('答题区','跳跃撞击答案盲盒',true)],
    'UI-SCORE': ['players', () => uiPlayers([['得分 08','amber'],['得分 06','green'],['得分 04','blue']], '计分卡 · 玩家', '角色标识与分数常显')],
    'UI-MENU': ['settings', () => uiBoard('游戏菜单与设置', uiText(31,66,'人数')+['1 人','2 人','3 人','4 人'].map((label,i) => uiPill(80+i*53,51,48,label,i === 1 ? 'blue' : 'gray')).join('')+uiText(31,94,'轮次与年级')+uiPill(31,104,85,'轮次', 'blue')+uiPill(123,104,91,'年级 / 科目')+uiPill(220,104,70,'开始','green'))],
    'UI-BOTTOM': ['hud', () => uiBoard('对局底部栏', uiLine('M29 94H291','#a4b8cf','4 4')+uiText(160,75,'对局内容区',12,'#465a70','middle')+uiPill(29,104,82,'当前轮次','blue')+uiPill(119,104,82,'操作提示')+uiPill(209,104,82,'设置') )],
    'UI-FLOAT': ['feedback', () => uiBoard('撞击后 · 答题反馈',uiPill(53,54,88,'答对 +1','green')+uiPill(179,62,88,'答错','red')+uiLine('M97 108V83m-5 5 5-5 5 5 M223 116V91m-5 5 5-5 5 5')+uiBox(59,111,76,15)+uiBox(185,119,76,15))],
    'UI-RESULT': ['ranking', () => uiBoard('知识抢答 · 小红花榜', [['01','玩家 1','08','amber'],['02','玩家 2','06','gray'],['03','玩家 3','04','gray']].map(([rank,name,count,tone],i) => {
      const y = 49+i*28;
      return uiBox(29,y,262,23,uiInk[tone][0],uiInk[tone][0]) + uiText(43,y+16,rank,11) + uiText(78,y+16,name) + uiText(273,y+16,`小红花 ${count}`,11,uiInk[tone][1],'end');
    }).join(''))],
    'UI-QUESTION-AUDIO': ['toggle', () => uiBoard('局前设置 · 题目配音', uiText(31,70,'开启题干配音',14)+uiBox(236,53,49,24,'#225b47','#225b47',12)+`<circle cx="273" cy="65" r="8" fill="#fff"/>`+uiText(245,69,'开',10,'#fff')+uiPill(30,99,124,'1～2 年级 · 默认开','green')+uiPill(163,99,128,'3 年级以上 · 默认关'))],
    'UI-PROMPT-IMAGE': ['prompt-picture', () => uiPicturePair('题干外置配图 · 正常 / 失败')],
    'UI-ANSWER-IMAGE': ['answer-picture', () => uiPicturePair('答案方块插图 · 正常 / 失败',true)],
    'UI-QUESTION-POOL-GUARD': ['scarcity', () => uiBoard('当前范围 · 可用题量', uiBox(29,50,262,41,'#faedcf','#ead9ad')+uiText(41,67,'题量不足，无法开始',13,'#775017')+uiText(41,82,'可用 8 题 / 本局需 12 题（示例）',11,'#775017')+uiPill(29,103,126,'调整题目范围','blue')+uiPill(164,103,127,'关闭配音试试'))],
    'UI-MODE-FOCUS': ['focus', () => uiBoard('主界面 · 选择模式', ['答题冲顶','知识抢答','升学挑战','合伙竞答'].map((label,i) => {
      const x = 27+i*68, y = i === 1 ? 50 : 62, tone = ['green','blue','amber','purple'][i];
      return uiBox(x,y,62,63,uiInk[tone][0],i === 1 ? uiInk.blue[1] : '#c1d1e1') + uiPerson(x+31,y+17,tone) + uiText(x+31,y+52,label,11,uiInk[tone][1],'middle');
    }).join('')+uiText(126,135,'默认聚焦',9,'#234f83','middle'))],
    'UI-SETUP-OPTIONS': ['options', () => uiBoard('局前配置 · 选项状态', uiText(30,66,'该模式所需选项按步骤显示')+uiPill(30,78,82,'未选中')+uiPill(119,78,82,'当前聚焦','blue')+uiPill(208,78,82,'已确认','green')+uiText(30,124,'题数 / 目标级数 / 起始年级 / 人数',11))],
    'UI-SETUP-GRADE-CARDS': ['grade-cards', () => uiBoard('起始年级 · 页卡与科目缩略', Array.from({length:6},(_,i) => {
      const x = 28+(i%3)*89, y = 50+Math.floor(i/3)*42;
      const [,ink] = uiInk[i === 1 ? 'blue' : 'gray'];
      return uiBox(x,y,85,36,i === 1 ? '#dcecff' : '#fff',i === 1 ? ink : '#c1d1e1') + uiText(x+8,y+16,`${i+1} 年级`,11,ink) + uiLine(`M${x+9} ${y+25}h8m5 0h8m5 0h8`,ink);
    }).join(''))],
    'UI-SETUP-MOTION-READY': ['ready', () => uiPlayers([['等待识别','gray'],['已识别','blue'],['已准备','green']], '体感准备 · 玩家状态', '自动分配角色；合伙竞答标注固定队伍')],
    'UI-SETUP-SUBJECT-BRICK': ['subject-bricks', () => uiBoard('知识抢答 · 体感选科',uiLine('M32 94H287m-6-4 6 4-6 4','#a4b8cf','4 4')+uiPill(31,63,58,'语文')+uiPill(98,49,58,'数学','blue')+uiPill(165,63,58,'科学')+uiPill(232,63,58,'课外')+uiPerson(128,107,'blue')+uiText(151,124,'已选砖上移，玩家落位',11))],
    'UI-TEAM-RESCUE-STATE': ['rescue', () => uiPlayers([['在场','blue'],['待救援','red'],['待回归','green']], '合伙竞答 · 红蓝队员状态', '待救援显示进度 1/2（示例）；下一题回归')],
    'UI-TEAM-SUDDEN-DROP': ['stage', () => uiBoard('合伙竞答 · 第 25 题起',uiPill(29,51,262,'决胜阶段 · 未撞的正确方块会下落','amber')+uiBox(39,83,50,26)+uiText(64,100,'正确块',11,'#243e58','middle')+uiLine('M64 112v19m-4-5 4 5 4-5')+uiPill(112,87,86,'掉落伤害','amber')+uiPill(205,87,86,'进攻命中','red'))],
    'UI-SCHOOL-ENTRY': ['entry', () => uiBoard('升学挑战 · 开始前提示',uiPill(29,50,82,'入学','blue')+uiPill(119,50,82,'新年级','green')+uiPill(209,50,82,'考试开始','purple')+uiBox(29,82,262,48)+uiText(41,101,'年级 / 本阶段目标',13)+uiText(41,120,'左右移动选择 · 跳跃作答',11))],
    'UI-SCHOOL-ANSWER-SELECTION': ['selection', () => uiBoard('升学挑战 · 单人答题', ['初始无选择','移动到 B','跳跃锁定'].map((label,i) => {
      const x = 29+i*88;
      return uiBox(x,51,85,77) + uiText(x+42.5,72,label,11,'#243e58','middle') + ['A','B','C'].map((choice,j) => uiPill(x+5+j*25,85,24,choice,j===1 ? ['gray','blue','green'][i] : 'gray')).join('');
    }).join(''))],
    'UI-CERTIFICATE-PRIMARY': ['certificate', () => uiCertificate('小学证书','示例 · 六年级','blue')],
    'UI-CERTIFICATE-MIDDLE': ['certificate', () => uiCertificate('初中证书','示例 · 初三','green')],
    'UI-CERTIFICATE-HIGH': ['certificate', () => uiCertificate('高中证书','示例 · 高三','purple')],
    'UI-CERTIFICATE-UNIVERSITY': ['certificate', () => uiCertificate('大学证书','示例 · 大四','amber')],
    'UI-CERTIFICATE-ENCOURAGEMENT': ['certificate', () => uiCertificate('鼓励奖状','','gray')],
    'UI-RESULT-OPERATIONS': ['result-actions', () => uiModal('共用结算 · 操作区','本局结束',[['再来一局','blue'],['返回主界面','gray']],'默认聚焦再来一局 · 重走配置')],
    'UI-PAUSE': ['pause', () => uiModal('对局中 · 倒计时冻结','游戏已暂停',[['继续游戏','blue'],['结束本局','red']],'结束后回主界面 · 不结算')],
    'UI-MOTION-DROPOUT': ['tracking', () => uiPlayers([['识别正常','blue'],['识别丢失','red'],['识别恢复','green']], '体感追踪 · 原位置反馈', '全员断流则中止本局，不结算')],
    'UI-PREVIEW': ['overview', () => uiBoard('游戏界面 · 整体布局',uiBox(29,50,262,24)+uiText(40,66,'题目与计时',11)+uiOptions(['A','B','C','D'],-1,81)+uiLine('M32 124H288','#a4b8cf','4 4')+uiPerson(98,111,'amber')+uiPerson(222,111,'blue'))]
  };
  const uiSketchMarkup = (item) => {
    const [layout, draw] = uiSketches[item.id] || ['placeholder', () => uiBoard(item.name,uiBox(29,53,262,74,'#eef4fa')+uiText(160,94,'界面布局待补充',13,'#465a70','middle'))];
    return `<figure class="ui-wireframe" data-ui-layout="${layout}"><svg viewBox="0 0 320 158" role="img" aria-label="${escapeHtml(item.name)}示意"><title>${escapeHtml(item.name)}示意</title>${draw()}</svg><figcaption>工作台草图 · 非正式素材</figcaption></figure>`;
  };
  const previewMarkup = (item, snapshot, snapshotKind) => {
    if (item.category === 'ui' && !(item.preview && (item.previewIsComponent || item.previewKind === '独立组件') && /\.(svg|png|jpe?g|webp)$/i.test(item.preview))) return uiSketchMarkup(item);
    const image = snapshot || (['icon','character','scene','ui'].includes(item.category) ? item.preview : '');
    if (image && /\.(svg|png|jpe?g|webp)$/i.test(image)) {
      const title = `${item.name}${snapshotKind ? ` · v1.16 ${snapshotKind}` : ''}`;
      return `<button type="button" class="resource-preview image-preview ${item.category}-preview" data-preview="${escapeHtml(image)}" data-title="${escapeHtml(title)}" aria-label="放大查看${escapeHtml(title)}"><img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" loading="lazy"><span class="preview-hint">点击放大</span></button>`;
    }
    if (item.preview && item.category === 'audio') return `<div class="resource-preview audio-preview"><span>♫</span><audio controls preload="none" src="${escapeHtml(item.preview)}"></audio></div>`;
    return '';
  };
  const cardMarkup = (item) => {
    const [snapshot, snapshotKind] = programPreview(item);
    const status = statusOf(item);
    const declared = declaredStatusOf(item);
    const note = status === '程序表现待抽离' ? '程序表现 · 非独立正式素材' : status === '缺失' ? '基线未发现对应实现或正式素材' : '';
    const preview = previewMarkup(item, snapshot, snapshotKind);
    const itemNote = /^FACE-(YELLOW|TEAL|BLUE|PURPLE)-SAD$/.test(item.id) ? '答错表情及头顶鼓包由代码绘制；当前无单独表情文件。基于 v1.16，后续变化需复核。' : item.note;
    const hasInventoryRecord = inventoryRecords.has(item.id);
    const statusNote = item.planningGap ? `策划缺口（${RESOURCE_GAME_BASE}人工声明）：${declared}。`
      : hasInventoryRecord && status !== declared ? `${RESOURCE_GAME_BASE}人工声明：${declared}。` : '';
    const statusClass = allowedStatuses.indexOf(status);
    const previewNote = snapshotKind ? `程序${snapshotKind} · 非正式素材` : preview && item.category === 'icon' ? '图标副本 · 非正式素材' : preview && ['character','scene','expression'].includes(item.category) ? '程序快照 · 非正式素材' : '';
    const uiCard = item.category === 'ui' && preview;
    const heading = `<div class="resource-card-heading"><h3>${escapeHtml(item.name)}</h3><span class="resource-status status-${statusClass}">${escapeHtml(status)}</span>${changedIds.has(item.id) ? '<span class="resource-changed">本次有变化</span>' : ''}</div>`;
    return `<article class="resource-card ${preview ? 'has-preview' : 'compact-resource'}${uiCard ? ' ui-resource-card' : ''}"${uiCard ? ` data-resource-id="${escapeHtml(item.id)}"` : ''}>${uiCard ? preview + heading : heading + preview}${previewNote ? `<p class="preview-source-note">${escapeHtml(previewNote)}</p>` : ''}<details class="resource-details"><summary>查看详情</summary><div class="resource-card-top"><code>${escapeHtml(item.id)}</code><span>${escapeHtml(item.format || '')}</span></div>${item.source ? `<p class="resource-source"><b>来源：</b>${escapeHtml(item.source)}</p>` : ''}${note ? `<p class="resource-note">${escapeHtml(note)}</p>` : ''}${statusNote ? `<p class="resource-note">${escapeHtml(statusNote)}</p>` : ''}${itemNote ? `<p class="resource-note">${escapeHtml(itemNote)}</p>` : ''}${paramsMarkup(item)}</details></article>`;
  };
  const candidateName = (value) => {
    const path = String(value || '').split(/[\\/]/).pop() || '未命名候选';
    try { return decodeURIComponent(path); } catch { return path; }
  };
  const candidateLabel = (candidate, index, candidates) => {
    const parts = String(candidate.path || '').split(/[\\/]/).filter(Boolean);
    const name = candidateName(candidate.path);
    if (candidates.filter((entry) => candidateName(entry.path) === name).length < 2) return name;
    const parent = parts.length > 1 ? parts[parts.length - 2] : '';
    const sameParent = candidates.filter((entry) => {
      const entryParts = String(entry.path || '').split(/[\\/]/).filter(Boolean);
      return candidateName(entry.path) === name && (entryParts[entryParts.length - 2] || '') === parent;
    });
    if (sameParent.length < 2 && parent) return `${name}（${parent}）`;
    const occurrence = sameParent.findIndex((entry) => entry === candidate) + 1;
    return `${name}（${parent || '来源未区分'} · 同名候选 ${occurrence || index + 1}）`;
  };
  const changeName = (change) => change.id?.startsWith('UNMAPPED:') ? candidateName(change.id.slice('UNMAPPED:'.length)) : change.id || '未知节点';
  const renderCandidates = (data) => {
    if (!Array.isArray(data.candidates)) {
      $('#candidateCount').textContent = '—';
      $('#inventoryCandidates').innerHTML = '<p>发布盘点未提供候选清单。</p>';
      return;
    }
    const candidates = data.candidates;
    $('#candidateCount').textContent = candidates.length;
    $('#inventoryCandidates').innerHTML = candidates.length
      ? `<div class="candidate-list">${candidates.map((candidate, index) => { const label = candidateLabel(candidate, index, candidates); return `<div class="candidate-item"><span class="candidate-name" title="${escapeHtml(label)}">${escapeHtml(label)}</span><span class="candidate-status">待确认</span></div>`; }).join('')}</div>`
      : '<p>暂无未登记候选文件。</p>';
  };
  const renderHistory = (data) => {
    const container = $('#inventoryHistory');
    if (!Array.isArray(data.history)) throw new Error('历史数据格式不正确');
    if (!data.history.length) {
      container.innerHTML = '<p>近期暂无资产变化记录。</p>';
      return;
    }
    const range = data.historyRange ? `记录范围：${escapeHtml(data.historyRange.firstCommit || '')} 至 ${escapeHtml(data.historyRange.lastCommit || '')}。` : '记录范围以发布盘点数据为准。';
    const entries = [...data.history].reverse().map((entry) => {
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      const changeList = entry.available === false ? '<p>该提交的资源数据不可用，无法判断资产变化。</p>' : changes.length ? `<ul>${changes.map((change) => `<li>${escapeHtml(change.category || '资源')} · ${escapeHtml(changeName(change))}</li>`).join('')}</ul>` : '<p>本次没有资产节点变化。</p>';
      const date = entry.committedAt ? new Date(entry.committedAt) : null;
      const time = date && !Number.isNaN(date.valueOf()) ? date.toLocaleString('zh-CN') : '时间未知';
      return `<article class="inventory-history-item"><header><span>${escapeHtml(entry.summary || entry.message || '提交资产变化')}</span><time>${escapeHtml(time)}</time></header>${changeList}</article>`;
    }).join('');
    container.innerHTML = `<p>${range}</p><div class="inventory-history-list">${entries}</div>`;
  };
  // 三类卡片沿用同一分组骨架，并保留搜索或筛选后尚未归组的新条目。
  const groupedCards = (items, category, groups, opened) => {
    const included = new Set();
    const branches = groups.map(([key, label, matched, context, useGrid = true]) => {
      if (!matched.length) return '';
      matched.forEach((item) => included.add(item.id));
      const treeKey = JSON.stringify(['type', category, key]);
      const layout = useGrid ? 'resource-tree-items comparison-card-grid' : 'resource-tree-items';
      return `<details class="resource-tree-branch" data-tree-key="${escapeHtml(treeKey)}"${opened(treeKey)}><summary>${escapeHtml(label)} ${groupStats(matched)}${context ? `<span class="action-context">${escapeHtml(context)}</span>` : ''}</summary><div class="${layout}">${matched.map(cardMarkup).join('')}</div></details>`;
    }).join('');
    const remaining = items.filter((item) => !included.has(item.id));
    return branches + (remaining.length ? `<div class="resource-tree-items">${remaining.map(cardMarkup).join('')}</div>` : '');
  };
  // 同一种表情放在同一行；配件按位置展示，并按黄、青绿、蓝、紫排序。
  const appearanceMarkup = (items, category, opened) => {
    if (category === 'expression') {
      const groups = expressionGroups.map(([key, label, context]) => [key, label, items.filter((item) => item.id.endsWith(`-${key}`) && /^FACE-(YELLOW|TEAL|BLUE|PURPLE)-/.test(item.id)), context]);
      return groupedCards(items, '表情', groups, opened);
    }
    const byId = new Map(items.map((item) => [item.id, item]));
    const groups = accessoryGroups.map(([key, label, ids]) => [key, label, ids.map((id) => byId.get(id)).filter(Boolean)]);
    return groupedCards(items, '配件', groups, opened);
  };
  const animationMarkup = (items, opened) => {
    const types = [
      ['IDLE', '待机呼吸与轻晃', '角色未跳跃时的待机表现。'],
      ['JUMP', '跳跃', '起跳作答时，伴随收腿、伸腿和拍翅。'],
      ['WRONG', '答错姿势（静态下沉，不是动画）', '答错反馈时呈现下沉姿势，并配合答错表情。'],
      ['CORRECT', '答对反馈（表情）', '答对时以开心表情与星星反馈，不另算独立身体动作。'],
      ['BOX-HIT', '正确盲盒反馈 · 对象', '正确答案盲盒的对象反馈，不计入角色动作。'],
      ['BOX-MISS', '错误盲盒反馈 · 对象', '错误答案盲盒的对象反馈，不计入角色动作。'],
      ['QUESTION-REVEAL', '题目呈现动效', '题干与答案块的页内程序动效，不计入角色动作。']
    ];
    const isShared = (key) => key.startsWith('BOX-') || key === 'QUESTION-REVEAL';
    const matching = (item, key) => isShared(key) ? item.id === `ANIM-${key}` : new RegExp(`^ANIM-(YELLOW|TEAL|BLUE|PURPLE)-${key}$`).test(item.id);
    const branches = groupedCards(items, '动画', [
      ...types.map(([key, label, context]) => [key, label, items.filter((item) => matching(item, key)), context, !isShared(key)]),
      ...['角色动作','对象与场景动效','过场','页内动效'].map((group) => [group, group, items.filter((item) => item.group === group), '', false])
    ], opened);
    return `<div class="action-overview"><p><b>${RESOURCE_GAME_BASE}的角色表现：</b>2 种连续基础动作（待机、跳跃），1 种静态答错姿势，以及冠军表演里的悬浮、拍翅和开心表情组合。答对表情、盲盒对象反馈、题目错落展示和音效不计入角色动作。</p><p>策划新增项按角色动作、对象与场景动效、过场和页内动效分组。可复用的动作不按模式或配色重复计数；缺口数量不等于要制作的正式素材数量。</p></div>${branches}`;
  };
  const render = () => {
    const query = $('#resourceSearch').value.trim().toLowerCase();
    const status = $('#resourceStatus').value;
    const rows = RESOURCES.filter((item) => (activeCategory === 'all' || item.category === activeCategory) && (status === 'all' || statusOf(item) === status) && (!query || [item.id,item.name,item.format,item.role,item.roleName,groupOf(item),item.source,item.note,statusOf(item),item.type].join(' ').toLowerCase().includes(query)));
    $('#resourceCount').textContent = rows.length;
    $('#resourceEmpty').hidden = rows.length > 0;
    const groups = new Map();
    rows.forEach((item) => {
      const categoryName = (RESOURCE_CATEGORIES.find((category) => category.id === item.category) || {}).name || '其他';
      const parent = activeView === 'type' ? categoryName : roleOf(item);
      const child = groupOf(item);
      if (!groups.has(parent)) groups.set(parent, new Map());
      if (!groups.get(parent).has(child)) groups.get(parent).set(child, []);
      groups.get(parent).get(child).push(item);
    });
    // UI 标签默认展开分组便于直接扫图；仍记住用户手动收起的分组。
    const opened = (key) => query || (activeCategory === 'ui' ? !closedUiGroups.has(key) : openGroups.has(key)) ? ' open' : '';
    const grid = $('#resourceGrid');
    grid.classList.toggle('is-ui-gallery', activeCategory === 'ui');
    grid.innerHTML = [...groups].map(([parent, children]) => {
      const parentKey = JSON.stringify([activeView, parent]);
      const parentItems = [...children.values()].flat();
      if (activeView === 'type') {
        const category = parentItems[0]?.category;
        const content = category === 'animation' ? animationMarkup(parentItems, opened)
          : ['expression', 'accessory'].includes(category) ? appearanceMarkup(parentItems, category, opened)
          : ['audio', 'icon', 'ui'].includes(category) && (children.size > 1 || !children.has(parent))
            ? groupedCards(parentItems, parent, [...children].map(([name, items]) => [name, name, items, '', false]), opened)
            : `<div class="resource-tree-items">${parentItems.map(cardMarkup).join('')}</div>`;
        return `<details class="resource-tree-group" data-tree-key="${escapeHtml(parentKey)}"${opened(parentKey)}><summary>${escapeHtml(parent)} ${groupStats(parentItems)}</summary>${content}</details>`;
      }
      return `<details class="resource-tree-group" data-tree-key="${escapeHtml(parentKey)}"${opened(parentKey)}><summary>${escapeHtml(parent)} ${groupStats(parentItems)}</summary>${[...children].map(([child, items]) => {
        const childKey = JSON.stringify([activeView, parent, child]);
        return `<details class="resource-tree-branch" data-tree-key="${escapeHtml(childKey)}"${opened(childKey)}><summary>${escapeHtml(child)} ${groupStats(items)}</summary><div class="resource-tree-items">${items.map(cardMarkup).join('')}</div></details>`;
      }).join('')}</details>`;
    }).join('');
  };
  const categories = [{id:'all',name:'全部资源'},...RESOURCE_CATEGORIES.map(({id,name})=>({id,name}))];
  $('#resourceTabs').innerHTML = categories.map((item) => `<button type="button" class="resource-tab ${item.id === activeCategory ? 'selected' : ''}" data-category="${escapeHtml(item.id)}">${escapeHtml(item.name)} <b>${item.id === 'all' ? RESOURCES.length : RESOURCES.filter((resource)=>resource.category===item.id).length}</b></button>`).join('');
  $('#resourceStatus').insertAdjacentHTML('beforeend', allowedStatuses.map((status) => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join(''));
  $('#resourceTabs').addEventListener('click', (event) => { const button = event.target.closest('[data-category]'); if (!button) return; activeCategory = button.dataset.category; $('#resourceTabs').querySelectorAll('.resource-tab').forEach((tab) => tab.classList.toggle('selected', tab === button)); render(); });
  $('#resourceViewModes').addEventListener('click', (event) => { const button = event.target.closest('[data-view]'); if (!button) return; activeView = button.dataset.view; $('#resourceViewModes').querySelectorAll('.resource-mode').forEach((mode) => mode.classList.toggle('selected', mode === button)); render(); });
  $('#resourceGrid').addEventListener('toggle', (event) => {
    const key = event.target.dataset.treeKey;
    if (!key || $('#resourceSearch').value.trim()) return;
    if (activeCategory === 'ui') {
      if (event.target.open) closedUiGroups.delete(key); else closedUiGroups.add(key);
    } else if (event.target.open) openGroups.add(key); else openGroups.delete(key);
  }, true);
  $('#resourceSearch').addEventListener('input', render);
  $('#resourceStatus').addEventListener('change', render);
  const dialog = $('#resourceLightbox');
  const applyZoom = () => { const image = $('#lightboxCanvas img'); if (image) image.style.transform = `scale(${zoom})`; };
  $('#resourceGrid').addEventListener('click', (event) => { const trigger = event.target.closest('[data-preview]'); if (!trigger) return; zoom = 1; $('#lightboxTitle').textContent = trigger.dataset.title; $('#lightboxCanvas').innerHTML = `<img src="${escapeHtml(trigger.dataset.preview)}" alt="${escapeHtml(trigger.dataset.title)}">`; applyZoom(); dialog.showModal(); });
  $('#zoomIn').addEventListener('click', () => { zoom = Math.min(zoom + .25, 4); applyZoom(); });
  $('#zoomOut').addEventListener('click', () => { zoom = Math.max(zoom - .25, .5); applyZoom(); });
  $('#zoomReset').addEventListener('click', () => { zoom = 1; applyZoom(); });
  $('#lightboxClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  if (location.protocol !== 'file:') {
    fetch('../index.html', {cache:'no-store'}).then((response) => {
      if (!response.ok) throw new Error('游戏版本不可用');
      return response.text();
    }).then((html) => {
      const versionPattern = new RegExp('\\bVERSION\\s*:\\s*[\u0027\u0022]([0-9]+(?:\\.[0-9]+)+)[\u0027\u0022]');
      const match = html.match(versionPattern);
      if (!match) throw new Error('未找到游戏版本');
      $('#gameVersion').textContent = `v${match[1]}`;
    }).catch(() => { $('#gameVersion').textContent = '待确认'; });
  }
  const inventorySummary = $('#inventorySummary');
  const declaredSummary = `资源需求与程序表现以${RESOURCE_GAME_BASE}为人工盘点基线；不采用本地未提交游戏。`;
  inventorySummary.textContent = `${declaredSummary} 发布盘点未加载时，发布状态为待确认；新增策划缺口的人工声明单列。`;
  if (location.protocol !== 'file:') {
    fetch('./auto-inventory.json', {cache:'no-store'}).then((response) => {
      if (!response.ok) throw new Error('盘点数据不可用');
      return response.json();
    }).then((data) => {
      if (!Array.isArray(data.records) || !Array.isArray(data.changes) || !data.summary || typeof data.summary.text !== 'string') throw new Error('盘点数据格式不正确');
      inventoryRecords = new Map(data.records.filter((record) => typeof record?.id === 'string' && allowedStatuses.includes(record.status)).map((record) => [record.id, record]));
      changedIds = new Set(data.changes.map((change) => change.id));
      renderCandidates(data);
      renderHistory(data);
      const baseline = typeof data.gitHead === 'string' && /^[a-f0-9]{7,64}$/i.test(data.gitHead) ? `提交 ${data.gitHead.slice(0, 12)}` : '提交不可确认';
      inventorySummary.textContent = `${declaredSummary} 发布自动盘点（${baseline}）无对应记录时为待确认；新增策划缺口的人工声明单列。`;
      render();
    }).catch(() => { inventoryRecords.clear(); changedIds.clear(); inventorySummary.textContent = `${declaredSummary} 自动盘点加载失败，发布状态均为待确认；新增策划缺口的人工声明单列。`; $('#inventoryHistory').innerHTML = '<p>历史记录加载失败。</p>'; $('#candidateCount').textContent = '—'; $('#inventoryCandidates').innerHTML = '<p>候选清单加载失败。</p>'; render(); });
  } else {
    inventorySummary.textContent = `${declaredSummary} 本地文件无法加载发布盘点，发布状态均为待确认；新增策划缺口的人工声明单列。`;
    $('#inventoryHistory').innerHTML = '<p>本地无法加载历史记录。</p>';
    $('#candidateCount').textContent = '—';
    $('#inventoryCandidates').innerHTML = '<p>本地无法加载候选清单。</p>';
  }
  render();
})();
