# -*- coding: utf-8 -*-
"""定位点名同款：主语 = 「X的YY」名词短语 + 是<strong>什么</strong>？
YY 为名词性词（部首/公式/含义类）。其余亚型（双动词病句等）仅统计不动。"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

# 名词性尾词白名单（主语最后2-3字）
NOUN_TAILS = [
    '部首', '偏旁', '笔顺', '结构', '读音', '声母', '韵母', '音节', '部首',
    '含义', '意思', '作用', '用途', '功能', '意义', '象征', '特点', '特征',
    '名称', '名字', '全名', '颜色', '形状', '单位', '符号', '标志', '别称',
    '大小', '方向', '位置', '面积', '周长', '长度', '高度', '速度', '温度',
    '时间', '答案', '结果', '规律', '依据', '条件', '方法', '方式', '公式',
    '顺序', '规则', '口诀', '要领', '原因', '目的', '用处', '写法', '做法',
    '说法', '叫法', '由来', '来历', '组成', '成分', '内容', '部分', '来源',
]
pat = re.compile(r'([一-龥][一-龥]{1,12})是<strong>什么</strong>？')

target, other = [], []
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        s = m.group(1)
        tail2 = s[-2:]
        hit = any(s.endswith(w) for w in NOUN_TAILS)
        # 排除病句残留：主语内含动词性尾巴（是/用/成/在/靠/会/能/要/需要/用于/分为/又名/牺牲/连接/分开/读/比喻/形容/表示/说明/太/和/并列）
        bad = re.search(r'(是$|用$|成$|在$|靠$|会$|能$|要$|需要$|用于$|分为$|又名$|牺牲$|连接$|分开$|读$|比喻$|形容$|表示$|说明$|太$|和$|并列的$|施加的$|地说$|写$|说$)', s)
        if hit and not bad:
            target.append((r['id'] or r['线上id'], t[:75]))
        else:
            other.append((r['id'] or r['线上id'], s, t[:75]))

print(f'点名同款（X的名词YY + 是什么）: {len(target)} 行')
seen = set()
for rid, t in target:
    k = t[:30]
    if k in seen:
        continue
    seen.add(k)
    print('  ', rid, '|', t)
print(f'\n其余亚型: {len(other)} 行（不改）')
