# -*- coding: utf-8 -*-
"""S19 数位分解族（用户点名 202001002）：
三十五里面有几个十和<strong>几个一</strong>？ → 三十五里面，有几个十[breath]<strong>和几个一</strong>？
A) 并列结构: 主语后逗号 + 前支出块 + [breath] + 「和几个N」入块（4 行，逐行精确替换）
B) 单一疑问: 数字主语后逗号，stress=几个N 保持（正则，10 行）
C) 表示/组成结构: 主语后逗号，stress 已完整（2 行，逐行替换）
不动: 已有逗号断句行（102002031）、疑问主语开头 stress 行（402002011）。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s19.csv'
shutil.copy(CSV, BAK)

FIX_A = [
    ('三十五里面有几个十和<strong>几个一</strong>？', '三十五里面，有几个十[breath]<strong>和几个一</strong>？'),
    ('十五里面有一个十和<strong>几个一</strong>？', '十五里面，有一个十[breath]<strong>和几个一</strong>？'),
    ('七加七是一个十和<strong>几个一</strong>？', '七加七，是一个十[breath]<strong>和几个一</strong>？'),
    ('二点四里面有几个一和<strong>几个零点一</strong>？', '二点四里面，有几个一[breath]<strong>和几个零点一</strong>？'),
]
FIX_C = [
    ('五十是由<strong>几个十组成的</strong>？', '五十，是由<strong>几个十组成的</strong>？'),
    ('零点八表示<strong>几个十分之一</strong>？', '零点八，表示<strong>几个十分之一</strong>？'),
]
# B: 主语(汉数字/分数/算式)+里面|里 有<strong>几 → 主语后逗号
PAT_B = re.compile(r'([一-龥]+)(里面|里)有<strong>几')

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

stats = {'A': 0, 'B': 0, 'C': 0, 'D': 0}
changed = []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    t = r['朗读转译文本']
    orig = t
    for old, new in FIX_A:
        if t == old:
            t = new
            stats['A'] += 1
    t2 = PAT_B.sub(r'\1\2，有<strong>几', t)
    if t2 != t:
        stats['B'] += 1
        t = t2
    for old, new in FIX_C:
        if t == old:
            t = new
            stats['C'] += 1
    # 句号后残留空格收拢
    t2 = t.replace('。 ', '。')
    if t2 != t:
        stats['D'] += 1
        t = t2
    if t != orig:
        r['朗读转译文本'] = t
        changed.append((r['id'] or r['线上id'], orig[:70], t[:70]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f"统计: A(并列改造)={stats['A']} B(主语逗号)={stats['B']} C(表示/组成)={stats['C']} D(句号后空格)={stats['D']}")
print(f'共修改 {len(changed)} 行\n')
for rid, old, new in changed:
    print(f'{rid}: {old}')
    print(f'   → {new}')
