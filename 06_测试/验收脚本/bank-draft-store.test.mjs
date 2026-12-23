import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { createDraftStore } from '../../08_工具脚本/bank-draft-store.mjs';
import { defaults, stageGameBank, validateBankFiles } from '../../08_工具脚本/stage-game-bank.mjs';

// 使用正式题库和解码器，不以假校验器或假文件代替图库门禁。
const baseline = (await validateBankFiles()).summary;
const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#31aeff' } }).png().toBuffer();
const picture = { id: 'stem-release-test', extension: 'png', bytes: png };
const bankBytes = await readFile(defaults.bank);

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'wittybird-private-draft-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const open = () => createDraftStore({ root });
  return { root, open, store: open() };
}

await test('正式基线保持字节，保存可跨实例读回，添加及删除未引用图均可复核', async t => {
  const { open, store } = await fixture(t);
  assert.deepEqual(await store.getHead(), baseline);
  const start = await store.getSnapshot(baseline.revision);
  assert.deepEqual(await readFile(start.bank), bankBytes);
  const saved = await store.save({ baseRevision: baseline.revision, uploads: [picture] });
  assert.equal(saved.imageCount, baseline.imageCount + 1);
  assert.notEqual(saved.revision, baseline.revision);
  assert.deepEqual(await open().getHead(), saved);
  const reverted = await open().save({ baseRevision: saved.revision, deletions: [picture.id] });
  assert.deepEqual(reverted, baseline);
  assert.deepEqual((await open().getSnapshot(saved.revision)).summary, saved);
});

await test('两个实例用同一基线并发保存，只有一份进展到共享指针', async t => {
  const { open, store } = await fixture(t);
  await store.getHead();
  const attempts = await Promise.allSettled([store, open()].map((instance, index) =>
    instance.save({ baseRevision: baseline.revision, uploads: [{ ...picture, id: `${picture.id}-${index}` }] })));
  const winner = attempts.filter(x => x.status === 'fulfilled');
  const loser = attempts.filter(x => x.status === 'rejected');
  assert.equal(winner.length, 1);
  assert.equal(loser.length, 1);
  assert.equal(loser[0].reason.status, 409);
  assert.deepEqual(await open().getHead(), winner[0].value);
});

await test('非法或结构错误的 JSON、坏图、被引用图删除均不覆盖旧草稿', async t => {
  const { store } = await fixture(t);
  await store.getHead();
  const cases = [
    [{ bank: Buffer.from('{without-json') }, /草稿未通过/],
    [{ bank: Buffer.from('{}') }, /题库 Schema 校验失败/],
    [{ uploads: [{ ...picture, bytes: png.subarray(0, -1) }] }, /题图无法完整解码：stem-release-test/],
    [{ deletions: [baseline.images[0].id] }, /引用未登记题图/],
  ];
  for (const [change, expected] of cases) {
    await assert.rejects(store.save({ baseRevision: baseline.revision, ...change }), error => error.status === 422 && expected.test(error.message));
    assert.deepEqual(await store.getHead(), baseline);
  }
  await assert.rejects(store.save({ baseRevision: baseline.revision, uploads: [{ ...picture, id: '../invalid' }] }), { status: 400 });
});

await test('草稿指针损坏时失败关闭，不以发布基线偷偷重置', async t => {
  const { root, open, store } = await fixture(t);
  await store.getHead();
  await writeFile(path.join(root, 'HEAD'), 'damaged\n');
  await assert.rejects(open().getHead(), { status: 500 });
  assert.equal(await readFile(path.join(root, 'HEAD'), 'utf8'), 'damaged\n');
  await rm(path.join(root, 'HEAD'));
  await assert.rejects(open().getHead(), error => error.status === 500 && /指针丢失/.test(error.message));
  await assert.rejects(access(path.join(root, 'HEAD')), { code: 'ENOENT' });
});

await test('发布指定不可变修订；不匹配时完全不写产物，更新草稿不影响本次构建', async t => {
  const { root, store } = await fixture(t);
  await store.getHead();
  const original = JSON.parse(bankBytes.toString('utf8'));
  original.bankVersion = '2026-12-04.2';
  const saved = await store.save({ baseRevision: baseline.revision, bank: Buffer.from(JSON.stringify(original)), uploads: [picture] });
  const snapshot = await store.getSnapshot(saved.revision);
  const updated = await store.save({ baseRevision: saved.revision, deletions: [picture.id] });
  const output = path.join(root, 'dist', 'index.html');
  const summary = path.join(root, 'dist', 'workbench', 'bank-summary.json');
  const input = { ...snapshot, output, summary, publishImages: true };
  await assert.rejects(stageGameBank({ ...input, expectedRevision: updated.revision }), /发布修订不匹配/);
  await assert.rejects(access(path.join(root, 'dist')), { code: 'ENOENT' });
  const built = await stageGameBank({ ...input, expectedRevision: saved.revision });
  assert.equal(built.revision, saved.revision);
  assert.equal(built.bankVersion, '2026-12-04.2');
  assert.match(await readFile(output, 'utf8'), new RegExp(`name="wittybird-bank-revision" content="${saved.revision}"`));
  assert.deepEqual(await readFile(path.join(path.dirname(summary), 'question-bank/runtime/stem/stem-release-test.png')), png);
  assert.equal((await store.getHead()).revision, updated.revision);
});
