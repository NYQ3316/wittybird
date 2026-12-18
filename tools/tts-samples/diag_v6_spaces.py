# -*- coding: utf-8 -*-
"""全局空格残留分型（只读）：
1) 全角空格（U+3000）——逐行列出
2) 汉字-汉字间半角空格 —— 数字转换残留，待收拢
3) 汉字-空格-英文 —— 合法（AABB 式、单词引导等），不动"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

fw = []
hanspace = []
for r in live:
    t = r['朗读转译文本']
    rid = r['id'] or r['线上id']
    if '\u3000' in t:
        m = re.search(r'.{0,15}\u3000.{0,15}', t)
        fw.append((rid, m.group(0)))
    if re.search(r'[一-龥] [一-龥]', t):
        hanspace.append(rid)

print(f'全角空格: {len(fw)} 行')
for rid, ctx in fw:
    print(f'  {rid} | {repr(ctx)}')
print(f'汉字-汉字半角空格: {len(hanspace)} 行')
