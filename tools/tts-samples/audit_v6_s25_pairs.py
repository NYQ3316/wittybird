# -*- coding: utf-8 -*-
"""S25 泛审计：所有 stress 前字+块首字组合（人工审读找切词残余）"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

pat = re.compile(r'([一-龥])<strong>([一-龥])')
pairs = Counter()
ex = {}
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        p = m.group(1) + m.group(2)
        pairs[p] += 1
        ex.setdefault(p, (r.get('id') or r.get('线上id'), t[:70]))

out = open('audit_s25_out.txt', 'w', encoding='utf-8')
out.write('组合总数: %d\n' % len(pairs))
for k, v in pairs.most_common():
    rid, t = ex[k]
    out.write('%s x%d | %s | %s\n' % (k, v, rid, t))
out.close()
print('组合总数:', len(pairs), '-> audit_s25_out.txt')
# 高频前 40
for k, v in pairs.most_common(40):
    print(k, v)
