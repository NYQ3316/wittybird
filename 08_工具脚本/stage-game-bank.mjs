import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, TextDecoder } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
export const defaults = Object.freeze({
  bank: path.join(root, '04_配置/游戏配置/question-bank.json'),
  schema: path.join(root, '04_配置/游戏配置/question-bank.schema.json'),
  imageIndex: path.join(root, '04_配置/游戏配置/question-image-index.json'),
  // 正式图库是可独立替换的发布输入，不读取固定 30 图的历史资料目录。
  imageRoot: path.join(root, '04_配置/游戏配置/question-images'),
  template: path.join(root, '03_代码/src/index.html'),
  output: path.join(root, '09_构建与发布/构建输出/index.html'),
  summary: path.join(root, '09_构建与发布/构建输出/question-bank-summary.json'),
});

const groups = ['stem', 'option', 'shared'];
const subjects = { chinese: 1, math: 1, science: 1, morals: 1, english: 3, computer: 4, extra: 1 };
const assetIdPattern = /^(stem|option|shared)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageMimes = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const pngEnd = Buffer.from('0000000049454e44ae426082', 'hex');
const publicImageDirectory = 'question-bank/runtime';
const emptyUses = () => ({ stem: 0, optionCorrect: 0, optionWrong: 0 });
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const sha256 = bytes => createHash('sha256').update(bytes).digest();
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const decoder = new TextDecoder('utf-8', { fatal: true });
const payloadToken = '__WITTYBIRD_BANK_PAYLOAD__';
const revisionToken = '__WITTYBIRD_BANK_REVISION__';
const payloadSlot = `<script id="wittybirdBank" type="application/json">${payloadToken}</script>`;
const revisionSlot = `<meta name="wittybird-bank-revision" content="${revisionToken}">`;

function require(condition, message) {
  if (!condition) throw new Error(message);
}

function parseJson(bytes, name) {
  try {
    return JSON.parse(decoder.decode(bytes));
  } catch (error) {
    throw new Error(`${name} 不是有效的 UTF-8 JSON：${error.message}`, { cause: error });
  }
}

function strictBankShape(bank, schema) {
  const ajv = new Ajv2020({ strict: true, allErrors: true, ownProperties: true });
  require(schema.$schema === 'https://json-schema.org/draft/2020-12/schema' &&
    schema.properties?.schemaVersion?.const === 1, '题库 Schema 必须是 Draft 2020-12 且版本为 1');
  const check = ajv.compile(schema);
  if (!check(bank)) {
    const details = check.errors.slice(0, 12).map(error =>
      `${error.instancePath || '/'} ${error.message}${error.params.additionalProperty ? ` (${error.params.additionalProperty})` : ''}`);
    if (check.errors.length > details.length) details.push(`其余 ${check.errors.length - details.length} 项未显示`);
    throw new Error(`题库 Schema 校验失败：\n${details.join('\n')}`);
  }
}

function validateIndex(index) {
  require(object(index) && Object.keys(index).length === 2 && index.schemaVersion === 1 &&
    Array.isArray(index.assets), '题图索引必须为 {schemaVersion:1,assets:[{id,file}]}');
  const entries = new Map();
  const files = new Set();
  for (const asset of index.assets) {
    require(object(asset) && Object.keys(asset).length === 2 && typeof asset.id === 'string' &&
      typeof asset.file === 'string', '题图索引条目必须为 {id,file}');
    const { id, file } = asset;
    const match = assetIdPattern.exec(id);
    const group = match?.[1];
    require(group && match[0] === id && id.length <= 64, `题图 ID 不合法：${id}`);
    const extension = path.posix.extname(file).slice(1);
    require(Object.hasOwn(imageMimes, extension) && file === `${group}/${id}.${extension}`,
      `题图索引路径与 ID、分类或 PNG/JPG 扩展名不符：${id} → ${file}`);
    require(!entries.has(id) && !files.has(file), `题图索引 ID 或文件重复：${id} → ${file}`);
    entries.set(id, { file, mime: imageMimes[extension] });
    files.add(file);
  }
  return { entries, files };
}

function dateIsValid(version) {
  const date = version.split('.')[0];
  const value = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(+value) && value.toISOString().slice(0, 10) === date && !date.startsWith('0000-');
}

function questionSemantics(bank, entries) {
  require(dateIsValid(bank.bankVersion), `题库版本日期无效：${bank.bankVersion}`);
  const ids = new Set();
  const pairs = {};
  const uses = new Map();
  const questionTypes = {};
  const seenIssues = [];
  let issueCount = 0;
  const issue = message => {
    issueCount++;
    if (seenIssues.length < 24) seenIssues.push(message);
  };
  for (let grade = 1; grade <= 6; grade++) {
    for (const [subject, minGrade] of Object.entries(subjects)) {
      if (grade >= minGrade) pairs[`${grade}/${subject}`] = {
        questions: 0, standard: 0, allWrong: 0, feature: 0, reverse: 0, conjunction: 0, computerMulti: 0, image: 0,
      };
    }
  }

  for (const q of bank.questions) {
    const label = `题目 #${q.id}`;
    if (ids.has(q.id)) issue(`${label}：ID 重复`);
    ids.add(q.id);
    // 学前题仅在存在时校验内容，不要求每个科目都预先建有完整题池。
    const stats = pairs[`${q.grade}/${q.subject}`] ??
      (q.grade === 0 && subjects[q.subject] === 1
        ? { questions: 0, standard: 0, allWrong: 0, feature: 0, reverse: 0, conjunction: 0, computerMulti: 0, image: 0 }
        : null);
    if (!stats) {
      issue(`${label}：年级/科目不适用（${q.grade}/${q.subject}）`);
      continue;
    }
    stats.questions++;
    questionTypes[q.type] = (questionTypes[q.type] ?? 0) + 1;

    // 不改写题库文本，只检查玩家视觉上难以区分的空白和等价字符。
    const answerKey = value => value.trim().normalize('NFC');
    const correct = new Set(q.correct.map(answerKey));
    const wrong = new Set(q.wrong.map(answerKey));
    if (correct.size !== q.correct.length || wrong.size !== q.wrong.length) issue(`${label}：同一答案组存在重复选项`);
    if ([...correct].some(value => wrong.has(value))) issue(`${label}：正确项与干扰项重叠`);
    if ((q.type === 'feature' || (q.type === 'multi' && correct.size === 2)) && wrong.size < 2) {
      issue(`${label}：双正确位可能需要两个不同干扰项`);
    }

    const reference = (id, field, role) => {
      if (!entries.has(id)) {
        issue(`${label}：${field} 引用未登记题图 ${id}`);
        return;
      }
      if (!uses.has(id)) uses.set(id, emptyUses());
      uses.get(id)[role]++;
    };
    if (q.stemImage) reference(q.stemImage, 'stemImage', 'stem');
    if (q.pic?.groups) {
      for (const [i, group] of q.pic.groups.entries()) {
        for (const [j, id] of group.entries()) reference(id, `pic.groups[${i}][${j}]`, 'stem');
      }
    } else if (q.pic) {
      reference(q.pic.assetId, 'pic.assetId', 'stem');
      if (q.pic.b) reference(q.pic.b.assetId, 'pic.b.assetId', 'stem');
    }
    for (const [side, role] of [['correct', 'optionCorrect'], ['wrong', 'optionWrong']]) {
      if (q.type === 'image') for (const id of q[side]) reference(id, side, role);
      for (const [position, id] of Object.entries(q.optionImages?.[side] ?? {})) {
        if (Number(position) >= q[side].length) issue(`${label}：optionImages.${side}.${position} 越界`);
        // 单个选项支持一张或多张有序题图；多图由前端扩展后按数组顺序渲染。
        const ids = Array.isArray(id) ? id : [id];
        for (const [offset, aid] of ids.entries()) {
          reference(aid, `optionImages.${side}.${position}${ids.length > 1 ? '[' + offset + ']' : ''}`, role);
        }
      }
    }

    // 对齐 Game.drawQuestion 和 Game.nextRound；长局允许按最早用过顺序放回，不锁定题量。
    // noAllWrong：答案本身是「数量」的题（如找错字）干扰项只有相邻数字，凑不出互不相同的全错结构，
    //   显式排除在全错池外，避免这些题被全错轮抽到后屏幕出现重复文本。
    const c1 = q.correct.length === 1 || q.type === 'multi';
    if (c1 && q.type !== 'feature' && wrong.size >= 3) stats.standard++;
    if (q.type === 'single' && wrong.size >= 4 && !q.legacy?.noAllWrong) stats.allWrong++;
    if (q.type === 'feature' && correct.size >= 4 && wrong.size >= 2) stats.feature++;
    if (c1 && q.legacy?.poolKey?.startsWith('rev_') && wrong.size >= 3) stats.reverse++;
    if (c1 && q.knowledge === '关联词搭配' && wrong.size >= 3) stats.conjunction++;
    if (q.subject === 'computer' && q.type === 'multi' && correct.size === 2 && wrong.size >= 2) stats.computerMulti++;
    if (q.type === 'image' && wrong.size >= 3) stats.image++;
  }

  for (const [pair, stats] of Object.entries(pairs)) {
    const [grade, subject] = pair.split('/');
    if (!stats.questions) issue(`${pair}：缺少年级/科目组合`);
    for (const [field, name] of [['standard', '普通'], ['allWrong', '全错'], ['feature', '全对/三正确']]) {
      if (!stats[field]) issue(`${pair}：缺少${name}题池`);
    }
    // 仅在 1.18 基线确实有保底题的组合保留这个入口，不向其他组合硬塞特种题。
    if ((subject === 'chinese' || subject === 'science') && Number(grade) >= 3 && !stats.reverse) issue(`${pair}：缺少反向题保底池`);
    if (subject === 'chinese' && Number(grade) >= 3 && !stats.conjunction) issue(`${pair}：缺少关联词保底池`);
    if (subject === 'computer' && !stats.computerMulti) issue(`${pair}：缺少计算机双正确多选保底池`);
    if ((subject === 'chinese' || subject === 'science') && Number(grade) <= 2 && !stats.image) issue(`${pair}：缺少图片题保底池`);
  }
  if (issueCount) {
    if (issueCount > seenIssues.length) seenIssues.push(`其余 ${issueCount - seenIssues.length} 项未显示`);
    throw new Error(`题库语义校验失败：\n${seenIssues.join('\n')}`);
  }
  return { pairs, questionTypes, uses };
}

async function verifyImageFiles(imageRoot, { entries, files }) {
  // 只枚举正式分类目录；拒绝未登记、拼写错误和符号链接，避免误打包旁系资源。
  const realRoot = await realpath(imageRoot);
  for (const group of groups) {
    const groupDir = path.join(realRoot, group);
    const stat = await lstat(groupDir).catch(error => { if (error.code !== 'ENOENT') throw error; });
    if (!stat) continue;
    require(stat.isDirectory(), `题图分类必须是普通目录：${group}`);
    for (const entry of await readdir(groupDir, { withFileTypes: true })) {
      if (entry.name === '.gitkeep' && entry.isFile()) continue;
      require(entry.isFile(), `题图必须是分类目录下的普通文件：${group}/${entry.name}`);
      require(files.has(`${group}/${entry.name}`), `存在未登记题图：${group}/${entry.name}`);
    }
  }

  const verified = new Map();
  for (const [id, { file, mime }] of [...entries].sort(([a], [b]) => compare(a, b))) {
    const local = path.join(realRoot, file);
    const stat = await lstat(local).catch(error => { if (error.code !== 'ENOENT') throw error; });
    require(stat?.isFile() && (await realpath(local)) === local, `题图索引文件缺失或非原件：${id} → ${file}`);
    const bytes = await readFile(local);
    try {
      // 除识别格式以外，必须读出像素；只验文件头会放过残缺图片。
      const image = sharp(bytes, { failOn: 'warning', limitInputPixels: 16_777_216 });
      const meta = await image.metadata();
      const actualMime = { png: 'image/png', jpeg: 'image/jpeg' }[meta.format];
      require(actualMime === mime, '扩展名与实际格式不符');
      require((meta.pages ?? 1) === 1, '题图必须是单帧 PNG/JPG');
      // libpng 读完像素后可能不读 IEND；检查终止块以拒绝仅尾部被截断的 PNG。
      if (meta.format === 'png') require(bytes.subarray(-pngEnd.length).equals(pngEnd), 'PNG 缺少有效 IEND 终止块');
      await image.raw().toBuffer();
    } catch (error) {
      throw new Error(`题图无法完整解码：${id} → ${file}（${error.message}）`, { cause: error });
    }
    verified.set(id, { file, bytes, digest: sha256(bytes), dataUri: `data:${mime};base64,${bytes.toString('base64')}` });
  }
  return verified;
}

export function calculateRevision(bankBytes, verifiedImages) {
  const hash = createHash('sha256');
  // 所有字段用 uint64 大端字节长度分帧，图片按 ID 代码单元排序，不使用系统路径或地区排序。
  const add = data => {
    const bytes = typeof data === 'string' ? Buffer.from(data, 'utf8') : data;
    const length = Buffer.alloc(8);
    length.writeBigUInt64BE(BigInt(bytes.length));
    hash.update(length).update(bytes);
  };
  add('wittybird-bank-revision-v1');
  add(bankBytes);
  for (const [id, image] of [...verifiedImages].sort(([a], [b]) => compare(a, b))) {
    add(id);
    add(image.file);
    add(image.digest);
  }
  return hash.digest('hex');
}

// 发布与草稿共用同一个验证路径；题库原始字节既是解析来源，也是 revision 的输入。
export async function validateBank({ bankBytes, schema, imageIndex, imageRoot }) {
  const bank = parseJson(bankBytes, '题库');
  strictBankShape(bank, schema);
  const index = validateIndex(imageIndex);
  const { pairs, questionTypes, uses } = questionSemantics(bank, index.entries);
  const images = await verifyImageFiles(imageRoot, index);
  const revision = calculateRevision(bankBytes, images);
  const imageCounts = { stem: 0, option: 0, shared: 0 };
  const publicImages = [...images].map(([id, image]) => {
    imageCounts[id.split('-')[0]]++;
    return { id, path: `./${publicImageDirectory}/${image.file}`, sha256: image.digest.toString('hex'), uses: uses.get(id) ?? emptyUses() };
  });
  const summary = {
    schemaVersion: bank.schemaVersion, bankVersion: bank.bankVersion, revision,
    questionCount: bank.questions.length, combinationCount: Object.keys(pairs).length,
    imageCount: images.size, referencedImageCount: uses.size, imageCounts, questionTypes, combinations: pairs,
    images: publicImages,
  };
  return { bank, images, summary };
}

export async function validateBankFiles({ bank = defaults.bank, schema = defaults.schema, imageIndex = defaults.imageIndex, imageRoot = defaults.imageRoot } = {}) {
  const [bankBytes, schemaBytes, indexBytes] = await Promise.all([readFile(bank), readFile(schema), readFile(imageIndex)]);
  return validateBank({ bankBytes, schema: parseJson(schemaBytes, '题库 Schema'), imageIndex: parseJson(indexBytes, '题图索引'), imageRoot });
}

function uniqueSlot(html, token, slot) {
  const index = html.indexOf(token);
  require(index >= 0 && html.indexOf(token, index + token.length) < 0 && html.includes(slot),
    `模板必须且只能含一个约定位置的 ${token}`);
}

export function renderGameHtml(template, { bank, images, summary }) {
  uniqueSlot(template, payloadToken, payloadSlot);
  uniqueSlot(template, revisionToken, revisionSlot);
  const payload = {
    schemaVersion: bank.schemaVersion, bankVersion: bank.bankVersion, questions: bank.questions,
    revision: summary.revision, images: Object.fromEntries([...images].map(([id, image]) => [id, image.dataUri])),
  };
  // JSON script 的内容不会实体解码；转义原始 <，避免任何题干提前闭合 script。
  const json = JSON.stringify(payload).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  return template.replace(revisionToken, summary.revision).replace(payloadToken, () => json);
}

async function writeCheckedOutputs(outputs) {
  const temps = [];
  try {
    for (const [target, contents] of outputs) {
      await mkdir(path.dirname(target), { recursive: true });
      const temp = `${target}.${randomUUID()}.tmp`;
      temps.push([temp, target]);
      await writeFile(temp, contents, { flag: 'wx' });
    }
    // 摘要先入位，HTML 最后替换；任一步异常都由 CLI 阻止发布上传。
    for (const [temp, target] of temps) await rename(temp, target);
  } finally {
    await Promise.all(temps.map(([temp]) => rm(temp, { force: true })));
  }
}

export async function stageGameBank({ template = defaults.template, output = defaults.output, summary: summaryPath = defaults.summary, publishImages = false, expectedRevision, ...input } = {}) {
  // 手动发布只能构建已明确指定的内容，失配时连图库产物都不能落盘。
  require(expectedRevision === undefined || (typeof expectedRevision === 'string' && /^[a-f0-9]{64}$/.test(expectedRevision)),
    '指定发布修订号必须是 64 位小写十六进制');
  const destinations = [output, summaryPath].map(value => path.resolve(value));
  const sourcePaths = [template, input.bank ?? defaults.bank, input.schema ?? defaults.schema, input.imageIndex ?? defaults.imageIndex]
    .map(value => path.resolve(value));
  require(destinations.every(value => !sourcePaths.includes(value)) && destinations[0] !== destinations[1],
    '构建输出与摘要不可覆盖源文件或彼此覆盖');
  const validated = await validateBankFiles(input);
  require(expectedRevision === undefined || validated.summary.revision === expectedRevision,
    `发布修订不匹配：指定 ${expectedRevision}，校验得到 ${validated.summary.revision}`);
  const html = renderGameHtml(await readFile(template, 'utf8'), validated);
  const outputs = [];
  if (publishImages) {
    const publicImages = path.resolve(path.dirname(summaryPath), publicImageDirectory);
    // Pages 每次都用干净目录，拒绝残留图库，避免已删除图片继续留在同一版本产物里。
    const existing = await lstat(publicImages).catch(error => { if (error.code !== 'ENOENT') throw error; });
    require(!existing, '正式题图发布目录必须是干净的构建目录');
    for (const image of validated.images.values()) {
      const target = path.join(publicImages, image.file);
      require(![...sourcePaths, ...destinations].includes(target), '题图产物不可覆盖源文件或其他构建文件');
      outputs.push([target, image.bytes]);
    }
  }
  outputs.push([summaryPath, JSON.stringify(validated.summary, null, 2) + '\n'], [output, html]);
  await writeCheckedOutputs(outputs);
  return validated.summary;
}

async function main() {
  const { values } = parseArgs({ options: {
    'validate-only': { type: 'boolean' }, bank: { type: 'string' }, schema: { type: 'string' },
    'image-index': { type: 'string' }, 'image-root': { type: 'string' },
    template: { type: 'string' }, output: { type: 'string' }, summary: { type: 'string' },
    'publish-images': { type: 'boolean' }, 'expected-revision': { type: 'string' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('用法：node 08_工具脚本/stage-game-bank.mjs [--validate-only] [--bank PATH] [--schema PATH] [--image-index PATH] [--image-root PATH] [--template PATH] [--output PATH] [--summary PATH] [--publish-images] [--expected-revision SHA256]');
    return;
  }
  const input = { bank: values.bank, schema: values.schema, imageIndex: values['image-index'], imageRoot: values['image-root'] };
  let summary;
  if (values['validate-only']) {
    require(!values.template && !values.output && !values['publish-images'] && values['expected-revision'] === undefined,
      '--validate-only 不接受 --template、--output、--publish-images 或 --expected-revision');
    ({ summary } = await validateBankFiles(input));
    if (values.summary) {
      require(![input.bank ?? defaults.bank, input.schema ?? defaults.schema, input.imageIndex ?? defaults.imageIndex, defaults.template]
        .some(source => path.resolve(source) === path.resolve(values.summary)), '摘要不可覆盖源文件');
      await writeCheckedOutputs([[values.summary, JSON.stringify(summary, null, 2) + '\n']]);
    }
  } else {
    summary = await stageGameBank({ ...input, template: values.template, output: values.output, summary: values.summary, publishImages: values['publish-images'], expectedRevision: values['expected-revision'] });
  }
  console.log(JSON.stringify(summary));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch(error => { console.error(`题库门禁未通过：${error.message}`); process.exitCode = 1; });
}
