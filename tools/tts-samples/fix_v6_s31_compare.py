# -*- coding: utf-8 -*-
"""S31: 数学比较句断句（用户点名：十分之七[breath]和三分之二相比）
规则：数值操作数(>=2字)后、连接词(和/与)前加 [breath]
范围：A和B/与B相比 15 行 + 与…谁小 1 行 + 和…大小相等 1 行 = 17 行
排除：两边之和与第三边（之和为词内）、分子和分母（概念并列）、七和九（单字数）
"""
import csv, shutil, sys, io, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s31.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

PAIRS = [
    ('1866', '一公顷和一平方米相比', '一公顷[breath]和一平方米相比'),
    ('202002016', '四十五和五十四相比', '四十五[breath]和五十四相比'),
    ('202002017', '三十八和八十三相比', '三十八[breath]和八十三相比'),
    ('302004031', '三千八百五十和三千八百零五相比', '三千八百五十[breath]和三千八百零五相比'),
    ('302004032', '六千二百和六千零二十相比', '六千二百[breath]和六千零二十相比'),
    ('402013035', '零点五与零点四九相比', '零点五[breath]与零点四九相比'),
    ('402016014', '五十分米和五百厘米相比', '五十分米[breath]和五百厘米相比'),
    ('502006027', '二分之一和零点四相比', '二分之一[breath]和零点四相比'),
    ('502006028', '五分之三和零点六相比', '五分之三[breath]和零点六相比'),
    ('502006030', '四分之一和九分之一相比', '四分之一[breath]和九分之一相比'),
    ('502007031', '七分之三和七分之四相比', '七分之三[breath]和七分之四相比'),
    ('502007032', '九分之二和五分之二相比', '九分之二[breath]和五分之二相比'),
    ('502007033', '八分之五和四分之三相比', '八分之五[breath]和四分之三相比'),
    ('502007035', '十分之七和三分之二相比', '十分之七[breath]和三分之二相比'),
    ('502007050', '十二分之五和十八分之七相比', '十二分之五[breath]和十八分之七相比'),
    ('402013050', '二点九九与三点零一谁小', '二点九九[breath]与三点零一谁小'),
    ('502007044', '五分之四和十分之八大小相等', '五分之四[breath]和十分之八大小相等'),
]

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())
idmap = {i: (o, w) for i, o, w in PAIRS}
n, miss = 0, []
for r in rows:
    rid = r.get('id') or r.get('线上id')
    if rid not in idmap:
        continue
    o, w = idmap[rid]
    t = r.get('朗读转译文本', '')
    if o in t:
        r['朗读转译文本'] = t.replace(o, w, 1)
        n += 1
    else:
        miss.append((rid, t[:60]))
with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    wr = csv.DictWriter(f, fieldnames=fields)
    wr.writeheader()
    wr.writerows(rows)
print(f'比较句断句: {n}/17 行；未命中: {miss}')

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = sum(1 for r in live if '十分之七[breath]和三分之二相比' in r['朗读转译文本'])
print('V1 点名行:', V1)
V2 = sum(1 for r in live if '[breath][breath]' in r['朗读转译文本'])
print('V2 气口双写:', V2)
