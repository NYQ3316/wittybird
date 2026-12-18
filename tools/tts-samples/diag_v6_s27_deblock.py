# -*- coding: utf-8 -*-
"""S27 诊断：stress 块首「的」家族普查
点名：正确<strong>的态度是</strong>？ → <strong>正确的态度是</strong>？（修饰语回流）
分型：
  D1 逗号+短修饰语+<strong>的…（点名形态：，正确<strong>的态度是）——断裂感最强
  D2 块首「的」其余形态（的英文是/的意思是/的作者是…已定稿惯例）——分类统计供甄别
"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s27_out.txt', 'w', encoding='utf-8')

P = re.compile(r'(，)([一-龥]{1,6})<strong>(的[^<]*)</strong>？')
ALL = re.compile(r'<strong>(的[^<]*)</strong>？')

d1, blocks = [], Counter()
for r in live:
    t = r['朗读转译文本']
    for m in ALL.finditer(t):
        blocks[m.group(1)[:5]] += 1
    m = P.search(t)
    if m:
        d1.append((r.get('id') or r.get('线上id'), r.get('subject'), m.group(2), m.group(3), t))

out.write('=== 块首「的」块形态分布 TOP40 ===\n')
for k, v in blocks.most_common(40):
    out.write('%s x%d\n' % (k, v))
out.write('\n=== D1 逗号+修饰语+块首的 === 数量: %d\n' % len(d1))
for x in d1:
    out.write('%s | %s | 修饰语:%s | 块:%s | %s\n' % x)
out.close()
print('块首的 全部块数:', sum(blocks.values()))
print('D1 逗号+修饰语+的:', len(d1))
