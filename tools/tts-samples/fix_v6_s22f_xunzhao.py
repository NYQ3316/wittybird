# -*- coding: utf-8 -*-
"""S22f: 修复「寻找」被拆词 1 行（404029013）"""
import csv, shutil, sys, io, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s22f.csv'

if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防覆盖）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

OLD = '要先寻[breath]<strong>找什么</strong>？'
NEW = '要先[breath]<strong>寻找什么</strong>？'

n = 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if OLD in t:
        r['朗读转译文本'] = t.replace(OLD, NEW)
        n += 1
        print('改:', r.get('id') or r.get('线上id'), '->', r['朗读转译文本'][:60])

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
ok = sum(1 for r in back if NEW in r.get('朗读转译文本', ''))
left = sum(1 for r in back if '寻[breath]' in r.get('朗读转译文本', ''))
print(f'修改 {n} 行；读回验证新形态 {ok} 行、旧形态残留 {left} 行')
