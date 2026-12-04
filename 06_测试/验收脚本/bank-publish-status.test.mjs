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

test('只有已保存草稿与经核实的原站版本一致才显示已发布', () => {
  assert.equal(bankPublishStatus({ draft: a, live: a }), '已发布');
  assert.equal(bankPublishStatus({ draft: a, live: b }), '未发布');
  assert.equal(bankPublishStatus({ draft: a, live: null }), '待核实');
  assert.equal(bankPublishStatus({ draft: null, live: a }), '待核实');
});

test('变更、保存中或冲突优先显示未发布', () => {
  for (const flag of ['dirty', 'writing', 'conflict']) {
    assert.equal(bankPublishStatus({ draft: a, live: a, [flag]: true }), '未发布');
    assert.equal(bankPublishStatus({ draft: a, live: null, [flag]: true }), '未发布');
  }
});

test('较早草稿上线并不会覆盖其他成员后来保存的版本状态', () => {
  assert.equal(bankPublishStatus({ draft: b, live: a }), '未发布');
  assert.equal(bankPublishStatus({ draft: c, live: b }), '未发布');
  assert.equal(bankPublishStatus({ draft: c, live: c }), '已发布');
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
