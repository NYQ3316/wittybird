# -*- coding: utf-8 -*-
"""S26 诊断：句首英文/字母行普查
点名：apple 属于<strong>什么类</strong>？ → [breath]apple 属于<strong>什么类</strong>？
分型：
  E1 句首英单词（无引导词、无 breath）——点名主族
  E2 已有 [breath] 前缀 —— 跳过
  E3 句首单字母/变量（N极/x比三/拼写题 N, E, C…）——甄别
  E4 句首英文但已有 单词/词组 引导（以汉字开头）——跳过
"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s26_out.txt', 'w', encoding='utf-8')

e1, e2, e3 = [], [], []
for r in live:
    t = r['朗读转译文本']
    if not re.match(r'^[A-Za-z]', t):
        continue
    rid = r.get('id') or r.get('线上id')
    if t.startswith('[breath]'):
        e2.append((rid, t))
    elif re.match(r'^[A-Za-z],', t) or re.match(r'^[A-Za-z] ', t) and len(t.split()[0]) == 1:
        e3.append((rid, t))
    elif re.match(r'^[A-Za-z]{1,2}[\s比]', t):
        e3.append((rid, t))
    else:
        e1.append((rid, r.get('subject'), t))

out.write('=== E1 句首英单词（待加气口）=== 数量: %d\n' % len(e1))
c = Counter(x[1] for x in e1)
out.write('科目分布: %s\n' % dict(c))
for x in e1:
    out.write('%s | %s | %s\n' % x)
out.write('\n=== E2 已有 breath 前缀 === 数量: %d\n' % len(e2))
for x in e2:
    out.write('%s | %s\n' % x)
out.write('\n=== E3 单字母/变量/拼写 === 数量: %d\n' % len(e3))
for x in e3:
    out.write('%s | %s\n' % x)
out.close()
print('E1 句首英单词:', len(e1))
print('E2 已有 breath:', len(e2))
print('E3 单字母/变量/拼写:', len(e3))
print('E1 科目分布:', dict(Counter(x[1] for x in e1)))
