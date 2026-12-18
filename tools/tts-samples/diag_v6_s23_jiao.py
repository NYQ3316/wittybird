# -*- coding: utf-8 -*-
"""S23 诊断：点名行定位 + 三类断句/残缺问法普查
A 类：点名族 —— stress 块以「叫」结尾（动词在块尾、疑问词缺失）
B 类：stress 块以其他动词结尾且后无疑问词（…叫/称/为/是 等）
C 类：全库「叫」结尾 stress 残缺问法（…叫？/ 叫？形态）
"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s23_out.txt', 'w', encoding='utf-8')

def w(*a):
    print(*a, file=out)

# 点名行
w('=== 点名行 ===')
for r in live:
    t = r['朗读转译文本']
    if '水蒸气' in t and '变成冰' in t:
        w(r.get('id') or r.get('线上id'), '|', r.get('科目'), '|', t)

# A 类：stress 块以「叫」结尾
w('\n=== A 类 stress 块以「叫」结尾 ===')
A = re.compile(r'<strong>([^<]*叫)</strong>？')
a = []
for r in live:
    t = r['朗读转译文本']
    for m in A.finditer(t):
        a.append((r.get('id') or r.get('线上id'), r.get('科目'), r.get('题型'), t))
        break
w('数量:', len(a))
for x in a:
    w(x[0], '|', x[1], '|', x[2], '|', x[3][:80])

# B 类：stress 块以常见动词结尾（叫除外）
w('\n=== B 类 stress 块以其他动词结尾（叫除外） ===')
B = re.compile(r'<strong>([^<]*(?:称|为|做|叫做|是))</strong>？')
b = []
for r in live:
    t = r['朗读转译文本']
    for m in B.finditer(t):
        inner = m.group(1)
        # 排除块内已有疑问词的合法形态（是什么/是多少/叫什么 等疑问词在块尾）
        if not re.search(r'(什么|多少|几|怎样|哪些|哪|吗|对吗)$', inner):
            b.append((r.get('id') or r.get('线上id'), r.get('科目'), r.get('题型'), inner, t))
        break
w('数量:', len(b))
from collections import Counter
c = Counter(x[3][-4:] for x in b)
w('块尾分布:', dict(c.most_common(20)))
for x in b[:60]:
    w(x[0], '|', x[1], '|', x[2], '|', repr(x[3]), '|', x[4][:70])

# C 类：全库问句无疑问词（stress 块后直接 ？ 且块尾非疑问形态）——残缺问法
w('\n=== C 类 stress 块无任何疑问词的问句（残缺问法全普查） ===')
CQ = re.compile(r'<strong>([^<]+)</strong>？')
NOQ = re.compile(r'什么|多少|几|怎样|哪些|哪|吗|对吗|是不是|如何|怎么')
c2 = []
for r in live:
    t = r['朗读转译文本']
    if not t.rstrip().endswith('？'):
        continue
    # 取最后一个 stress 块
    ms = list(CQ.finditer(t))
    if not ms:
        continue
    inner = ms[-1].group(1)
    if not NOQ.search(inner):
        c2.append((r.get('id') or r.get('线上id'), r.get('科目'), r.get('题型'), inner, t))
w('数量:', len(c2))
c3 = Counter(x[3][-3:] for x in c2)
w('块尾三字分布:', dict(c3.most_common(30)))
for x in c2[:80]:
    w(x[0], '|', x[1], '|', x[2], '|', repr(x[3]), '|', x[4][:70])

out.close()
print('done -> diag_s23_out.txt')
