# -*- coding: utf-8 -*-
"""S30b: 补充转换 6 行（开头的字 → 第1个字；月光 → 第2个字）"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s30b.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

FIX = {
    '月光的月[breath]<strong>读什么</strong>？': '词语中[breath]第2个字<strong>读什么</strong>？',
    '数一数开头的数[breath]<strong>读什么</strong>？': '词语中[breath]第1个字<strong>读什么</strong>？',
    '觉得开头的字[breath]<strong>读什么</strong>？': '词语中[breath]第1个字<strong>读什么</strong>？',
    '出门开头的字[breath]<strong>读什么</strong>？': '词语中[breath]第1个字<strong>读什么</strong>？',
    '蓝天开头的字[breath]<strong>读什么</strong>？': '词语中[breath]第1个字<strong>读什么</strong>？',
    '男生开头的字[breath]<strong>读什么</strong>？': '词语中[breath]第1个字<strong>读什么</strong>？',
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
live = [r for r in back if r.get('语音状态') != '已下线']
FORM = re.compile(r'^[一-龥]{1,6}的[一-龥]\[breath\]<strong>读什么</strong>？$')
FORM2 = re.compile(r'^[一-龥]{2,3}开头的(字|[一-龥])\[breath\]<strong>读什么</strong>？$')
V1 = [r['朗读转译文本'][:40] for r in live if FORM.match(r['朗读转译文本']) or FORM2.match(r['朗读转译文本'])]
V2 = sum(1 for r in live if r['朗读转译文本'].startswith('词语中[breath]第'))
print(f'S30b 补充转换: {n} 行；旧形态残留: {V1}；新形态总数: {V2}')
