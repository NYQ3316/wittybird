#!/usr/bin/env node
// 仅用于重现初次迁移；日常维护直接编辑正式题库，不从旧游戏重新生成。
// 用法：node 08_工具脚本/migrate-question-bank.mjs [--check]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../04_配置/游戏配置/question-bank.json', import.meta.url);
const mappingFile = new URL('../05_资产管理/美术/题图/legacy-icon-migration.json', import.meta.url);
const htmlPath = '03_代码/src/index.html';
const commit = '024600a13c55d54b65613c8432db2af03414bc56';
const htmlHash = 'b6467f67aa476d08616e1092459d482cca8ab6f57a34ab6eafc2ea0fbf954420';
const bankVersion = '2026-12-04.1';
const legacyKeys = ['batch', 'subTag', 'poolKey', 'poolWords', 'lowPure', 'rev'];
const sourceKeys = new Set([
  'id', 'grade', 'subject', 'subjectLabel', 'knowledge', 'type', 'stem', 'correct', 'wrong',
  'difficulty', 'pic', ...legacyKeys,
]);
const imageRoles = ['stem', 'optionCorrect', 'optionWrong'];

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function locate(source, marker) {
  const start = source.indexOf(marker);
  requireThat(start >= 0 && start === source.lastIndexOf(marker), `固定源码标记缺失或不唯一：${marker}`);
  return start;
}

function extractBank() {
  const bytes = execFileSync('git', ['show', `${commit}:${htmlPath}`], {
    cwd: root, maxBuffer: 8 * 1024 * 1024,
  });
  requireThat(sha256(bytes) === htmlHash, '固定 Git 源码哈希不匹配');
  const html = bytes.toString('utf8');
  const start = locate(html, 'const SUBJECTS = {');
  const end = locate(html, '/* ---------- 过滤器状态：默认全选所有年级与科目 ---------- */');
  const wrongCount = 'const WRONG_COUNT = 6;';
  const canvasInit = "const FIT_CANVAS = document.createElement('canvas').getContext('2d');";
  const canvasIndex = locate(html, canvasInit);
  requireThat(locate(html, wrongCount) < start && start < canvasIndex && canvasIndex < end,
    '固定源码的题库边界不符合预期');

  // 结束标记位于共享选项补齐和量词清洗之后。移除与题库无关的画布初始化；
  // 旧代码的 window 仅记录诊断值。不要执行开场界面或游戏运行时。
  const section = html.slice(start, end).replace(canvasInit, '');
  const sandboxSource = `const window = {};\n${wrongCount}\n${section}\nBANK;`;
  const bank = runInNewContext(sandboxSource, Object.create(null), {
    filename: `${commit.slice(0, 7)}-question-bank.js`,
    timeout: 10_000,
    contextCodeGeneration: { strings: false, wasm: false },
  });
  requireThat(Array.isArray(bank) && bank.length === 9129, '固定源码未生成预期的 9129 道题');
  return bank;
}

function loadAssets() {
  // 映射清单记录的是另一提交；其历史 HTML SHA-256 与正式 v1.18 源码相同。
  const { baseline, assets } = JSON.parse(readFileSync(mappingFile, 'utf8'));
  requireThat(baseline.html === htmlPath && baseline.htmlSha256 === htmlHash &&
    baseline.gameVersion === '1.18' && baseline.questions === 9129 && assets.length === 30,
  '图标清单的迁移基线不匹配');
  const byKey = new Map();
  const ids = new Set();
  for (const { legacyKey, id, uses } of assets) {
    requireThat(typeof legacyKey === 'string' && /\S/.test(legacyKey) && !byKey.has(legacyKey),
      `重复或无效的旧图标键：${legacyKey}`);
    requireThat(typeof id === 'string' && /^(stem|option|shared)-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) &&
      id.length <= 64 && !ids.has(id), `重复或无效的图标 ID：${id}`);
    ids.add(id);
    byKey.set(legacyKey, { id, uses, actual: { stem: 0, optionCorrect: 0, optionWrong: 0 } });
  }
  return byKey;
}

function migrate(bank, assets) {
  function assetId(key, role, questionId) {
    const asset = assets.get(key);
    const prefix = role === 'stem' ? 'stem-' : 'option-';
    requireThat(asset && (asset.id.startsWith(prefix) || asset.id.startsWith('shared-')),
      `题 ${questionId} 的 ${role} 图标无适用映射：${key}`);
    asset.actual[role]++;
    return asset.id;
  }

  function picture(pic, id) {
    requireThat(Number.isInteger(pic.n) && pic.n >= 1 && pic.n <= 9, `题 ${id} 的图片数量无效`);
    return { assetId: assetId(pic.icon, 'stem', id), n: pic.n };
  }

  const questions = Array.from(bank, (old, index) => {
    const { id, grade, subject, knowledge, type, stem } = old;
    requireThat(id === index + 1, `固定题库 ID 不连续：序号 ${index + 1} 的 ID 是 ${id}`);
    const unknownKeys = Object.keys(old).filter(key => !sourceKeys.has(key));
    requireThat(!unknownKeys.length, `题 ${id} 存在未迁移字段：${unknownKeys.join('、')}`);

    function answers(field, role) {
      const values = old[field];
      requireThat(Array.isArray(values) && values.length > 0 &&
        values.every(value => typeof value === 'string' && /\S/.test(value)),
      `题 ${id} 的 ${field} 含非文本或空值`);
      requireThat(new Set(values).size === values.length, `题 ${id} 的 ${field} 有重复项`);
      return Array.from(values, value => type === 'image' ? assetId(value, role, id) : value);
    }

    const correct = answers('correct', 'optionCorrect');
    const wrong = answers('wrong', 'optionWrong');
    requireThat(!wrong.some(value => correct.includes(value)), `题 ${id} 的正确项与错误项交叠`);
    const q = { id, grade, subject, knowledge, type, stem, correct, wrong, difficulty: old.difficulty ?? null };
    if (old.pic !== undefined) {
      q.pic = picture(old.pic, id);
      if (old.pic.b !== undefined) q.pic.b = picture(old.pic.b, id);
    }
    // subjectLabel 可由学科派生；保留逻辑依赖的旧字段，包括明确的 null，不序列化 undefined。
    const legacy = Object.fromEntries(legacyKeys.filter(key => old[key] !== undefined).map(key => [key, old[key]]));
    if (Object.keys(legacy).length) q.legacy = legacy;
    return q;
  });

  const typeCount = new Set(questions.map(q => q.type)).size;
  const groupCount = new Set(questions.map(q => `${q.grade}:${q.subject}`)).size;
  requireThat(typeCount === 7 && groupCount === 37, '固定题库的题型或年级学科覆盖不符合预期');
  for (const [key, { uses, actual }] of assets) {
    for (const role of imageRoles) {
      requireThat(actual[role] === uses[role],
        `图标 ${key} 的 ${role} 使用数量不匹配：预期 ${uses[role]}，实际 ${actual[role]}`);
    }
  }
  return questions;
}

function main() {
  const args = process.argv.slice(2);
  const check = args.length === 1 && args[0] === '--check';
  requireThat(!args.length || check, '用法：node 08_工具脚本/migrate-question-bank.mjs [--check]');
  const questions = migrate(extractBank(), loadAssets());
  const bytes = Buffer.from(`${JSON.stringify({ schemaVersion: 1, bankVersion, questions }, null, 2)}\n`);
  let existing;
  try {
    existing = readFileSync(output);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (existing) {
    requireThat(existing.equals(bytes), '正式题库与首次迁移不同；为避免覆盖维护内容，未写入');
  } else {
    requireThat(!check, '缺少正式题库；请先运行迁移脚本生成');
    writeFileSync(output, bytes, { flag: 'wx' });
  }
  console.log(`${existing ? '初始题库与迁移结果一致' : '已生成初始题库'}：${bankVersion}，${questions.length} 题／7 类／37 组合，SHA-256 ${sha256(bytes)}`);
}

try {
  main();
} catch (error) {
  console.error(`题库迁移失败：${error.message}`);
  process.exitCode = 1;
}
