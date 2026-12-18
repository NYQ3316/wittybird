# -*- coding: utf-8 -*-
"""S26: 句首英文单词加气口（用户点名：apple 属于… → [breath]apple 属于…）
规则：朗读转译文本以 ASCII 字母开头且未带 [breath] 前缀 → 句首加 [breath]
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s26.csv'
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
    if r.get('语音状态') == '已下线':
        continue
    if re.match(r'^[A-Za-z]', t) and not t.startswith('[breath]'):
        r['朗读转译文本'] = '[breath]' + t
        n += 1
with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print('加句首气口:', n, '行')

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = [r for r in live if re.match(r'^[A-Za-z]', r['朗读转译文本'])]
print('V1 句首 ASCII 无前缀残留:', len(V1), [r.get('id') or r.get('线上id') for r in V1[:5]])
V2 = sum(1 for r in live if r['朗读转译文本'].startswith('[breath]apple 属于<strong>什么类</strong>？'))
print('V2 点名行:', V2)
V3 = sum(1 for r in live if '[breath][breath]' in r['朗读转译文本'][:20])
print('V3 句首气口双写:', V3)
