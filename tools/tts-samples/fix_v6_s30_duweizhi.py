# -*- coding: utf-8 -*-
"""S30: 读音考查题「词语不读」定位化（用户点名 S30）
点名：刚正不阿的阿[breath]<strong>读什么</strong>？ → 词语中[breath]第4个字<strong>读什么</strong>？
规则：原题「词语」的「字」读什么 → 转译不读词语、不读考查字，改说 词语中[breath]第N个字<strong>读什么</strong>？
  N = 考查字在词语中的序号（屏幕上词语可见，孩子按位定位）
范围：转译形态 ^词语的字[breath]<strong>读什么</strong>？$ 的行；
  括号模板（X在词语中）、判断题、拼音书写题、找读音陈述题 不动
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s30.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

FORM = re.compile(r'^([一-龥]{1,6})的([一-龥])\[breath\]<strong>读什么</strong>？$')
OP = re.compile(r'「([一-龥]{1,6})」的「([一-龥])」读什么？')

n, skip = 0, []
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    m = FORM.match(t)
    if not m:
        continue
    word, ch = m.group(1), m.group(2)
    o = r.get('原题目', '')
    mo = OP.search(o)
    if not mo:
        skip.append((r.get('id') or r.get('线上id'), '原题不匹配', o[:40], t[:40]))
        continue
    ow, oc = mo.group(1), mo.group(2)
    if ow != word or oc != ch:
        skip.append((r.get('id') or r.get('线上id'), '词字不一致', o[:40], t[:40]))
        continue
    pos = ow.index(ch) + 1
    r['朗读转译文本'] = f'词语中[breath]第{pos}个字<strong>读什么</strong>？'
    n += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'定位化转换: {n} 行；跳过: {skip}')

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = [r for r in live if FORM.match(r['朗读转译文本'])]
print('V1 旧形态残留:', len(V1))
V2 = [(r.get('id') or r.get('线上id'), r['朗读转译文本']) for r in back
      if r['朗读转译文本'].startswith('词语中[breath]第') and r['朗读转译文本'].endswith('<strong>读什么</strong>？')]
print('V2 新形态落地:', len(V2))
for x in V2:
    print('  ', x)
