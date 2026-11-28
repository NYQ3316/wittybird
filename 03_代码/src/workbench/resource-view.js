/* 分类资源清单，并提供可读的图标、音频和游戏页面预览。 */
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  let activeCategory = 'all';
  const escapeHtml = (value) => String(value).replace(/[&<>\'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const render = () => {
    const query = $('#resourceSearch').value.trim().toLowerCase();
    const rows = RESOURCES.filter((item) => (activeCategory === 'all' || item.category === activeCategory) && (!query || [item.id,item.name,item.source,item.format].join(' ').toLowerCase().includes(query)));
    $('#resourceCount').textContent = RESOURCES.length;
    $('#resourceEmpty').hidden = rows.length > 0;
    $('#resourceGrid').innerHTML = rows.map((item) => {
      const preview = item.preview && ['icon','character','scene','ui'].includes(item.category) && /\.(svg|png)$/i.test(item.preview)
        ? `<div class="resource-preview ${item.category}-preview"><img src="${escapeHtml(item.preview)}" alt="${escapeHtml(item.name)}"></div>`
        : item.preview && item.category === 'audio'
          ? `<div class="resource-preview audio-preview"><span>♫</span><audio controls preload="none" src="${escapeHtml(item.preview)}"></audio></div>`
          : `<div class="resource-preview placeholder-preview"><span>暂无独立预览</span><small>${escapeHtml(item.format || '代码内资源')} · 请在游戏中查看</small></div>`;
      const openLink = item.category === 'icon' || item.category === 'audio'
        ? `<a class="resource-open" href="${escapeHtml(item.path)}" target="_blank" rel="noopener">查看文件 ↗</a>`
        : `<a class="resource-open" href="../index.html" target="_blank" rel="noopener">在游戏中查看 ↗</a>`;
      const note = item.category === 'character' && item.preview && /\.png$/i.test(item.preview) ? '<p>游戏角色绘制快照；当前角色仍由游戏代码绘制。</p>' : ['scene','ui'].includes(item.category) && item.preview && /\.png$/i.test(item.preview) ? '<p>游戏运行截图/绘制快照；当前表现仍以游戏代码为准。</p>' : '';
      const archive = item.archivePath ? `<code class="resource-archive" title="规范归档路径">归档：${escapeHtml(item.archivePath)}</code>` : '';
      return `<article class="resource-card"><div class="resource-card-top"><code>${escapeHtml(item.id)}</code><span>${escapeHtml(item.format || '')}</span></div>${preview}<h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.source)}</p>${note}<div class="resource-card-foot"><code title="运行或查看路径">${escapeHtml(item.path)}</code>${archive}${openLink}</div></article>`;
    }).join('');
  };
  const categories = [{id:'all',name:'全部资源'},...RESOURCE_CATEGORIES.map(({id,name})=>({id,name}))];
  $('#resourceTabs').innerHTML = categories.map((item) => `<button type="button" class="resource-tab ${item.id === activeCategory ? 'selected' : ''}" data-category="${escapeHtml(item.id)}">${escapeHtml(item.name)} <b>${item.id === 'all' ? RESOURCES.length : RESOURCES.filter((resource)=>resource.category===item.id).length}</b></button>`).join('');
  $('#resourceTabs').addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    activeCategory = button.dataset.category;
    $('#resourceTabs').querySelectorAll('.resource-tab').forEach((tab) => tab.classList.toggle('selected', tab === button));
    render();
  });
  $('#resourceSearch').addEventListener('input', render);
  render();
})();
