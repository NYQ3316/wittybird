/* 分类资源清单，并提供图标、音频和场景预览。 */
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  let activeCategory = 'all';
  let activeView = 'type';
  let zoom = 1;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>\'\"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  let inventoryRecords = new Map();
  let changedIds = new Set();
  const allowedStatuses = ['已接入','有素材未接入','程序表现待抽离','缺失','待确认','储备'];
  const declaredStatusOf = (item) => allowedStatuses.includes(item.status) ? item.status : '待确认';
  const statusOf = (item) => {
    const record = inventoryRecords.get(item.id);
    return allowedStatuses.includes(record?.status) ? record.status : '待确认';
  };
  const groupStats = (items) => {
    const labels = [['储备', '储备'], ['缺失', '缺失'], ['有素材未接入', '未接入'], ['程序表现待抽离', '待抽离'], ['待确认', '待确认']];
    const counts = labels.map(([status, label]) => [label, items.filter((item) => statusOf(item) === status).length]).filter(([, count]) => count > 0);
    return `<span class="tree-count">${items.length} 项</span>${counts.length ? `<span class="tree-stats">${counts.map(([label, count]) => `${label} ${count}`).join(' · ')}</span>` : ''}`;
  };
  const roleOf = (item) => { const role = item.roleName || item.role || item.character || (item.id.startsWith('CHAR-BIRD-') ? item.id.slice(10).toLowerCase() : item.category === 'character' ? item.name : '通用资源'); return ({yellow:'黄色小鸟',teal:'青绿色小鸟',blue:'蓝色小鸟',purple:'紫色小鸟'})[role] || role; };
  const groupOf = (item) => item.group || (item.id === 'ANIM-QUESTION-REVEAL' ? '页内动效' : item.id.startsWith('ANIM-BOX-') ? '对象与场景动效' : /^ICON-\d{3}$/.test(item.id) ? '看图题图标' : ({character:'角色造型',animation:'角色动作',expression:'表情',accessory:'配件'}[item.category] || RESOURCE_CATEGORIES.find((category) => category.id === item.category)?.name || '其他'));
  const openGroups = new Set();
  const closedDefaultGroups = new Set();
  const opensByDefault = (category, key) => category === 'animation' && key === '["type","动画"]';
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
  const previewMarkup = (item, snapshot, snapshotKind) => {
    // 正式三视图共用已有的逐图放大交互，不落入程序快照分支。
    if (item.type === '正式角色三视图' && Array.isArray(item.previews)) {
      const buttons = item.previews.map(({ label, path }) => {
        const title = escapeHtml(`${item.name} · ${label}`);
        const image = escapeHtml(path);
        return `<button type="button" class="resource-preview image-preview character-preview" data-preview="${image}" data-title="${title}" aria-label="放大查看${title}"><img src="${image}" alt="${title}" loading="lazy"><span>${escapeHtml(label)}</span></button>`;
      });
      return `<div class="resource-turnarounds">${buttons.join('')}</div>`;
    }
    const sample = item.actionCode === 'G2' && item.role === 'blue' && item.preview;
    const image = sample || snapshot || (['icon','character','scene'].includes(item.category) ? item.preview : '');
    if (image && /\.(svg|png|jpe?g|webp)$/i.test(image)) {
      const title = `${item.name}${sample ? ' · 12 帧试样，非正式素材' : snapshotKind ? ` · v1.16 ${snapshotKind}` : ''}`;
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
    const previewNote = item.type === '正式角色三视图' ? '' : item.actionCode === 'G2' && item.role === 'blue' && item.preview ? '蓝鸟 12 帧试样 · 点击放大 · 非正式素材' : snapshotKind ? `程序${snapshotKind} · 非正式素材` : preview && item.category === 'icon' ? '图标副本 · 非正式素材' : preview && ['character','scene','expression'].includes(item.category) ? '程序快照 · 非正式素材' : '';
    const heading = `<div class="resource-card-heading"><h3>${escapeHtml(item.name)}</h3><span class="resource-status status-${statusClass}">${escapeHtml(status)}</span>${changedIds.has(item.id) ? '<span class="resource-changed">本次有变化</span>' : ''}</div>`;
    return `<article class="resource-card ${preview ? 'has-preview' : 'compact-resource'}">${heading}${preview}${previewNote ? `<p class="preview-source-note">${escapeHtml(previewNote)}</p>` : ''}<details class="resource-details"><summary>查看详情</summary><div class="resource-card-top"><code>${escapeHtml(item.id)}</code><span>${escapeHtml(item.format || '')}</span></div>${item.source ? `<p class="resource-source"><b>来源：</b>${escapeHtml(item.source)}</p>` : ''}${note ? `<p class="resource-note">${escapeHtml(note)}</p>` : ''}${statusNote ? `<p class="resource-note">${escapeHtml(statusNote)}</p>` : ''}${itemNote ? `<p class="resource-note">${escapeHtml(itemNote)}</p>` : ''}${paramsMarkup(item)}</details></article>`;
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
    const actions = CHARACTER_ANIMATIONS.filter((action) => !action.reuse);
    const sourceCount = CHARACTER_ANIMATIONS.length * CHARACTER_ANIMATION_COLORS.length;
    const slotCount = actions.length * CHARACTER_ANIMATION_COLORS.length;
    const branches = groupedCards(items, '动画', [
      ...actions.map(({ code, name, scope, trigger }) => [code, `${code} · ${name}`, items.filter((item) => item.actionCode === code), `${scope}｜${trigger}`, true]),
      ...['对象与场景动效','过场','页内动效'].map((group) => [group, group, items.filter((item) => groupOf(item) === group), '', false])
    ], opened);
    return `<div class="action-overview"><p><b>角色动作 · 动画需求清单 v1.0：</b>${CHARACTER_ANIMATIONS.length} 个使用情境。原稿按四色合计 ${sourceCount}；T1（拳头／掉落方块砸中）复用 G5，不独立制作。按复用规则暂列 ${actions.length} 套动作设计、${slotCount} 个配色制作位，最终规模待确认。</p><p>四色共用动作设计，仅配色与配件不同；卡片数不是制作量。程序代表帧及蓝鸟试样不算正式素材。对象、场景、过场和页内动效另计。</p></div>${branches}`;
  };
  // 资源搜索包含动作编号与策划适用模式，也能用复用编号找到原动作。
  const animationTerms = new Map(CHARACTER_ANIMATIONS.filter((action) => !action.reuse).map((action) => [action.code, [action.scope, action.trigger, ...CHARACTER_ANIMATIONS.filter(({ reuse }) => reuse === action.code).flatMap(({ code, name, scope, trigger }) => [code, name, scope, trigger])].join(' ')]));
  const render = () => {
    const query = $('#resourceSearch').value.trim().toLowerCase();
    const status = $('#resourceStatus').value;
    const rows = RESOURCES.filter((item) => (activeCategory === 'all' || item.category === activeCategory) && (status === 'all' || statusOf(item) === status) && (!query || [item.id,item.name,item.format,item.role,item.roleName,groupOf(item),item.source,item.note,statusOf(item),item.type,animationTerms.get(item.actionCode)].join(' ').toLowerCase().includes(query)));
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
    const opened = (key) => query || (opensByDefault(activeCategory, key) ? !closedDefaultGroups.has(key) : openGroups.has(key)) ? ' open' : '';
    const grid = $('#resourceGrid');
    grid.innerHTML = [...groups].map(([parent, children]) => {
      const parentKey = JSON.stringify([activeView, parent]);
      const parentItems = [...children.values()].flat();
      if (activeView === 'type') {
        const category = parentItems[0]?.category;
        const content = category === 'animation' ? animationMarkup(parentItems, opened)
          : ['expression', 'accessory'].includes(category) ? appearanceMarkup(parentItems, category, opened)
          : ['audio', 'icon'].includes(category) && (children.size > 1 || !children.has(parent))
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
    if (opensByDefault(activeCategory, key)) {
      if (event.target.open) closedDefaultGroups.delete(key); else closedDefaultGroups.add(key);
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
