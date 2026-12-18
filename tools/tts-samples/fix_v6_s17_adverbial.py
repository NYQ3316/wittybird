# -*- coding: utf-8 -*-
"""S17 状语疑问出强调块（用户点名 104002008）：
下面<strong>什么情况下会有影子</strong>？ → 下面什么情况下，<strong>会有影子</strong>？
规则: stress 块 = 状语疑问（什么方法/什么方式/什么情况下/什么时候/怎样时）+ 谓语大块
  → 状语移出 stress、补逗号、stress 收窄到谓语。
不动: 「怎样…」开头的疑问主体行（怎样做更安全 等，条件已在 stress 外，形态合规）。"""
import csv, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s17.csv'
shutil.copy(CSV, BAK)

FIX = [
    # (旧, 新)
    ('下面<strong>什么情况下会有影子</strong>？', '下面什么情况下，<strong>会有影子</strong>？'),
    ('<strong>什么时候天会变黑</strong>？', '什么时候，<strong>天会变黑</strong>？'),
    ('用<strong>什么方法能把沙子和水分离</strong>？', '用什么方法，<strong>能把沙子和水分离</strong>？'),
    ('用<strong>什么方法能把盐从盐水里分离出来</strong>？', '用什么方法，<strong>能把盐从盐水里分离出来</strong>？'),
    ('鸟类用<strong>什么方式繁殖后代</strong>？', '鸟类用什么方式，<strong>繁殖后代</strong>？'),
    ('蜜蜂通过<strong>什么方式传递蜜源信息</strong>？', '蜜蜂通过什么方式，<strong>传递蜜源信息</strong>？'),
    ('自来水厂常用<strong>什么方法杀灭细菌</strong>？', '自来水厂常用什么方法，<strong>杀灭细菌</strong>？'),
    ('河面<strong>怎样时，能看清水里的树影</strong>？', '河面怎样时，<strong>能看清水里的树影</strong>？'),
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
