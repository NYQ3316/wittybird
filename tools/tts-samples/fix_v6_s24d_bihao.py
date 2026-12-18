# -*- coding: utf-8 -*-
"""S24d: 比号收拢 —— 转译文本中残留的 ASCII 比号 ` : ` → 「比」
背景：R1 数学符号转换从未覆盖比号，33 行残留（`二 : 三分配` / `四 : 五的比值`）
特例：602021008 符号指代题 → `在三比四中，比号是什么符号？`（R1c 法）
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s24d.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

n = 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线' or ' : ' not in t:
        continue
    rid = r.get('id') or r.get('线上id')
    if rid == '602021008':
        new_t = '在三比四中，比号是<strong>什么符号</strong>？'
    else:
        new_t = t.replace(' : ', '比')
    if new_t != t:
        r['朗读转译文本'] = new_t
        n += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print('修改行数:', n)

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = sum(1 for r in live if ' : ' in r['朗读转译文本'])
print('V1 ` : ` 残留:', V1)
V2 = [r['朗读转译文本'] for r in back if (r.get('id') or r.get('线上id')) == '602021008']
print('V2 符号指代行:', V2)
V3 = [(r.get('id') or r.get('线上id'), r['朗读转译文本'][:60]) for r in live if '比比' in r['朗读转译文本']]
print('V3 比比异常:', len(V3), V3[:5])
