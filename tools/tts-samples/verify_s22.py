# -*- coding: utf-8 -*-
"""S22 修复质量验证（只读）"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

# 1. 动词重复检测（bug 特征: X…<strong>X什么</strong>）
pat_dup = re.compile(r'([一-龥])(?:\[breath\])?<strong>\1(?:什么|多少|几|怎样)</strong>？')
dup = [(r['id'] or r['线上id'], r['朗读转译文本'][:80]) for r in live if pat_dup.search(r['朗读转译文本'])]
print('动词重复(bug特征):', len(dup), dup[:3])

# 2. 点名行验证
hit = [r['朗读转译文本'] for r in live if '青蛙小时候' in r['朗读转译文本']]
print('点名行:', hit)

# 3. stress 单字残留统计（还剩哪些前字未处理）
pat = re.compile(r'([一-龥])<strong>(什么|多少|几|怎样)</strong>？')
left = Counter()
ex = {}
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        left[m.group(1)] += 1
        ex.setdefault(m.group(1), (r['id'] or r['线上id'], t[:75]))
print('剩余单字stress总数:', sum(left.values()), '，涉及', len(left), '种前字')
for k, v in left.most_common(20):
    rid, t = ex[k]
    print(f'  {k}×{v}: {rid} | {t}')
