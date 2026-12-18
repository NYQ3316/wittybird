# -*- coding: utf-8 -*-
"""S23b: 修正 stem 尾 [breath] 导致 CAT 判定失效的 2 行"""
import csv, sys, io, os, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s23b.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)

FIX = {
    '地球上物体都受到向下的力，[breath]<strong>叫什么现象</strong>？':
        '地球上物体都受到向下的力，[breath]<strong>叫什么</strong>？',
    '动物外形像另一种生物或物体，[breath]<strong>这叫什么现象</strong>？':
        '动物外形像另一种生物或物体，[breath]<strong>这叫什么</strong>？',
}
rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())
n = 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if t in FIX:
        r['朗读转译文本'] = FIX[t]
        n += 1
with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
ok = sum(1 for r in back if r['朗读转译文本'] in FIX.values())
print(f'修正 {n} 行；读回验证 {ok}/2')
