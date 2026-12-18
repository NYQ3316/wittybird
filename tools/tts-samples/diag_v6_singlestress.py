# -*- coding: utf-8 -*-
"""深度分析：stress = 什么/多少/几 单字形态全库普查（只读）
点名形态: 青蛙小时候叫<strong>什么</strong>？ → 青蛙小时候[breath]<strong>叫什么</strong>？
即: 动词留在 stress 外、stress 只有疑问词单字 → 动词应入块 + [breath]。
按 stress 前一字符(动词)分类统计规模。"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

# stress = 单个疑问词（什么/多少/几…），前一字符是中文
pat = re.compile(r'([一-龥])<strong>(什么|多少|几|哪个|哪些|怎么样|怎样|为什么|几只|几条|几个|几次|几天|几年|几岁|几时)</strong>？')

verbs = Counter()
examples = {}
total = 0
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        total += 1
        prev = m.group(1)
        verbs[prev] += 1
        examples.setdefault(prev, []).append((r['id'] or r['线上id'], t[:75]))

print(f'stress=单字疑问词且前邻为中文: {total} 处，涉及 {len(verbs)} 种前字\n')
print('前字分布 top40:')
for k, v in verbs.most_common(40):
    print(f'  {k}: {v}')
print()
print('高频前字样例:')
for k, v in verbs.most_common(15):
    rid, t = examples[k][0]
    print(f'  [{k}×{v}] {rid} | {t}')
