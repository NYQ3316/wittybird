# -*- coding: utf-8 -*-
"""S23 计划生成：叫族残缺问法分型 + 逐行旧→新形态
分型：
  P1 重构族：块尾=叫、全句无疑问词 → stem[breath]<strong>叫什么(补全)</strong>？
  P2 谁-切断族：块内含 谁（听到被切断）→ stem + <strong>谁…</strong>？
  P3 块首标点族：块以标点开头（，还会叫）→ 标点回 stem + 从句首疑问词重打块
  SKIP：块首即疑问词（哪些会叫/什么会喵喵叫）→ 合法不动
补全：stem 尾为类别名词 → 叫什么；否则 科学 → 叫什么现象；其他 → 叫什么
"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('plan_s23_out.txt', 'w', encoding='utf-8')

A = re.compile(r'<strong>([^<]*叫)</strong>？')
QW = re.compile(r'什么|多少|几|怎样|哪些|哪|吗|对吗|如何|怎么')

# 类别名词：stem 紧邻叫之前已有类别词 → 只补 什么
CAT = re.compile(r'(力|速度|过程|现象|变化|方式|方法|技术|结构|标准|桥|车|坑|城市|定理|程序|文字|发育|步骤|规律|算法|行为|效应|作用)$')

def breath_for(prev):
    if prev == '':
        return '[breath]'
    if prev.endswith('[breath]'):
        return ''
    if prev[-1] in '，。：；、！？」”':
        return ''
    return '[breath]'

p1, p2, p3, skip = [], [], [], []
for r in live:
    t = r['朗读转译文本']
    m = A.search(t)
    if not m:
        continue
    inner = m.group(1)
    head = t[:m.start()]
    rid = r.get('id') or r.get('线上id')
    subj = r.get('subject') or ''
    tail_qw = QW.search(inner)
    if re.match(r'^(什么|哪些|谁)', inner):
        skip.append((rid, subj, t))
        continue
    if '谁' in inner:
        p2.append((rid, subj, t))
        continue
    if not tail_qw:
        # 块内含标点 → 标点回 stem
        pm = re.search(r'^(.*?)([，。、！？；：])', inner)
        if pm and pm.group(1):
            stem = head + pm.group(1) + pm.group(2)
            block = inner[pm.end():]
        else:
            stem = head
            block = inner
        # block 尾应为 叫
        if not block.endswith('叫'):
            p3.append((rid, subj, t, '块尾非叫:' + block))
            continue
        verb_part = block  # 叫(+前缀如 这)
        stem_cat = stem[:-0]  # placeholder
        # stem 紧邻叫之前的部分
        cat = bool(CAT.search(stem.rstrip('，。、；：！？”')) and CAT.search(stem[-6:]))
        # 更准确：看叫前面紧邻的 1-6 字是否类别名词结尾
        pre_call = stem[-6:]
        cat = bool(CAT.search(pre_call))
        if cat:
            comp = '什么'
        elif subj == '科学':
            comp = '什么现象'
        else:
            comp = '什么'
        br = breath_for(stem)
        new = stem + br + '<strong>' + verb_part + comp + '</strong>？'
        p1.append((rid, subj, t, new))

out.write('=== P1 重构族 ===\n')
out.write('数量: %d\n' % len(p1))
for x in p1:
    out.write('%s | %s\n  旧: %s\n  新: %s\n' % (x[0], x[1], x[2], x[3]))
out.write('\n=== P2 谁-切断族 ===\n数量: %d\n' % len(p2))
for x in p2:
    out.write('%s | %s | %s\n' % x)
out.write('\n=== P3 异常 ===\n数量: %d\n' % len(p3))
for x in p3:
    out.write('%s | %s | %s\n' % (x[0], x[1], x[2], x[3]))
out.write('\n=== SKIP 合法 ===\n数量: %d\n' % len(skip))
for x in skip:
    out.write('%s | %s | %s\n' % x)
out.close()

print('P1 重构:', len(p1), '| P2 谁-切断:', len(p2), '| P3 异常:', len(p3), '| SKIP:', len(skip))
# P1 补全分布
from collections import Counter
c = Counter('现象' if '什么现象' in x[3] else ('什么' for _ in [0]).__next__() if False else ('什么' if '什么</strong>' in x[3] else '?') for x in p1)
print('P1 补全分布:', dict(c))
c2 = Counter(x[1] for x in p1)
print('P1 科目分布:', dict(c2))
