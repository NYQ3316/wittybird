const REVISION = /^[a-f0-9]{64}$/;
const IMAGE_ID = /^(stem|option|shared)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TIMEOUT = 45_000;

// 原站只使用短期工作台会话，不接触 GitHub 凭据，也不把会话附到 URL。
export function createBankAdapter({ endpoint, getSession, fetcher = globalThis.fetch } = {}) {
  const base = new URL(endpoint);
  const local = base.protocol === 'http:' && ['127.0.0.1', '[::1]', 'localhost'].includes(base.hostname);
  if ((!local && base.protocol !== 'https:') || base.username || base.password || base.pathname !== '/' || base.search || base.hash || typeof getSession !== 'function') {
    throw new TypeError('题库服务配置无效');
  }
  async function request(path, options = {}) {
    const token = await getSession();
    if (!token) throw Object.assign(new Error('请登录有题库管理权限的工作台账号'), { status: 401 });
    const response = await fetcher(new URL('/api/bank' + path, base), {
      ...options, credentials: 'omit', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { ...options.headers, Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const details = await response.json().catch(() => null);
      throw Object.assign(new Error(details?.error ?? `题库请求失败（${response.status}）`), { status: response.status });
    }
    return response;
  }
  return {
    read: async () => (await request('/draft')).json(),
    async save({ baseRevision, bank, uploads, deletions }) {
      const body = new FormData();
      if (bank) body.append('bank', bank, 'question-bank.json');
      body.append('deletions', JSON.stringify(deletions));
      for (const { id, file } of uploads) {
        const extension = /\.(png|jpe?g)$/i.exec(file.name)?.[1].toLowerCase();
        if (!extension || !IMAGE_ID.test(id)) throw new TypeError('题图文件名无效');
        body.append('upload', file, `${id}.${extension}`);
      }
      return (await request('/draft', { method: 'POST', body, headers: { 'X-Base-Revision': baseRevision } })).json();
    },
    async image({ revision, id }) {
      if (!REVISION.test(revision) || !IMAGE_ID.test(id)) throw new TypeError('题图预览参数无效');
      return (await request(`/images/${revision}/${id}`)).blob();
    },
    async publish({ revision }) {
      return (await request('/publications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision }) })).json();
    },
    publishStatus: async ({ id }) => (await request(`/publications/${encodeURIComponent(id)}`)).json(),
  };
}
