# -*- coding: utf-8 -*-
"""S25b: 三字词二次回流（机械能/化学能/用电器/干电池）"""
import csv, shutil, sys, io, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s25b.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)

FIX = {
    '机<strong>械能': '<strong>机械能',
    '化<strong>学能': '<strong>化学能',
    '各用<strong>电器': '各<strong>用电器',
    '干<strong>电池': '<strong>干电池',
}
rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())
n = 0
for r in rows:
    t = r.get('朗读转译文本', '')
    new_t = t
    for old, new in FIX.items():
        new_t = new_t.replace(old, new)
    if new_t != t:
        r['朗读转译文本'] = new_t
        n += 1
with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
res = sum(1 for r in live for s in FIX if s in r['朗读转译文本'])
print(f'修正 {n} 行；残留 {res}')
