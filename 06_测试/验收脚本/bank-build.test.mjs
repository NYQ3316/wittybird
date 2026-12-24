import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { defaults, renderGameHtml, stageGameBank, validateBank } from '../../08_工具脚本/stage-game-bank.mjs';

const schema = JSON.parse(await readFile(defaults.schema, 'utf8'));
const template = '<head><meta name="wittybird-bank-revision" content="__WITTYBIRD_BANK_REVISION__"></head>' +
  '\n<script id="wittybirdBank" type="application/json">__WITTYBIRD_BANK_PAYLOAD__</script>';
const subjects = { chinese: 1, math: 1, science: 1, morals: 1, english: 3, computer: 4, extra: 1 };
const rgb = { width: 6, height: 6, channels: 3, background: '#ff6600' };
const png = await sharp({ create: rgb }).png().toBuffer();
const jpg = await sharp({ create: rgb }).jpeg().toBuffer();
const optionIds = ['option-apple', 'option-bird', 'option-cat', 'option-dog', 'option-egg'];
const assets = [
  ...optionIds.map(id => ({ id, file: `option/${id}.png` })),
  { id: 'stem-leaf', file: 'stem/stem-leaf.png' },
  { id: 'shared-sky', file: 'shared/shared-sky.jpg' },
];

function draft() {
  const questions = [];
  for (let grade = 1; grade <= 6; grade++) {
    for (const [subject, minGrade] of Object.entries(subjects)) {
      if (grade < minGrade) continue;
      const add = (type, overrides = {}) => questions.push({
        id: questions.length + 1, grade, subject, knowledge: '示例板块', type,
        stem: `${grade}/${subject} 题干 ${questions.length + 1}`,
        correct: type === 'feature' ? ['甲', '乙', '丙', '丁'] : ['甲'],
        wrong: ['戊', '己', '庚', '辛'], difficulty: null, ...overrides,
      });
      add('single');
      add('feature');
      if (subject === 'chinese' || subject === 'science') {
        if (grade <= 2) add('image', { correct: optionIds.slice(0, 1), wrong: optionIds.slice(1) });
        else {
          add('single', { legacy: { poolKey: 'rev_test' } });
          if (subject === 'chinese') add('multi', { knowledge: '关联词搭配', correct: ['甲', '乙'] });
        }
      }
      if (subject === 'computer') add('multi', { correct: ['甲', '乙'] });
    }
  }
  questions[0].stemImage = 'stem-leaf';
  questions[0].optionImages = { correct: { 0: 'shared-sky' }, wrong: { 3: 'option-cat' } };
  questions[1].pic = { assetId: 'stem-leaf', n: 2, b: { assetId: 'shared-sky', n: 3 } };
  return { schemaVersion: 1, bankVersion: '2026-12-04.1', questions };
}

async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'wittybird-bank-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const imageRoot = path.join(dir, 'images');
  for (const group of ['option', 'stem', 'shared']) await mkdir(path.join(imageRoot, group), { recursive: true });
  for (const { file } of assets) await writeFile(path.join(imageRoot, file), file.endsWith('.jpg') ? jpg : png);
  const bank = draft();
  const imageIndex = { schemaVersion: 1, assets: structuredClone(assets) };
  const bytes = () => Buffer.from(JSON.stringify(bank));
  const run = options => validateBank({ bankBytes: bytes(), schema, imageIndex, imageRoot, ...options });
  return { dir, bank, imageIndex, imageRoot, bytes, run };
}

function revisionFixture(bankBytes) {
  const frames = ['wittybird-bank-revision-v1', bankBytes];
  for (const { id, file } of [...assets].sort((a, b) => a.id < b.id ? -1 : 1)) {
    frames.push(id, file, createHash('sha256').update(file.endsWith('.jpg') ? jpg : png).digest());
  }
  const frame = value => {
    const bytes = Buffer.from(value);
    const length = Buffer.alloc(8);
    length.writeUInt32BE(bytes.length, 4);
    return Buffer.concat([length, bytes]);
  };
  return createHash('sha256').update(Buffer.concat(frames.map(frame))).digest('hex');
}

await test('月份与学前题可完整构建，非法月份被拒绝', async t => {
  const f = await fixture(t);
  const preschool = structuredClone(f.bank.questions.find(q => q.grade === 1 && q.subject === 'math' && q.type === 'single'));
  preschool.id = 999999; preschool.grade = 0; preschool.month = 8; preschool.stem = '学前测试题';
  f.bank.questions.push(preschool);
  f.bank.questions[0].month = 12;
  const html = renderGameHtml(template, await f.run());
  const payload = JSON.parse(/<script id="wittybirdBank" type="application\/json">([^<]*)<\/script>/.exec(html)[1]);
  assert.equal(payload.questions.find(q => q.id === preschool.id).month, 8);
  assert.equal(payload.questions.find(q => q.id === preschool.id).grade, 0);
  for (const value of [0,13,1.5,'8']) {
    preschool.month = value;
    await assert.rejects(f.run(), /Schema 校验失败/);
  }
});

await test('构建内容可逆，修订标记与摘要同步，包含真实 PNG/JPG 数据 URI', async t => {
  const f = await fixture(t);
  f.bank.questions[0].stem = '保留尖括号 <测试>、</script>、&、$&、多语言符号与行分隔\u2028';
  const checked = await f.run();
  const html = renderGameHtml(template, checked);
  const json = /<script id="wittybirdBank" type="application\/json">([^<]*)<\/script>/.exec(html)?.[1];
  assert.ok(json);
  assert.match(json, /\\u003c测试\\u003e/);
  const payload = JSON.parse(json);
  assert.deepEqual(payload.questions, f.bank.questions);
  assert.equal(payload.revision, revisionFixture(f.bytes()));
  assert.ok(html.includes(`<meta name="wittybird-bank-revision" content="${payload.revision}">`));
  assert.equal(payload.images['stem-leaf'], `data:image/png;base64,${png.toString('base64')}`);
  assert.equal(payload.images['shared-sky'], `data:image/jpeg;base64,${jpg.toString('base64')}`);
  assert.equal(checked.summary.combinationCount, 37);
  assert.equal(checked.summary.imageCount, 7);
  assert.equal(checked.summary.referencedImageCount, 7);
  assert.deepEqual(checked.summary.images.find(image => image.id === 'shared-sky'), {
    id: 'shared-sky', path: './question-bank/runtime/shared/shared-sky.jpg',
    sha256: createHash('sha256').update(jpg).digest('hex'), uses: { stem: 1, optionCorrect: 1, optionWrong: 0 },
  });
  assert.deepEqual(checked.summary.images.find(image => image.id === 'option-cat').uses,
    { stem: 0, optionCorrect: 0, optionWrong: 5 });
  assert.doesNotMatch(JSON.stringify(checked.summary), /<测试>|图片题答案|"stem":\s*"/);
});

await test('题干有序多图保留组界和顺序，逐图统计重复引用，单组可达 12 图', async t => {
  const f = await fixture(t);
  const groups = [['shared-sky', 'stem-leaf', 'shared-sky'], ['stem-leaf'], ['shared-sky'], ['stem-leaf']];
  f.bank.questions[1].pic = { groups };
  f.bank.questions[3].pic = { groups: [Array(12).fill('stem-leaf')] };
  const checked = await f.run();
  const html = renderGameHtml(template, checked);
  const payload = JSON.parse(/<script id="wittybirdBank" type="application\/json">([^<]*)<\/script>/.exec(html)[1]);
  assert.deepEqual(payload.questions, f.bank.questions);
  const uses = id => checked.summary.images.find(image => image.id === id).uses;
  assert.equal(uses('shared-sky').stem, 3);
  assert.equal(uses('stem-leaf').stem, 16); // 1 张直接题干图、3 张分组图、12 张同组图
  groups[3].push('shared-none');
  await assert.rejects(f.run(), /pic\.groups\[3\]\[1\] 引用未登记题图 shared-none/);
});

await test('题干图拒绝空组、扁平数组、超长组、错误图片类别及混用旧格式', async t => {
  const f = await fixture(t);
  const q = f.bank.questions[1];
  for (const groups of [[], [[]], ['stem-leaf'], [Array(13).fill('stem-leaf')], [['option-cat']]]) {
    q.pic = { groups };
    await assert.rejects(f.run(), /Schema 校验失败/);
  }
  q.pic = { groups: [['stem-leaf']], assetId: 'shared-sky', n: 1 };
  await assert.rejects(f.run(), /Schema 校验失败/);
});

await test('修订与索引行序无关，且随原始题库字节、图片名和图片字节变化', async t => {
  const f = await fixture(t);
  const baseline = (await f.run()).summary.revision;
  f.imageIndex.assets.reverse();
  assert.equal((await f.run()).summary.revision, baseline);
  assert.notEqual((await f.run({ bankBytes: Buffer.concat([f.bytes(), Buffer.from('\n')]) })).summary.revision, baseline);
  await rm(path.join(f.imageRoot, 'shared/shared-sky.jpg'));
  f.imageIndex.assets.find(asset => asset.id === 'shared-sky').file = 'shared/shared-sky.jpeg';
  const sky = path.join(f.imageRoot, 'shared/shared-sky.jpeg');
  await writeFile(sky, jpg);
  const renamed = (await f.run()).summary.revision;
  assert.notEqual(renamed, baseline);
  await writeFile(sky, await sharp({ create: { ...rgb, background: '#0066ff' } }).jpeg().toBuffer());
  assert.notEqual((await f.run()).summary.revision, renamed);
});

await test('严格形状、日期、ID、可见答案、索引及全部引用错误均被拒绝', async t => {
  const cases = [
    ['UTF-8', f => f.run({ bankBytes: Buffer.from([0xff]) }), /UTF-8 JSON/],
    ['未知字段', f => { f.bank.questions[0].unknown = true; return f.run(); }, /Schema 校验失败/],
    ['错误图片角色', f => { f.bank.questions[0].stemImage = 'option-cat'; return f.run(); }, /Schema 校验失败/],
    ['无效日期', f => { f.bank.bankVersion = '2026-02-30.1'; return f.run(); }, /日期无效/],
    ['重复题号', f => { f.bank.questions[1].id = f.bank.questions[0].id; return f.run(); }, /ID 重复/],
    ['正误重叠', f => { f.bank.questions[0].wrong[0] = ' 甲 '; return f.run(); }, /正确项与干扰项重叠/],
    ['同组等价字符', f => { f.bank.questions[0].wrong.splice(0, 2, 'é', 'e\u0301'); return f.run(); }, /同一答案组存在重复/],
    ['图片选项越界', f => { f.bank.questions[0].optionImages.wrong[4] = 'option-cat'; return f.run(); }, /optionImages\.wrong\.4 越界/],
    ['缺少直接题干图', f => { f.bank.questions[0].stemImage = 'stem-none'; return f.run(); }, /stemImage 引用未登记题图/],
    ['缺少第二组题干图', f => { f.bank.questions[1].pic.b.assetId = 'shared-none'; return f.run(); }, /pic\.b\.assetId 引用未登记题图/],
    ['缺少图形答案', f => { f.bank.questions[2].correct[0] = 'option-none'; return f.run(); }, /correct 引用未登记题图/],
    ['重复图号', f => { f.imageIndex.assets.push(f.imageIndex.assets[0]); return f.run(); }, /题图索引 ID 或文件重复/],
    ['路径穿越', f => { f.imageIndex.assets[0].file = 'option/../option/option-apple.png'; return f.run(); }, /题图索引路径/],
  ];
  for (const [name, run, pattern] of cases) await t.test(name, async t => assert.rejects(run(await fixture(t)), pattern));
});

await test('三答案特征题可入库但不能替代四答案保底池', async t => {
  const f = await fixture(t);
  // 保留四答案题时，新增三答案题应通过校验。
  const four = f.bank.questions.find(q => q.grade === 1 && q.subject === 'math' && q.type === 'feature');
  f.bank.questions.push({ ...structuredClone(four), id: 99999, stem: '三答案测试题', correct: ['甲', '乙', '丙'] });
  await f.run();
  // 删除该组合的四答案题后，三答案题不可冒充四人全对轮题源。
  f.bank.questions = f.bank.questions.filter(q => q !== four);
  await assert.rejects(f.run(), /1\/math：缺少全对\/三正确题池/);
});

await test('普通、全错、特征和既有保底池分别阻断构建', async t => {
  const cases = [
    [q => q.grade === 1 && q.subject === 'math', /1\/math：缺少年级\/科目组合/],
    [q => q.grade === 1 && q.subject === 'math' && q.type === 'single', /1\/math：缺少全错题池/],
    [q => q.grade === 1 && q.subject === 'math' && q.type === 'feature', /1\/math：缺少全对\/三正确题池/],
    [q => q.grade === 3 && q.subject === 'science' && q.legacy?.poolKey, /3\/science：缺少反向题保底池/],
    [q => q.grade === 3 && q.subject === 'chinese' && q.knowledge === '关联词搭配', /3\/chinese：缺少关联词保底池/],
    [q => q.grade === 4 && q.subject === 'computer' && q.type === 'multi', /4\/computer：缺少计算机双正确多选保底池/],
    [q => q.grade === 1 && q.subject === 'science' && q.type === 'image', /1\/science：缺少图片题保底池/],
  ];
  const f = await fixture(t);
  for (const [remove, pattern] of cases) {
    const bank = draft();
    bank.questions = bank.questions.filter(q => !remove(q));
    await assert.rejects(f.run({ bankBytes: Buffer.from(JSON.stringify(bank)) }), pattern);
  }
  const math = f.bank.questions.find(q => q.grade === 1 && q.subject === 'math' && q.type === 'single');
  math.wrong = ['戊', '己'];
  await assert.rejects(f.run(), /1\/math：缺少普通题池/);
});

await test('图集可增删；未登记、丢失、伪装及截断 PNG/JPG 阻断', async t => {
  const f = await fixture(t);
  const file = 'stem/stem-extra.png';
  const other = path.join(f.imageRoot, file);
  await writeFile(other, png);
  await assert.rejects(f.run(), /未登记题图/);
  f.imageIndex.assets.push({ id: 'stem-extra', file });
  assert.equal((await f.run()).summary.imageCount, 8);
  await writeFile(other, jpg);
  await assert.rejects(f.run(), /实际格式不符/);
  await writeFile(other, png.subarray(0, Math.floor(png.length * 0.55)));
  await assert.rejects(f.run(), /无法完整解码/);
  await writeFile(other, png.subarray(0, -1));
  await assert.rejects(f.run(), /PNG.*IEND/);
  await rm(other);
  await assert.rejects(f.run(), /题图索引文件缺失/);
  f.imageIndex.assets.pop();
  const jpeg = path.join(f.imageRoot, 'shared/shared-sky.jpg');
  await writeFile(jpeg, jpg.subarray(0, Math.floor(jpg.length * 0.9)));
  await assert.rejects(f.run(), /无法完整解码/);
  await writeFile(jpeg, jpg);
  assert.equal((await f.run()).summary.imageCount, 7);
});

await test('正式图库独立于历史资料，增删未引用的已登记图会更新修订号', async t => {
  assert.match(defaults.imageRoot.replaceAll('\\', '/'), /\/04_配置\/游戏配置\/question-images$/);
  const f = await fixture(t);
  const original = await f.run();
  const asset = { id: 'stem-extra', file: 'stem/stem-extra.png' };
  const imagePath = path.join(f.imageRoot, asset.file);
  await writeFile(imagePath, png);
  f.imageIndex.assets.push(asset);
  const added = await f.run();
  assert.deepEqual(added.bank, original.bank);
  assert.notEqual(added.summary.revision, original.summary.revision);
  assert.equal(added.summary.imageCount, original.summary.imageCount + 1);
  assert.equal(added.summary.referencedImageCount, original.summary.referencedImageCount);
  assert.deepEqual(added.summary.images.find(item => item.id === asset.id).uses,
    { stem: 0, optionCorrect: 0, optionWrong: 0 });
  await rm(imagePath);
  f.imageIndex.assets.pop();
  const removed = await f.run();
  assert.deepEqual(removed.summary, original.summary);
});

await test('写盘只发生在验证和模板检查之后；坏草稿不覆盖既有产物', async t => {
  const f = await fixture(t);
  const input = {
    bank: path.join(f.dir, 'bank.json'), schema: defaults.schema, imageRoot: f.imageRoot,
    imageIndex: path.join(f.dir, 'index.json'), template: path.join(f.dir, 'template.html'),
    output: path.join(f.dir, 'dist', 'index.html'), summary: path.join(f.dir, 'dist', 'bank-summary.json'),
  };
  await writeFile(input.bank, f.bytes());
  await writeFile(input.imageIndex, JSON.stringify(f.imageIndex));
  await writeFile(input.template, template);
  const summary = await stageGameBank(input);
  const built = await readFile(input.output, 'utf8');
  assert.ok(built.includes(summary.revision));
  assert.deepEqual(JSON.parse(await readFile(input.summary, 'utf8')), summary);
  await writeFile(input.template, `${template}\n${template}`);
  await assert.rejects(stageGameBank(input), /模板必须且只能/);
  await writeFile(input.template, template.replace('__WITTYBIRD_BANK_PAYLOAD__', '缺占位符'));
  await assert.rejects(stageGameBank(input), /模板必须且只能/);
  await writeFile(input.template, template);
  await writeFile(input.bank, '{}');
  await assert.rejects(stageGameBank(input), /Schema 校验失败/);
  assert.equal(await readFile(input.output, 'utf8'), built);
  assert.deepEqual(JSON.parse(await readFile(input.summary, 'utf8')), summary);
  assert.equal(await readFile(input.template, 'utf8'), template);
  await assert.rejects(stageGameBank({ ...input, output: input.template }), /不可覆盖源文件/);
});

await test('站点图库路径与摘要同步且只输出已校验的原始字节', async t => {
  const f = await fixture(t);
  const input = {
    bank: path.join(f.dir, 'bank.json'), imageRoot: f.imageRoot,
    imageIndex: path.join(f.dir, 'index.json'), template: path.join(f.dir, 'template.html'),
    output: path.join(f.dir, 'dist', 'index.html'), summary: path.join(f.dir, 'dist', 'workbench', 'bank-summary.json'),
    publishImages: true,
  };
  await writeFile(input.bank, f.bytes());
  await writeFile(input.imageIndex, JSON.stringify(f.imageIndex));
  await writeFile(input.template, template);
  const summary = await stageGameBank(input);
  for (const image of summary.images) {
    const bytes = await readFile(path.join(path.dirname(input.summary), image.path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), image.sha256);
  }
  await assert.rejects(stageGameBank(input), /正式题图发布目录必须是干净的构建目录/);
});
