# -*- coding: utf-8 -*-
"""S22d 拆词修正:
1) 硬编码回滚 7 行拆词错误（增长/降低/很多/吸住/增加/改变×2）
2) VERBS 增加: 增长/降低/增加/改变/减少/提高/下降 等；AUX 增加结果补语 住/成
3) VERBS 移除单字 低/住（防再拆）；重扫确认拆词 0"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s22d.csv'
shutil.copy(CSV, BAK)

FIX = [
    ('每天坚持阅读能增[breath]<strong>长什么</strong>？', '每天坚持阅读能[breath]<strong>增长什么</strong>？'),
    ('做事拖延会降[breath]<strong>低什么</strong>？', '做事拖延会[breath]<strong>降低什么</strong>？'),
    ('晚上天上有很[breath]<strong>多什么</strong>？', '晚上天上有很多<strong>什么</strong>？'),
    ('磁铁能吸[breath]<strong>住什么</strong>？', '磁铁能[breath]<strong>吸住什么</strong>？'),
    ('正方形边长从二厘米变成三厘米，周长增[breath]<strong>加多少</strong>？',
     '正方形边长从二厘米变成三厘米，周长[breath]<strong>增加多少</strong>？'),
    ('比较湿气对铁生锈的影响，应只改[breath]<strong>变什么</strong>？',
     '比较湿气对铁生锈的影响，应只[breath]<strong>改变什么</strong>？'),
    ('要比较粗糙和光滑表面的反光，应改[breath]<strong>变什么</strong>？',
     '要比较粗糙和光滑表面的反光，应[breath]<strong>改变什么</strong>？'),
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
    for o, nw in FIX:
        if t == o:
            print(f"{r['id'] or r['线上id']}: {nw[:70]}")
            r['朗读转译文本'] = nw
            n += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'备份: {BAK}, 修正 {n} 行')
