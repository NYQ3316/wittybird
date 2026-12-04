/* 发布标记只能来自原站游戏，不采信按钮回执或 Actions 成功。 */
const REVISION = /^[a-f0-9]{64}$/;

export function isBankRevision(value) {
  return typeof value === 'string' && REVISION.test(value);
}

export function bankPublishStatus({ draft, live, dirty = false, writing = false, conflict = false }) {
  // 有上传、删除或替换动作后立刻显示未发布，不等待网络写入完成。
  if (dirty || writing || conflict) return '未发布';
  if (!isBankRevision(draft) || !isBankRevision(live)) return '待核实';
  return draft === live ? '已发布' : '未发布';
}

export function bankRevisionFromHtml(html) {
  // 只核对游戏 head 内固定格式的发布标记，不解析或加载题面资源。
  if (typeof html !== 'string') return null;
  const prefix = html.slice(0, 65536).replace(/<!--[\s\S]*?(?:-->|$)/g, '');
  const head = /<head(?:\s[^>]*)?>([\s\S]*?)<\/head\s*>/i.exec(prefix)?.[1];
  if (head === undefined) return null;
  const active = head.replace(/<(script|style|template|title|noscript)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>/gi, '');
  const found = [...active.matchAll(/<meta name="wittybird-bank-revision" content="([a-f0-9]{64})"\s*\/?\s*>/g)];
  return found.length === 1 ? found[0][1] : null;
}
