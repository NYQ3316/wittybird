# -*- coding: utf-8 -*-
"""S32: 关联词关系题统一化（用户点名）
点名：宁可[breath]也不表示<strong>的关系是</strong>？ → 关联词，宁可[breath]也不，<strong>表示的关系是</strong>？
规则：X[breath]Y表示<strong>的关系是</strong>？ → 关联词，X[breath]Y，<strong>表示的关系是</strong>？
  ① 句首加「关联词，」提示考查点；② 后半关联词后加逗号断句；③ 表示的关系是 完整入块
变体 1074（句中提取）：只做 ②③，不加句首提示
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s32.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

P = re.compile(r'^([^<，\[\]]{1,12})\[breath\]([^<，\[\]]{1,8})表示<strong>的关系是</strong>？$')
n1, n2 = 0, 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    m = P.match(t)
    if m:
        x, y = m.group(1), m.group(2)
        r['朗读转译文本'] = f'关联词，{x}[breath]{y}，<strong>表示的关系是</strong>？'
        n1 += 1
    elif t.endswith('表示<strong>的关系是</strong>？') and '关联词' not in t:
        # 句中变体：只做断句 + 完整入块
        r['朗读转译文本'] = t.replace('表示<strong>的关系是</strong>？', '，<strong>表示的关系是</strong>？')
        n2 += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'关联词对统一化: {n1} 行；句中变体: {n2} 行')

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = [r['朗读转译文本'][:50] for r in live if re.search(r'表示<strong>的关系是</strong>？$', r['朗读转译文本'])]
print('V1 旧块尾形态残留:', V1)
V2 = sum(1 for r in live if r['朗读转译文本'] == '关联词，宁可[breath]也不，<strong>表示的关系是</strong>？')
print('V2 点名行:', V2)
V3 = sum(1 for r in live if r['朗读转译文本'].startswith('关联词，') and '<strong>表示的关系是</strong>？' in r['朗读转译文本'])
print('V3 新形态总数:', V3)
