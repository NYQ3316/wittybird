# -*- coding: utf-8 -*-
"""深度分析第二步：逐前字样例审读，确定哪些族可规则化（动词入块）、哪些需定夺"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

# 只看 stress = 单字疑问词（什么/多少/几）——几个/几天/几只 等多字疑问短语是完整落点，不在此列
pat = re.compile(r'([一-龥]{1,4})<strong>(什么|多少|几)</strong>？')

groups = {}
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        # 取 stress 前最多 4 字上下文
        key = m.group(1)[-2:]
        groups.setdefault(key, []).append((r['id'] or r['线上id'], m.group(1), t[:80]))

# 前二字组合频次（看动词词根）
roots = Counter({k: len(v) for k, v in groups.items()})
total = sum(roots.values())
print(f'stress=单字(什么/多少/几): {total} 处，{len(roots)} 种前二字\n')
print('前二字 top50:')
for k, v in roots.most_common(50):
    print(f'  {k}: {v}')
print()
print('== 前字含糊样例审读 ==')
for k in ['的了', '的什', '之分', '二什', '什么', '多少', '和什', '得什', '多什', '少什', '明什', '容什', '期什', '现什', '指什', '出什', '作什', '像什', '持什', '要什', '们什', '道什', '常什', '着什']:
    if k in groups:
        rid, pre, t = groups[k][0]
        print(f'  [{k}×{len(groups[k])}] {rid} | {t}')
