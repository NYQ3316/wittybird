import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DraftStoreError } from './bank-draft-store.mjs';

const REVISION = /^[a-f0-9]{64}$/;
const ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const REMOTE_ID = /^[1-9]\d{0,19}$/;
const TERMINAL = new Set(['succeeded', 'failed', 'cancelled']);
const REMOTE = new Set(['queued', 'running', ...TERMINAL]);
const ACTIVE = new Set(['dispatching', 'uncertain', 'queued', 'running']);
const locks = new Map();
const isRevision = value => typeof value === 'string' && REVISION.test(value);
const isRunId = value => typeof value === 'string' && REMOTE_ID.test(value);

// 每次从磁盘读写，保证同一进程内同路径的实例不会各自维护过期队列。
export function createBankPublications({ root, store, dispatch, inspect }) {
  if (!root || !store || typeof dispatch !== 'function' || typeof inspect !== 'function') throw new TypeError('缺少发布配置');
  const dir = path.resolve(root);
  const file = path.join(dir, 'publications.json');
  function serial(operation) {
    const result = (locks.get(file) ?? Promise.resolve()).then(operation);
    const next = result.catch(() => {});
    locks.set(file, next);
    void next.then(() => { if (locks.get(file) === next) locks.delete(file); });
    return result;
  }
  function view(item) {
    return item && { id: item.id, revision: item.revision, status: item.status };
  }
  async function save(rows) {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const temp = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, JSON.stringify({ version: 1, rows }) + '\n', { flag: 'wx', mode: 0o600 });
      await rename(temp, file);
    } finally { await rm(temp, { force: true }); }
  }
  async function read() {
    const raw = await readFile(file, 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error; });
    if (raw === undefined) return [];
    const { version, rows } = JSON.parse(raw);
    const valid = version === 1 && Array.isArray(rows) && rows.every(row => typeof row?.id === 'string' && ID.test(row.id) && isRevision(row.revision) &&
      (ACTIVE.has(row.status) || TERMINAL.has(row.status)) &&
      (['dispatching', 'uncertain'].includes(row.status) ? row.runId === undefined : isRunId(row.runId))) &&
      new Set(rows.map(row => row.id)).size === rows.length && rows.filter(row => ACTIVE.has(row.status)).length <= 1;
    if (!valid) throw new DraftStoreError(500, '发布记录损坏，未重置记录');
    const first = rows.find(row => row.status === 'dispatching');
    if (first) { first.status = 'uncertain'; await save(rows); }
    return rows;
  }
  // 状态读取失败不等于任务失败，保留已有状态并继续阻止后续发布抢占。
  async function sync(rows, item) {
    if (!item || !['queued', 'running'].includes(item.status)) return;
    let state;
    try { state = await inspect({ id: item.id, runId: item.runId, revision: item.revision }); }
    catch { return; }
    if (state?.revision !== item.revision || state.id !== item.id || state.runId !== item.runId || !REMOTE.has(state.status)) return;
    if (state.status === item.status || (item.status === 'running' && state.status === 'queued')) return;
    item.status = state.status;
    await save(rows);
  }
  async function publish(revision) {
    return serial(async () => {
      if (!isRevision(revision)) throw new DraftStoreError(400, '发布修订无效');
      const rows = await read();
      const active = rows.find(row => ACTIVE.has(row.status));
      await sync(rows, active);
      if (active && ACTIVE.has(active.status)) {
        if (active.revision === revision) return view(active);
        throw new DraftStoreError(423, '上一项发布尚未结束，请先核实任务状态');
      }
      if ((await store.getHead()).revision !== revision) throw new DraftStoreError(409, '共享草稿已更新，请重新读取后发布');
      const snapshot = await store.getSnapshot(revision);
      if (snapshot.summary.revision !== revision) throw new DraftStoreError(500, '发布快照与修订不符');
      const item = { id: randomUUID(), revision, status: 'dispatching' };
      rows.push(item);
      await save(rows);
      // 远端调用前持久化标记，若请求未拿到可靠回执，不自动重发也不接受新任务。
      let runId;
      try { ({ runId } = await dispatch({ id: item.id, revision, snapshot })); } catch { /* 调度回执不明确 */ }
      if (typeof runId === 'string' && REMOTE_ID.test(runId) && !rows.some(row => row.runId === runId)) {
        item.runId = runId; item.status = 'queued';
      } else item.status = 'uncertain';
      await save(rows);
      return view(item);
    });
  }
  return {
    publish,
    active: () => serial(async () => {
      const rows = await read(), item = rows.find(row => ACTIVE.has(row.status));
      await sync(rows, item);
      return item && ACTIVE.has(item.status) ? view(item) : null;
    }),
    get: id => serial(async () => {
      const rows = await read(), item = rows.find(row => row.id === id);
      if (!item) throw new DraftStoreError(404, '发布任务不存在');
      await sync(rows, item);
      return view(item);
    }),
  };
}
