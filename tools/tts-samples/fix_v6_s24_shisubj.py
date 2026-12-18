# -*- coding: utf-8 -*-
"""S24: 数字主语+是+单字疑问词 → 主语[breath]<strong>是+疑问词</strong>？
点名：十个一万是<strong>多少</strong>？ → 十个一万[breath]<strong>是多少</strong>？
S24a 全局规则：数字/数量主语 + 是 + stress(多少|几) → breath + 是入块（68 行）
S24c 甄别硬编码：N3 真问句 13 行（名词主语→S18 逗号式；指的是→动词入块；数学→breath）
N3 病句（需要是/分开是/一律是/施加的是一个 等 ~18 行）不在本轮，仍是待定夺族
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s24.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

NUMCH = re.compile(r'[零一二三四五六七八九十百千万亿两几分数点]')
PA = re.compile(r'([一-龥0-9％\.、]+)是<strong>(多少|几)</strong>？')

# N3 真问句硬编码（名词主语 S18 逗号式 / 指的是 S22 动词入块式 / 数学 breath 式）
HARD = {
    '磁铁的两极是<strong>什么</strong>？': '磁铁的两极，<strong>是什么</strong>？',
    '我国最长的一条河是<strong>什么</strong>？': '我国最长的一条河，<strong>是什么</strong>？',
    '单词 shēn 的最后一个字母是<strong>什么</strong>？': '单词 shēn 的最后一个字母，<strong>是什么</strong>？',
    '空气中约占体积百分之七十八的气体是<strong>什么</strong>？': '空气中约占体积百分之七十八的气体，<strong>是什么</strong>？',
    '二十四节气中排在第一个的是<strong>什么</strong>？': '二十四节气中排在第一个的，<strong>是什么</strong>？',
    '十二生肖中排在第一位的是<strong>什么</strong>？': '十二生肖中排在第一位的，<strong>是什么</strong>？',
    '打开豆角，里面一粒一粒的是<strong>什么</strong>？': '打开豆角，里面一粒一粒的，<strong>是什么</strong>？',
    '冬天清早，草上白白的、像糖一样的一层是<strong>什么</strong>？': '冬天清早，草上白白的、像糖一样的一层，<strong>是什么</strong>？',
    '检验纸巾吸水能力，最直接的观察数据是<strong>什么</strong>？': '检验纸巾吸水能力，最直接的观察数据，<strong>是什么</strong>？',
    '润笔一词指的是<strong>什么</strong>？': '润笔一词[breath]<strong>指的是什么</strong>？',
    '我国古代文房四宝指的是<strong>什么</strong>？': '我国古代文房四宝[breath]<strong>指的是什么</strong>？',
    '国画中的岁寒三友指的是<strong>什么</strong>？': '国画中的岁寒三友[breath]<strong>指的是什么</strong>？',
    '把三十四乘以七加六十六乘以七合在一起是<strong>什么</strong>？': '把三十四乘以七加六十六乘以七合在一起[breath]<strong>是什么</strong>？',
}

n_a, n_c = 0, 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    new_t = t
    if t in HARD:
        new_t = HARD[t]
        n_c += 1
    else:
        def repl(m):
            global n_a
            subj, qw = m.group(1), m.group(2)
            if not NUMCH.search(subj[-4:]):
                return m.group(0)
            n_a += 1
            return subj + '[breath]<strong>是' + qw + '</strong>？'
        new_t = PA.sub(repl, t)
    if new_t != t:
        r['朗读转译文本'] = new_t

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'S24a 数字主语 breath+是入块: {n_a} 行；S24c 真问句硬编码: {n_c} 行')

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']

V1 = sum(1 for r in live if PA.search(r['朗读转译文本']) and NUMCH.search(PA.search(r['朗读转译文本']).group(1)[-4:]))
print('V1 数字主语+是(多少|几) 残留:', V1)

V2 = [r['朗读转译文本'] for r in back if r['朗读转译文本'] == '十个一万[breath]<strong>是多少</strong>？']
print('V2 点名行落地:', len(V2))

V3 = sum(1 for r in back if r['朗读转译文本'] in HARD.values())
print('V3 硬编码落地:', V3, '/', len(HARD))

V4 = sum(1 for r in live if '[breath][breath]' in r['朗读转译文本'])
print('V4 气口双写:', V4)

V5 = sum(1 for r in live if re.search(r'[一-龥]<strong>是(多少|几)</strong>？', r['朗读转译文本']))
print('V5 新形态缺气口(prev=汉字):', V5)
