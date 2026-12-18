# -*- coding: utf-8 -*-
"""S20 词组释义族（用户点名 403004025）：
单词 Turn left. 的意思是向什么转。 → 词组 Turn left. [breath]的意思是[breath]<strong>向哪边转</strong>？
四项修改: 问法病句(向什么转。→向哪边转？) / 判断词语(单词→词组) /
断句(英文词组后+的意思是后各加[breath]) / 完整提问(stress=向哪边转)
同款:
- 301006042 陈述句尾同款: 禁止的意思是什么。 → 断句+stress(什么)+句号改问号
- 403024028 词组误用同款: 单词 Excuse me. → 词组 Excuse me.（仅改判断词语）"""
import csv, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s20.csv'
shutil.copy(CSV, BAK)

FIX = [
    ('单词 Turn left. 的意思是向什么转。',
     '词组 Turn left. [breath]的意思是[breath]<strong>向哪边转</strong>？'),
    ('加油站里写着禁止烟火，禁止的意思是什么。',
     '加油站里写着禁止烟火，禁止[breath]的意思是[breath]<strong>什么</strong>？'),
    ('单词 Excuse me. 在问路之前说，[breath]<strong>表示</strong>？',
     '词组 Excuse me. 在问路之前说，[breath]<strong>表示</strong>？'),
]

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

n = 0
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    t = r['朗读转译文本']
    for old, new in FIX:
        if t == old:
            print(f"{r['id'] or r['线上id']}: {new}")
            r['朗读转译文本'] = new
            n += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'备份: {BAK}, 修复 {n} 行')
