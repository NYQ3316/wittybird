const assert = require('node:assert/strict');

module.exports = async function (page) {
  const result = await page.evaluate(async () => {
    await document.fonts.ready;

    const stemCases = [
      {
        q: '○○○ 和 ●● 图中一共有几个空心圆？',
        mode: '知识抢答',
        w: 1100,
        h: 162,
        count: 5,
        layout: '上图下文',
      },
      { q: '△ 有几条边？', mode: '升学挑战', w: 1100, h: 162 },
      { q: '□＋6＝10', mode: '组队竞答', w: 1100, h: 178 },
      { q: '□＋6＝10', mode: '错题回顾', w: 1100, h: 178 },
    ];

    const stems = stemCases.map(({ q, mode, w, h }) => {
      const canvas = window.StemLayout.create(
        {stem:q},
        mode,
        w,
        h,
        window.reviewQuestionImages,
      );
      if (!canvas || !canvas.dataset) throw new Error(`StemLayout未返回带dataset的画布：${mode}`);
      return {
        q,
        mode,
        count: canvas.dataset.count,
        layout: canvas.dataset.layout,
        lines: canvas.dataset.lines,
      };
    });

    const values = [
      'Can we swap?',
      'Do you want to trade?',
      '负数时间：－12时，中文和声调：你好，nǐ hǎo。',
    ];
    const fit = window.AnswerLayout.fit(values, 242, 126, 'sans-serif', '900', '知识抢答');

    if (!fit || !Array.isArray(fit.lines) || fit.lines.length !== values.length) {
      throw new Error('AnswerLayout.fit未返回与选项对应的二维lines');
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = `900 ${fit.size}px sans-serif`;

    const answerChecks = fit.lines.map((lines, i) => {
      if (!Array.isArray(lines) || lines.length < 1 || lines.length > 2) {
        throw new Error(`选项${i}行数不在1至2行范围内`);
      }
      if (lines.join('').replace(/\s+/g, '').trim() !== values[i].replace(/\s+/g, '').trim()) {
        throw new Error(`选项${i}内容丢失或被改写`);
      }
      if (lines.some((line) => ctx.measureText(line).width > 242 + 0.01)) {
        throw new Error(`选项${i}超出净宽`);
      }
      return true;
    });

    if (!(fit.size > 0) || !(fit.lineHeight > 0) || Math.max(...fit.lines.map(row=>row.length))*fit.lineHeight>126) {
      throw new Error('答案字号或行高不合法');
    }

    return { stems, fit, answerChecks };
  });

  assert.equal(String(result.stems[0].count), '5');
  assert.equal(result.stems[0].layout, '上图下文');
  assert.ok(result.stems.slice(1).every(s=>s.layout==='正文'));
  assert.ok(result.stems.every((stem) => stem.lines !== undefined));
  assert.ok(result.answerChecks.every(Boolean));
};
