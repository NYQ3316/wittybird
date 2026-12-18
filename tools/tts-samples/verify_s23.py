# -*- coding: utf-8 -*-
"""S23 全库终检（只读）：标签/气口/叫族/切断/重复"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
N = 0

def chk(name, bad, show=3):
    global N
    N += 1
    print(f'{N}. {name}: {len(bad)}')
    for x in bad[:show]:
        print('   ', x)

# 1 标签平衡
bad = []
for r in live:
    t = r['朗读转译文本']
    if t.count('<strong>') != t.count('</strong>'):
        bad.append((r['id'] or r['线上id'], t[:60]))
chk('strong 标签不平衡', bad)

# 2 气口异常
bad = [(r['id'] or r['线上id'], r['朗读转译文本'][:60]) for r in live
       if '[breath][breath]' in r['朗读转译文本'] or '[breath]<strong>，' in r['朗读转译文本']
       or '。[breath]<strong>' in r['朗读转译文本'] or '<strong>[breath]' in r['朗读转译文本']]
chk('气口异常(breath双写/标点错位)', bad)

# 3 叫族残缺残留（白名单外）
SKIP_TXT = set(['下面<strong>哪些会叫</strong>？', '<strong>什么会喵喵叫</strong>？',
                '<strong>什么动物会汪汪叫</strong>？', '<strong>什么动物会喵喵叫</strong>？',
                '<strong>什么小动物会飞，也常站在树上叫</strong>？',
                '<strong>什么常在田边跳，也常在水边叫</strong>？',
                '<strong>什么动物常在一大早大声叫</strong>？',
                '图里<strong>什么会汪汪叫</strong>？',
                '谁<strong>常在水边跳来跳去，还会叫</strong>？',
                '夏夜在水边常会听到[breath]<strong>谁在叫</strong>？'])
A = re.compile(r'<strong>[^<]*叫</strong>？')
bad = [(r['id'] or r['线上id'], r['朗读转译文本'][:70]) for r in live
       if A.search(r['朗读转译文本']) and r['朗读转译文本'] not in SKIP_TXT]
chk('叫族块尾残缺(白名单外)', bad)

# 4 叫族新形态分布
pat_new = re.compile(r'<strong>((?:这)?叫)(什么|什么现象)</strong>？')
c = Counter()
for r in live:
    for m in pat_new.finditer(r['朗读转译文本']):
        c[m.group(1) + m.group(2)] += 1
print('4. 叫族新形态分布:', dict(c))

# 5 疑问词完整度：叫族新形态行句内应有疑问词
bad = []
for r in live:
    t = r['朗读转译文本']
    if pat_new.search(t):
        seg = t.split('<strong>')[-1]
        if not re.search(r'什么|多少|几|怎样|哪些|哪|吗', seg):
            bad.append((r['id'] or r['线上id'], t[:70]))
chk('叫族新形态缺疑问词', bad)

# 6 点名行
hit = [(r['id'] or r['线上id'], r['朗读转译文本']) for r in live if '水蒸气直接变成冰' in r['朗读转译文本']]
print('5. 点名行:', hit)

# 7 双 strong / 重叠
bad = [(r['id'] or r['线上id'],) for r in live if r['朗读转译文本'].count('<strong>') > 2
       or '</strong>[breath]<strong>' in r['朗读转译文本']]
chk('多strong/相邻强调块', bad)

# 8 叫族 breath 抽检：stem 尾非标点必有 breath
pat_b = re.compile(r'([一-龥])<strong>((?:这)?叫)什么')
bad = [(r['id'] or r['线上id'], r['朗读转译文本'][:70]) for r in live if pat_b.search(r['朗读转译文本'])]
chk('叫族缺气口(prev=汉字)', bad)

print('\n终检完成')
