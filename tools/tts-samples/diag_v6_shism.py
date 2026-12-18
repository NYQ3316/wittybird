# -*- coding: utf-8 -*-
"""「X是<strong>什么</strong>？」831 行亚型分类（只读）"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

pat = re.compile(r'([一-龥][一-龥]{1,14})是<strong>什么</strong>？')

def classify(m):
    s = m.group(1)
    if re.search(r'中(读|念|发|说|唱)是$', s):
        return 'A_多音字/读音双动词(读是)'
    if re.search(r'(比喻|形容|表示|说明|告诉|提醒|警告|赞美)是$', s):
        return 'B_成语解释双动词'
    if re.search(r'(作用|用途|功能|意义|特点)(是[一-龥]{1,6})?是$', s):
        return 'C_作用类双是'
    if re.search(r'(太|和|或|与|跟|把|被|成|向|往|从|得)$', s):
        return 'D_残缺句尾'
    if re.search(r'(应该|可以|需要|必须|会|能|要|想|知道|在|靠|来自|用于|分为|施加)$', s):
        return 'E_动词尾(主语非名词短语)'
    if '的' in s:
        return 'F_名词短语(含的)'
    return 'G_其他'

groups = Counter()
examples = {}
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        k = classify(m)
        groups[k] += 1
        examples.setdefault(k, []).append((r['id'] or r['线上id'], m.group(1), t[:70]))

total = 0
for k in sorted(groups):
    total += groups[k]
    print(f'== {k}: {groups[k]} ==')
    for x in examples[k][:6]:
        print('  ', x[0], '|', x[2])
print('总计:', total)
