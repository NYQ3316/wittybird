import { readHeadRevision, validateSummary } from '../../03_代码/src/workbench/bank-manager.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { bankPublishStatus, bankRevisionFromHtml, isBankRevision } from '../../03_代码/src/workbench/bank-publish-status.mjs';

const a = 'a'.repeat(64), b = 'b'.repeat(64), c = 'c'.repeat(64);
const marker = (revision) => `<meta name="wittybird-bank-revision" content="${revision}">`;
const page = (head, body = '') => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

test('仅接受 64 位小写十六进制修订号', () => {
  assert.equal(isBankRevision(a), true);
  assert.equal(isBankRevision('0123456789abcdef'.repeat(4)), true);
  for (const invalid of [null, '', 'a'.repeat(63), 'a'.repeat(65), 'A'.repeat(64), 'g'.repeat(64)]) assert.equal(isBankRevision(invalid), false);
});

test('只有构建摘要与原站游戏一致才显示已发布', () => {
  assert.equal(bankPublishStatus({ summary: a, live: a }), '已发布');
  assert.equal(bankPublishStatus({ summary: a, live: b }), '未发布');
  assert.equal(bankPublishStatus({ summary: a, live: null }), '待核实');
  assert.equal(bankPublishStatus({ summary: null, live: a }), '待核实');
  assert.equal(bankPublishStatus({ summary: c, live: b }), '未发布');
});

test('只读取真实 head 中唯一的游戏修订标记', () => {
  assert.equal(bankRevisionFromHtml(page(marker(a), marker(b))), a);
  assert.equal(bankRevisionFromHtml(page('', marker(a))), null);
  assert.equal(bankRevisionFromHtml(page(marker(a) + marker(b))), null);
  assert.equal(bankRevisionFromHtml(page(marker('__WITTYBIRD_BANK_REVISION__'))), null);
  assert.equal(bankRevisionFromHtml(page(`<!-- ${marker(a)} -->`)), null);
  assert.equal(bankRevisionFromHtml(page(`<script type="application/json">${marker(a)}</script>`)), null);
  assert.equal(bankRevisionFromHtml(`<body>${marker(a)}</body>`), null);
});

const image = (id, group) => ({ id, path: `./question-bank/runtime/${group}/${id}.png`, sha256: b,
  uses: { stem: 0, optionCorrect: 0, optionWrong: 0 } });
const fixture = images => ({ schemaVersion: 1, bankVersion: '2026-12-04.1', revision: a, questionCount: 9,
  imageCount: images.length, imageCounts: { stem: 0, option: 1, shared: 1 }, images });

test('正式图按登记用途分组，未引用图片不丢失', () => {
  const shared = image('shared-apple', 'shared');
  shared.uses.stem = 18;
  const option = image('option-book', 'option');
  assert.deepEqual(validateSummary(fixture([shared, option])), { stem: [], option: [option], shared: [shared] });
});

test('摘要拒绝不同组、别名、外链及重复图片', () => {
  const shared = image('shared-apple', 'shared');
  const option = image('option-book', 'option');
  for (const path of ['./question-bank/runtime/stem/shared-apple.png', './question-bank/runtime/shared/shared-book.png',
    './question-bank/runtime/shared/../shared/shared-apple.png', 'https://example.org/shared-apple.png']) {
    assert.throws(() => validateSummary(fixture([{ ...shared, path }, option])), /题图/);
  }
  assert.throws(() => validateSummary(fixture([shared, shared])), /题图/);
  assert.throws(() => validateSummary({ ...fixture([shared, option]), imageCounts: {} }), /题图/);
});

test('跨响应块读到实际 head 后立即取消，不依赖游戏正文', async () => {
  const enc = new TextEncoder();
  let cancelled = false;
  let pulls = 0;
  const parts = [`<!doctype html><head><!-- 假 </head> --><style>/* 假 </head> */</style>${marker(a)}</he`,
    'ad><body>' + 'x'.repeat(70000)];
  const body = new ReadableStream({ pull(controller) {
    if (pulls >= parts.length) throw new Error('不应再读取正文');
    controller.enqueue(enc.encode(parts[pulls++]));
  }, cancel() { cancelled = true; } }, { highWaterMark: 0 });
  assert.equal(await readHeadRevision(new Response(body)), a);
  assert.equal(cancelled, true);
  assert.equal(pulls, 2);
  assert.equal(await readHeadRevision(new Response('<head>未闭合')), null);
  await assert.rejects(readHeadRevision(new Response('<head>' + 'x'.repeat(70000))), /核验上限/);
});
