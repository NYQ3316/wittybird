/* 读取同次构建的摘要和原站游戏标记，不请求题库正文，也不写入数据。 */
import { bankPublishStatus, bankRevisionFromHtml, isBankRevision } from './bank-publish-status.mjs';

const HEAD_LIMIT = 64 * 1024;
const SUMMARY_LIMIT = 2 * 1024 * 1024;
const GROUPS = { stem: 'Stem', option: 'Option', shared: 'Shared' };
const ASSET_ID = /^(stem|option|shared)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const positive = value => Number.isSafeInteger(value) && value > 0;
const count = value => Number.isSafeInteger(value) && value >= 0;

export function validateSummary(summary) {
  if (summary?.schemaVersion !== 1 || typeof summary.bankVersion !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}\.[1-9]\d*$/.test(summary.bankVersion) ||
      !isBankRevision(summary.revision) || !positive(summary.questionCount) ||
      !Array.isArray(summary.images) || summary.images.length !== summary.imageCount) {
    throw new Error('正式题库摘要格式不符');
  }
  const seen = new Set();
  const grouped = { stem: [], option: [], shared: [] };
  for (const image of summary.images) {
    const group = typeof image?.id === 'string' && ASSET_ID.exec(image.id)?.[1];
    const uses = image?.uses;
    // 用途由索引 ID 决定；目前没被引用的正式素材仍属于其登记的用途组。
    if (!group || seen.has(image.id) || !isBankRevision(image.sha256) ||
        !['png', 'jpg', 'jpeg'].some(ext => image.path === `./question-bank/runtime/${group}/${image.id}.${ext}`) ||
        !count(uses?.stem) || !count(uses.optionCorrect) || !count(uses.optionWrong) ||
        (group === 'option' && uses.stem > 0) || (group === 'stem' && (uses.optionCorrect > 0 || uses.optionWrong > 0))) {
      throw new Error('正式题图摘要格式不符');
    }
    seen.add(image.id);
    grouped[group].push(image);
  }
  if (!Object.keys(GROUPS).every(group => grouped[group].length === summary.imageCounts?.[group])) {
    throw new Error('正式题图数量不符');
  }
  return grouped;
}

// 逐块扫描固定模板的实际 head，不把 script、style 或注释里的 </head> 当成终止。
async function readPrefix(response, limit, stop) {
  if (!response.ok || !response.body) throw new Error('发布数据不可用');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let length = 0;
  let text = '';
  try {
    while (length < limit) {
      const { done, value } = await reader.read();
      if (done) return stop ? null : text + decoder.decode();
      const part = value.subarray(0, limit - length);
      length += part.byteLength;
      text += decoder.decode(part, { stream: true });
      if (stop) {
        const end = stop(text);
        if (end !== -1) return text.slice(0, end);
      }
    }
    throw new Error('发布数据超过核验上限');
  } finally {
    // 取消下载余下游戏 HTML；即使服务端已发完，也不解析内嵌正文。
    void reader.cancel().catch(() => {});
  }
}

export async function readHeadRevision(response) {
  const endOfHead = text => {
    const tokens = /<!--[\s\S]*?-->|<(script|style|title|template|noscript)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>|<\/head\s*>|<!--[\s\S]*$|<(?:script|style|title|template|noscript)(?=[\s>])[\s\S]*$/gi;
    for (const token of text.matchAll(tokens)) {
      if (/^<\/head\s*>$/i.test(token[0])) return token.index + token[0].length;
    }
    return -1;
  };
  const head = await readPrefix(response, HEAD_LIMIT, endOfHead);
  return bankRevisionFromHtml(head);
}

async function fetchWithTimeout(url, consume) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), cache: 'no-store', redirect: 'error', credentials: 'same-origin' });
  return consume(response);
}

const el = id => document.getElementById(id);
const setText = (id, value) => { el(id).textContent = value; };
const format = new Intl.NumberFormat('zh-CN');
let reading = false;

function renderGallery(grouped) {
  el('bankGallery').hidden = !grouped;
  for (const [group, suffix] of Object.entries(GROUPS)) {
    const images = grouped?.[group] ?? [];
    setText(`bank${suffix}Count`, `${images.length} 张`);
    el(`bank${suffix}Empty`).hidden = images.length > 0;
    el(`bank${suffix}Images`).replaceChildren(...images.map(image => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      const img = document.createElement('img');
      link.href = new URL(image.path, location.href).href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      img.src = link.href;
      img.alt = '';
      img.loading = 'lazy';
      link.append(img, image.id);
      li.append(link);
      return li;
    }));
  }
}

async function refresh() {
  if (reading) return;
  reading = true;
  el('bankRefresh').disabled = true;
  setText('bankHomeStatus', '核验中');
  setText('bankPanelStatus', '核验中');
  setText('bankManagerMessage', '正在核对发布摘要与原站游戏。');
  try {
    const [candidate, live] = await Promise.allSettled([
      fetchWithTimeout('./bank-summary.json', async response => {
        const summary = JSON.parse(await readPrefix(response, SUMMARY_LIMIT));
        return { summary, grouped: validateSummary(summary) };
      }),
      fetchWithTimeout('../index.html', readHeadRevision),
    ]);
    const { summary, grouped } = candidate.status === 'fulfilled' ? candidate.value : {};
    const status = bankPublishStatus({ summary: summary?.revision, live: live.status === 'fulfilled' ? live.value : null });
    const version = summary?.bankVersion ?? '—';
    const questions = summary ? `${format.format(summary.questionCount)} 题` : '—';
    for (const [id, value] of Object.entries({ bankHomeStatus: status, bankPanelStatus: status,
      bankHomeVersion: version, bankLiveVersion: version, bankHomeCount: questions, bankQuestionCount: questions,
      gameVersion: status === '已发布' ? `v${PROJECT_META.gameVersion}` : '待确认' })) {
      setText(id, value);
    }
    renderGallery(grouped);
    setText('bankManagerMessage', status === '已发布' ? '题库摘要与原站游戏的修订一致。' : status === '未发布' ?
      '此摘要与原站游戏修订不同；确认生效前不标记已发布。' : '暂不能确认原站游戏与摘要一致，可以重新核验。');
  } finally {
    reading = false;
    el('bankRefresh').disabled = false;
  }
}

// 首页卡片由工作台的 DOMContentLoaded 回调生成，完成后再绑定。
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
  el('bankRefresh').addEventListener('click', refresh);
  void refresh();
});
