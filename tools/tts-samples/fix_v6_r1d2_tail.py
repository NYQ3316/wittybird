# -*- coding: utf-8 -*-
"""R1d 补扫：等于是漏网 3 行（待重录 fill）"""
import csv, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_r1d2.csv'
shutil.copy(CSV, BAK)

FIX = {
    '1919': ('二十乘以五等于是什么', '二十乘以五[breath]<strong>等于多少</strong>？'),
    '3454': ('杠杆平衡时，动力乘动力臂等于是<strong>什么</strong>？',
             '杠杆平衡时，动力乘动力臂[breath]<strong>等于多少</strong>？'),
    '5294': ('宽容他人不等于是<strong>什么</strong>？', '宽容他人[breath]<strong>不等于什么</strong>？'),
}

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

n = 0
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    rid = r['id'] or r['线上id']
    if rid in FIX and r['朗读转译文本'] == FIX[rid][0]:
        r['朗读转译文本'] = FIX[rid][1]
        print(f"{rid}: {FIX[rid][0]} -> {FIX[rid][1]}")
        n += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'备份: {BAK}, 修复 {n} 行')
