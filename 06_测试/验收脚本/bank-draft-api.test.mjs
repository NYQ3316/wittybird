import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { createDraftStore } from '../../08_工具脚本/bank-draft-store.mjs';
import { createBankPublications } from '../../08_工具脚本/bank-publications.mjs';
import { createBankApi } from '../../08_工具脚本/bank-draft-api.mjs';
import { createBankAdapter } from '../../03_代码/src/workbench/bank-api-adapter.mjs';
import { defaults } from '../../08_工具脚本/stage-game-bank.mjs';

const origin = 'https://nyq3316.github.io';
const jsonBytes = await readFile(defaults.bank);
// 题数随正式题库版本变化，断言从题库字节动态解析，避免硬编码随每次更新失效。
const expectedQuestionCount = JSON.parse(jsonBytes.toString('utf8')).questions.length;
const picture = await sharp({create:{width:2,height:2,channels:3,background:'#68a8f9'}}).png().toBuffer();
const imageId = 'stem-http-test';

// 只监听回环地址；每项按真实 HTTP、正式题库和真实 PNG 核对，并关闭端口和草稿目录。
async function fixture(t, overrides = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'witty-bank-api-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const store = createDraftStore({ root });
  const dispatched = [];
  const remote = { status: 'running' };
  const open = () => createBankPublications({
    root, store,
    dispatch: async ({ id, revision }) => { dispatched.push({ id, revision }); return { runId: String(dispatched.length) }; },
    inspect: async job => ({ ...job, ...remote }),
    ...overrides,
  });
  const publications = open();
  const server = createServer(createBankApi({
    store, publications, origin,
    authenticate: req => ['Bearer test-first', 'Bearer test-second'].includes(req.headers.authorization),
  }));
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}/api/bank`;
  const request = (endpoint, { session = 'test-first', headers = {}, ...options } = {}) => fetch(base + endpoint, {
    ...options, headers: { Origin: origin, ...(session ? { Authorization: `Bearer ${session}` } : {}), ...headers },
  });
  async function save(revision, { json, image, deletions = [], ...options } = {}) {
    const form = new FormData();
    if (json) form.set('bank', new Blob([json], { type:'application/json' }), 'question-bank.json');
    if (image) form.append('upload', new Blob([image], { type:'image/png' }), imageId + '.png');
    form.set('deletions', JSON.stringify(deletions));
    return request('/draft', { ...options, method: 'POST', headers: { 'X-Base-Revision': revision }, body: form });
  }
  const adapter = session => createBankAdapter({ endpoint: new URL(base).origin, getSession: () => session, fetcher: (url, options) => fetch(url, { ...options, headers: { ...options.headers, Origin: origin } }) });
  return { root, open, store, publications, request, save, dispatched, remote, adapter };
}

await test('两个独立授权会话读同一草稿；JSON 原始字节和私有题图保留，保存不触发发布', async t => {
  const { request, save, store, dispatched, adapter } = await fixture(t);
  const first = adapter('test-first');
  const second = adapter('test-second');
  const before = await first.read();
  const bytes = Buffer.concat([jsonBytes, Buffer.from('\n ')]);
  const saved = await first.save({ baseRevision: before.revision, bank: new Blob([bytes]), uploads: [{ id: imageId, file: new File([picture], `${imageId}.png`, { type: 'image/png' }) }], deletions: [] });
  assert.notEqual(saved.revision, before.revision);
  assert.equal(saved.questionCount, expectedQuestionCount);
  assert.equal(saved.active, null);
  assert.deepEqual(await second.read(), saved);
  assert.deepEqual(await readFile((await store.getSnapshot(saved.revision)).bank), bytes);
  const image = await second.image({ revision: saved.revision, id: imageId });
  assert.equal(image.type, 'image/png');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), picture);
  await assert.rejects(adapter('invalid').read(), { status: 401 });
  await assert.rejects(second.save({ baseRevision: before.revision, bank: null, uploads: [], deletions: [] }), { status: 409 });
  assert.equal((await request(`/images/${saved.revision}/${imageId}`, { session: null })).status, 401);
  assert.equal((await request('/draft', { session: null })).headers.get('access-control-allow-origin'), origin);
  assert.equal((await request('/draft', { headers: { Origin: 'https://other.invalid' } })).status, 403);
  assert.equal((await request('/draft', { session: null })).status, 401);
  assert.equal((await save(saved.revision, { image: picture, session: null })).status, 401);
  assert.equal((await request('/publications', { session: null, method: 'POST', body: JSON.stringify({revision:saved.revision}) })).status, 401);
  assert.equal(dispatched.length, 0);
});

await test('允许精确来源的预检；过期基线、坏图、被引用图不能改共享草稿', async t => {
  const { request, save } = await fixture(t);
  const preflight = await request('/draft', { session: null, method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST' } });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-headers'), /X-Base-Revision/i);
  const before = await (await request('/draft')).json();
  assert.equal((await save('e'.repeat(64), { image: picture })).status, 409);
  assert.equal((await save(before.revision, { json: Buffer.from('{') })).status, 422);
  assert.equal((await save(before.revision, { image: picture.subarray(0, -1) })).status, 422);
  assert.equal((await save(before.revision, { deletions: [before.images[0].id] })).status, 422);
  assert.equal((await request('/draft', { method: 'POST', headers: { 'X-Base-Revision': before.revision, 'Content-Type':'multipart/form-data; boundary=test' }, body: 'not multipart' })).status, 400);
  const requests = await Promise.all([save(before.revision, { image: picture }), save(before.revision, { json: Buffer.concat([jsonBytes, Buffer.from('\n ')]) })]);
  assert.deepEqual(requests.map(r => r.status).sort(), [200, 409]);
});

await test('发布任务绑定指定修订、跨实例读取，忽略不匹配的远端回执且不重复发起', async t => {
  const { request, save, open, dispatched, remote } = await fixture(t);
  const before = await (await request('/draft')).json();
  const start = () => request('/publications', { method: 'POST', body: JSON.stringify({ revision: before.revision }) });
  const replies = await Promise.all([start(), start()]);
  assert.deepEqual(replies.map(x => x.status), [202, 202]);
  const [job, repeated] = await Promise.all(replies.map(x => x.json()));
  assert.equal(job.id, repeated.id);
  assert.equal(dispatched.length, 1);
  assert.equal(job.revision, before.revision);
  assert.equal((await open().active()).id, job.id);
  const changed = await (await save(before.revision, { image: picture })).json();
  await assert.rejects(open().publish(changed.revision), { status: 423 });
  Object.assign(remote, { status: 'succeeded', revision: changed.revision });
  assert.equal((await (await request(`/publications/${job.id}`)).json()).status, 'running');
  delete remote.revision;
  assert.equal((await open().get(job.id)).status, 'succeeded');
  await assert.rejects(open().publish(before.revision), { status: 409 });
  assert.equal((await open().publish(changed.revision)).revision, changed.revision);
});

await test('重启回收中断的请求；不确定任务阻止再次发起，不泄露调度异常原文', async t => {
  const { request, root, open, save, dispatched } = await fixture(t);
  const before = await (await request('/draft')).json();
  const id = '12345678-1234-1234-1234-123456789abc';
  await writeFile(path.join(root, 'publications.json'), JSON.stringify({ version: 1, rows: [{ id, revision:before.revision, status:'dispatching' }] }));
  assert.deepEqual(await open().active(), { id, revision:before.revision, status:'uncertain' });
  assert.deepEqual(await open().publish(before.revision), { id, revision:before.revision, status:'uncertain' });
  const changed = await (await save(before.revision, {image:picture})).json();
  await assert.rejects(open().publish(changed.revision), { status:423 });
  assert.equal(dispatched.length, 0);
});
