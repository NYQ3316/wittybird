# -*- coding: utf-8 -*-
"""L2 终检「strong乱」甄别（只读）：
1. count('<strong>') > 2 的行 —— 可能是合法多强调块
2. </strong>[breath]<strong> 相邻强调块的行
输出按形态分组与样例。"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))

g_multi = []   # strong>2
g_adj = []     # </strong>[breath]<strong>
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    t = r['朗读转译文本']
    rid = r['id'] or r['线上id']
    if t.count('<strong>') > 2:
        g_multi.append((rid, r['grade'], r['subject'], t))
    if '</strong>[breath]<strong>' in t:
        g_adj.append((rid, r['grade'], r['subject'], t))

print(f'== strong>2: {len(g_multi)} 行 ==')
for rid, g, s, t in g_multi[:12]:
    print(f'{rid}({g}{s}): {t[:110]}')
print(f'\n== </strong>[breath]<strong>: {len(g_adj)} 行 ==')
for rid, g, s, t in g_adj[:12]:
    print(f'{rid}({g}{s}): {t[:110]}')

# strong>2 行的科目/年级分布
from collections import Counter
print('\nstrong>2 分布:', Counter((g, s) for _, g, s, _ in g_multi).most_common())
print('相邻分布:', Counter((g, s) for _, g, s, _ in g_adj).most_common())

# 相邻强调块中间是否只有一个 [breath]（合法）还是直接相邻无气口
adj_nobreath = [x for x in g_adj if '</strong><strong>' in x[3]]
print(f'\n直接相邻无气口 </strong><strong>: {len(adj_nobreath)} 行')
for rid, g, s, t in adj_nobreath[:10]:
    print(f'{rid}({g}{s}): {t[:110]}')
