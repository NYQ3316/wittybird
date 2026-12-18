# -*- coding: utf-8 -*-
"""S29b: 三处补丁（504012025 逗号出块 / 604020023 富含回流 / 607008014 米开朗基罗）"""
import csv, shutil, sys, io, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s29b.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)

FIX = {
    '用钢丝钳剪铁丝，手离支点远、刀口离支点近<strong>，钢丝钳属于</strong>？':
        '用钢丝钳剪铁丝，手离支点远、刀口离支点近，<strong>钢丝钳属于</strong>？',
    '下列食物中，富<strong>含蛋白质的是</strong>？':
        '下列食物中，<strong>富含蛋白质的是</strong>？',
    '文艺复兴三杰是达·芬奇、米<strong>开朗基罗和谁</strong>？':
        '文艺复兴三杰是达·芬奇、<strong>米开朗基罗和谁</strong>？',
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
print(f'修正 {n} 行；读回 {ok}/3')
