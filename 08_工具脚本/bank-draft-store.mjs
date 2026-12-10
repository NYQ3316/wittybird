import { randomUUID } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defaults, validateBankFiles } from './stage-game-bank.mjs';

const MAX_BANK = 8 * 1024 * 1024;
const MAX_IMAGE = 4 * 1024 * 1024;
const MAX_UPLOAD = 32 * 1024 * 1024;
const MAX_CHANGES = 16;
const MAX_GALLERY = 64 * 1024 * 1024;
const REVISION = /^[a-f0-9]{64}$/;
const IMAGE_ID = /^(stem|option|shared)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EXTENSIONS = new Set(['png', 'jpg', 'jpeg']);
const queues = new Map();

export class DraftStoreError extends Error {
  constructor(status, message, options) {
    super(message, options);
    this.name = 'DraftStoreError';
    this.status = status;
  }
}

function check(condition, status, message) {
  if (!condition) throw new DraftStoreError(status, message);
}

function validId(id) {
  return typeof id === 'string' && id.length <= 64 && IMAGE_ID.test(id);
}

function snapshotPaths(root) {
  return {
    bank: path.join(root, 'question-bank.json'),
    imageIndex: path.join(root, 'question-image-index.json'),
    imageRoot: path.join(root, 'images'),
  };
}

// 请求只允许携带受限的原始字节和规范化的图片 ID；不接受调用方提供路径。
function normalizeChange({ baseRevision, bank = null, uploads = [], deletions = [] }) {
  check(typeof baseRevision === 'string' && REVISION.test(baseRevision), 400, '草稿基线修订号无效');
  check(bank === null || Buffer.isBuffer(bank), 400, '题库必须是 JSON 文件的原始字节');
  check(bank === null || bank.length <= MAX_BANK, 413, '题库超过 8 MiB');
  check(Array.isArray(uploads) && Array.isArray(deletions), 400, '题图变更必须是数组');
  check(uploads.length + deletions.length <= MAX_CHANGES, 413, '单次最多变更 16 张题图');
  const touched = new Set();
  const mark = id => {
    check(validId(id), 400, '题图 ID 无效');
    check(!touched.has(id), 400, `题图 ID 在本次变更中重复：${id}`);
    touched.add(id);
  };
  let size = 0;
  const updated = uploads.map(entry => {
    const { id, extension, bytes } = entry ?? {};
    mark(id);
    check(EXTENSIONS.has(extension) && Buffer.isBuffer(bytes) && bytes.length > 0, 400, '题图需为 PNG/JPG 原始文件');
    check(bytes.length <= MAX_IMAGE, 413, `题图超过 4 MiB：${id}`);
    size += bytes.length;
    check(size <= MAX_UPLOAD, 413, '单次上传题图总大小超过 32 MiB');
    return { id, file: `${id.split('-')[0]}/${id}.${extension}`, bytes: Buffer.from(bytes) };
  });
  deletions.forEach(mark);
  return { baseRevision, bank: bank && Buffer.from(bank), updated, deletions: [...deletions] };
}

// 私有持久盘上的单进程存储。上层必须鉴权；不得作为静态文件目录或多进程共享写目录。
export function createDraftStore({ root, seed = defaults } = {}) {
  if (!root) throw new TypeError('必须指定私有草稿目录');
  const storage = path.resolve(root);
  const snapshots = path.join(storage, 'snapshots');
  const head = path.join(storage, 'HEAD');
  const schema = seed.schema ?? defaults.schema;

  // 同一进程的多个实例也共用队列，基线判断与指针替换不能交叉执行。
  const locked = operation => {
    const result = (queues.get(storage) ?? Promise.resolve()).then(operation);
    const next = result.catch(() => {});
    queues.set(storage, next);
    void next.then(() => { if (queues.get(storage) === next) queues.delete(storage); });
    return result;
  };

  async function writeCandidate({ bank, images }, userChange) {
    check(bank.length <= MAX_BANK, 413, '题库超过 8 MiB');
    check([...images.values()].reduce((size, item) => size + item.bytes.length, 0) <= MAX_GALLERY, 413, '图库总大小超过 64 MiB');
    const temporary = await mkdtemp(path.join(storage, '.snapshot-'));
    const files = snapshotPaths(temporary);
    try {
      await mkdir(files.imageRoot);
      const assets = [...images].map(([id, { file }]) => ({ id, file })).sort((a, b) => a.id < b.id ? -1 : 1);
      await writeFile(files.bank, bank, { mode: 0o600 });
      await writeFile(files.imageIndex, JSON.stringify({ schemaVersion: 1, assets }) + '\n', { mode: 0o600 });
      for (const { file, bytes } of images.values()) {
        const destination = path.join(files.imageRoot, file);
        await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
        await writeFile(destination, bytes, { flag: 'wx', mode: 0o600 });
      }
      let summary;
      try { ({ summary } = await validateBankFiles({ ...files, schema })); }
      catch (cause) {
        // 仅把校验器自有的题目与图号信息传给已鉴权界面；不返回内部路径或异常堆栈。
        const safe = /^(?:题库 Schema 校验失败：|题库语义校验失败：|题库版本日期无效：)/.test(cause.message);
        const image = /^题图无法完整解码：([a-z0-9-]+) → /.exec(cause.message)?.[1];
        if (userChange && !cause.code) throw new DraftStoreError(422, safe ? cause.message : image ? `题图无法完整解码：${image}` : '草稿未通过题库或题图校验', { cause });
        throw cause;
      }
      await writeFile(path.join(temporary, 'summary.json'), JSON.stringify(summary) + '\n', { mode: 0o600 });
      const target = path.join(snapshots, summary.revision);
      const previous = await lstat(target).catch(error => { if (error.code !== 'ENOENT') throw error; });
      if (previous) {
        check(previous.isDirectory(), 500, '共享草稿快照目录异常');
        const existing = await validateBankFiles({ ...snapshotPaths(target), schema });
        check(existing.summary.revision === summary.revision, 500, '共享草稿快照内容与修订不符');
      } else await rename(temporary, target);
      const marker = `${head}.${randomUUID()}.tmp`;
      try {
        await writeFile(marker, summary.revision + '\n', { flag: 'wx', mode: 0o600 });
        await rename(marker, head);
      } finally { await rm(marker, { force: true }); }
      return summary;
    } finally { await rm(temporary, { recursive: true, force: true }); }
  }

  async function getSnapshot(revision) {
    check(typeof revision === 'string' && REVISION.test(revision), 400, '草稿修订号无效');
    const directory = path.join(snapshots, revision);
    const existing = await lstat(directory).catch(error => { if (error.code !== 'ENOENT') throw error; });
    check(existing, 404, '草稿快照不存在');
    check(existing.isDirectory(), 500, '共享草稿快照目录异常');
    const summary = JSON.parse(await readFile(path.join(directory, 'summary.json'), 'utf8'));
    check(summary.revision === revision, 500, '共享草稿摘要与修订不符');
    return { ...snapshotPaths(directory), summary };
  }

  async function readHead() {
    const revision = await readFile(head, 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error; });
    if (revision !== undefined) {
      const id = revision.trim();
      check(REVISION.test(id), 500, '共享草稿指针无效，未重置草稿');
      return (await getSnapshot(id)).summary;
    }
    // 仅首次初始化。保留正式 JSON 的字节，不重新格式化致使初始修订变化。
    await mkdir(snapshots, { recursive: true, mode: 0o700 });
    // 如果曾成功写入快照但 HEAD 丢失，不能静默回退到正式种子。
    check((await readdir(snapshots)).length === 0, 500, '共享草稿指针丢失，未重置草稿');
    const { images } = await validateBankFiles({ ...seed, schema });
    return writeCandidate({ bank: await readFile(seed.bank), images }, false);
  }

  async function save(change) {
    const { baseRevision, bank, updated, deletions } = normalizeChange(change);
    return locked(async () => {
      const current = await readHead();
      check(current.revision === baseRevision, 409, '共享草稿已更新，请重新读取后保存');
      if (bank === null && !updated.length && !deletions.length) return current;
      const snapshot = await getSnapshot(current.revision);
      const { images, summary } = await validateBankFiles({ ...snapshot, schema });
      check(summary.revision === baseRevision, 500, '共享草稿内容与基线修订不符');
      for (const id of deletions) check(images.delete(id), 422, `待删除题图不存在：${id}`);
      for (const { id, file, bytes } of updated) images.set(id, { file, bytes });
      // 引用检查使用同时替换后的 JSON；只有完整候选通过门禁才替换共享指针。
      return writeCandidate({ bank: bank ?? await readFile(snapshot.bank), images }, true);
    });
  }

  return { getHead: () => locked(readHead), getSnapshot, save };
}
