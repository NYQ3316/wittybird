# -*- coding: utf-8 -*-
"""扫描病句相关行的当前形态（只读诊断）"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
rows = []
with open(CSV, encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        rows.append(r)

pat = re.compile(r'这句话|这个句子|这一句|的毛病')
groups = {}
examples = {}
for r in rows:
    t = r['朗读转译文本']
    if not pat.search(t):
        continue
    live = r.get('语音状态', '') != '已下线'
    if not live:
        continue
    # 分类
    if '这句话<strong>的毛病是</strong>？' in t:
        k = 'A_带这句话带强调'
    elif '<strong>的毛病是</strong>？' in t and '这句话' not in t:
        k = 'B_孤儿强调缺主语'
    elif '的毛病是什么' in t:
        k = 'C_无强调无句号'
    elif re.search(r'的毛病', t):
        k = 'D_其他形态'
    else:
        k = 'E_仅含这句话其他用法'
    groups[k] = groups.get(k, 0) + 1
    examples.setdefault(k, []).append((r['id'], t))

total = 0
for k in sorted(groups):
    total += groups[k]
    print(f'== {k}: {groups[k]} 行 ==')
    for i, (rid, t) in enumerate(examples[k][:5]):
        print(f'  {rid}: {t[:90]}')
print(f'\nTOTAL live: {total}')
