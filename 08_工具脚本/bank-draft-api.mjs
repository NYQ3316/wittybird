import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DraftStoreError } from './bank-draft-store.mjs';

const MiB = 1024 * 1024;
const MAX_BODY = 41 * MiB;
const REVISION = /^[a-f0-9]{64}$/;
const IMAGE = /^(stem|option|shared)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EXTENSION = /^(?:png|jpe?g)$/;
const JOB = /^[a-f0-9-]{36}$/;

function requireValue(condition, status, message) {
  if (!condition) throw new DraftStoreError(status, message);
}

// 先验证声明大小，再按实际收到的字节计量；不依赖客户端提供的长度。
async function readBody(req, max) {
  const length = req.headers['content-length'];
  requireValue(length === undefined || (/^\d+$/.test(length) && Number(length) <= max), 413, '文件总大小超限');
  const parts = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    requireValue(size <= max, 413, '文件总大小超限');
    parts.push(chunk);
  }
  return Buffer.concat(parts, size);
}

async function readSave(req) {
  const baseRevision = req.headers['x-base-revision'];
  requireValue(REVISION.test(baseRevision ?? ''), 400, '草稿基线修订无效');
  const type = req.headers['content-type'] ?? '';
  requireValue(/^multipart\/form-data;\s*boundary=(?:"[\w-]{1,70}"|[\w-]{1,70})$/i.test(type), 415, '请选择题库或图片文件');
  const body = await readBody(req, MAX_BODY);
  let form;
  try { form = await new Response(body, { headers: { 'content-type': type } }).formData(); }
  catch { throw new DraftStoreError(400, '无法读取提交的文件'); }
  let bank = null, deletions;
  const uploads = [];
  let size = 0;
  for (const [field, value] of form) {
    if (field === 'bank' && bank === null && value instanceof File) {
      requireValue(value.size > 0 && value.size <= 8 * MiB && /\.json$/i.test(value.name), 422, '题库须为不超过 8 MiB 的 JSON 文件');
      bank = Buffer.from(await value.arrayBuffer());
    } else if (field === 'deletions' && deletions === undefined && typeof value === 'string') {
      requireValue(value.length <= 1200, 400, '题图删除清单无效');
      try { deletions = JSON.parse(value); } catch { throw new DraftStoreError(400, '题图删除清单无效'); }
      requireValue(Array.isArray(deletions), 400, '题图删除清单无效');
    } else if (field === 'upload' && value instanceof File) {
      const at = value.name.lastIndexOf('.');
      const id = value.name.slice(0, at), extension = value.name.slice(at + 1).toLowerCase();
      requireValue(at > 0 && id.length <= 64 && IMAGE.test(id) && EXTENSION.test(extension), 400, '题图文件名不符合规范');
      size += value.size;
      requireValue(uploads.length < 16 && value.size <= 4 * MiB && size <= 32 * MiB, 413, '题图数量或容量超限');
      uploads.push({ id, extension, bytes: Buffer.from(await value.arrayBuffer()) });
    } else throw new DraftStoreError(400, '提交含未知或重复字段');
  }
  return { baseRevision, bank, uploads, deletions };
}

async function readImage(store, revision, id) {
  const snapshot = await store.getSnapshot(revision);
  const { assets } = JSON.parse(await readFile(snapshot.imageIndex, 'utf8'));
  const file = assets.find(item => item.id === id)?.file;
  requireValue(file, 404, '题图不存在');
  const extension = path.posix.extname(file).slice(1);
  requireValue(EXTENSION.test(extension) && file === `${id.split('-')[0]}/${id}.${extension}`, 500, '题图索引异常');
  return { bytes: await readFile(path.join(snapshot.imageRoot, file)), mime: extension === 'png' ? 'image/png' : 'image/jpeg' };
}

// 仅返回预览所需信息。草稿不是公共资源，也不提供逐题查询。
function clientSummary(summary, active = null) {
  const { revision, bankVersion, questionCount } = summary;
  return { revision, bankVersion, questionCount, images: summary.images.map(({ id, sha256, uses }) => ({ id, sha256, uses })), active };
}

// 工作台的保存、读取和发布都走同一授权；HTTP 组件不能用 CORS 冒充身份认证。
export function createBankApi({ store, authenticate, origin, publications }) {
  if (!origin || new URL(origin).origin !== origin || typeof authenticate !== 'function' || !publications || !store) throw new TypeError('题库接口配置不完整');
  let saves = 0;
  return async function handleBankApi(req, res) {
    const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', vary: 'Origin' };
    const json = (status, value) => {
      res.writeHead(status, { ...headers, 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(value));
    };
    if (req.headers.origin && req.headers.origin !== origin) return json(403, { error: '工作台来源不受信任' });
    if (req.headers.origin === origin) headers['access-control-allow-origin'] = origin;
    if (req.method === 'OPTIONS') {
      if (req.headers.origin !== origin || !['GET', 'POST'].includes(req.headers['access-control-request-method'])) return json(403, { error: '不允许此跨站请求' });
      res.writeHead(204, { ...headers, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'Authorization, Content-Type, X-Base-Revision' });
      return res.end();
    }
    try {
      requireValue(await authenticate(req), 401, '请登录有题库管理权限的工作台账号');
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/api/bank/draft') return json(200, clientSummary(await store.getHead(), await publications.active()));
      if (req.method === 'POST' && url.pathname === '/api/bank/draft') {
        requireValue(saves < 2, 429, '正在保存其他草稿，请稍后重试');
        saves++;
        try {
          const change = await readSave(req);
          const active = await publications.active();
          return json(200, clientSummary(await store.save(change), active));
        } finally { saves--; }
      }
      if (req.method === 'GET' && url.pathname.startsWith('/api/bank/images/')) {
        const [revision, id, ...extra] = url.pathname.slice('/api/bank/images/'.length).split('/');
        requireValue(REVISION.test(revision) && id?.length <= 64 && IMAGE.test(id) && !extra.length, 404, '题图不存在');
        const { bytes, mime } = await readImage(store, revision, id);
        res.writeHead(200, { ...headers, 'content-type': mime, 'content-length': bytes.length });
        return res.end(bytes);
      }
      if (req.method === 'POST' && url.pathname === '/api/bank/publications') {
        let body;
        try { body = JSON.parse(await readBody(req, 1024)); }
        catch (error) { if (error instanceof DraftStoreError) throw error; throw new DraftStoreError(400, '发布请求无效'); }
        requireValue(typeof body?.revision === 'string' && REVISION.test(body.revision), 400, '发布修订无效');
        return json(202, await publications.publish(body.revision));
      }
      if (req.method === 'GET' && url.pathname.startsWith('/api/bank/publications/')) {
        const id = url.pathname.slice('/api/bank/publications/'.length);
        requireValue(JOB.test(id), 404, '发布任务不存在');
        return json(200, await publications.get(id));
      }
      return json(404, { error: '接口不存在' });
    } catch (error) {
      if (res.destroyed || res.headersSent) return;
      const status = error instanceof DraftStoreError ? error.status : 500;
      if (status === 413 || status === 429 || status === 401 || status === 415) res.setHeader('connection', 'close');
      return json(status, { error: status >= 500 ? '服务暂不可用，请稍后重试' : error.message });
    }
  };
}
