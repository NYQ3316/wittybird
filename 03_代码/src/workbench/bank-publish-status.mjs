/* 发布标记只能来自原站游戏，不采信按钮回执或 Actions 成功。 */
const REVISION = /^[a-f0-9]{64}$/;

export function isBankRevision(value) {
  return typeof value === 'string' && REVISION.test(value);
}

export function bankPublishStatus({ summary, live }) {
  if (!isBankRevision(summary) || !isBankRevision(live)) return '待核实';
  return summary === live ? '已发布' : '未发布';
}

export function bankRevisionFromHtml(html) {
  // 只核对游戏 head 内固定格式的发布标记，不解析或加载题面资源。
  if (typeof html !== 'string') return null;
  const prefix = html.slice(0, 65536).replace(/<!--[\s\S]*?(?:-->|$)|<(script|style|template|title|noscript)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const head = /<head(?:\s[^>]*)?>([\s\S]*?)<\/head\s*>/i.exec(prefix)?.[1];
  if (head === undefined) return null;
  const found = [...head.matchAll(/<meta name="wittybird-bank-revision" content="([a-f0-9]{64})"\s*\/?\s*>/g)];
  return found.length === 1 ? found[0][1] : null;
}
