# -*- coding: utf-8 -*-
"""核对分享页 8 条反馈在题库主表中的落地状态"""
import csv, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

def count(pred):
    return sum(1 for r in live if pred(r['朗读转译文本']))

def sample(pred, n=2):
    return [r['线上id'] or r['id'] for r in live if pred(r['朗读转译文本'])][:n]

items = [
    ('1. S6 副词并强调（一般属于什么）',
     lambda t: '细菌和真菌一般[breath]属于什么' in t,                      # 旧形态残留
     lambda t: '细菌和真菌[breath]<strong>一般属于什么</strong>？' in t),   # 新形态在库
    ('2. E10/S8 The boy 代词代替',
     lambda t: '用<strong>什么代词代替</strong>？' in t,
     lambda t: 'The boy[breath]在句中作主语时，<strong>用什么代词</strong>代替' in t),
    ('3. S10 mine 判断断句（句中嵌入）',
     lambda t: '中的mine是名词性物主代词' in t,
     lambda t: '中的mine，是[breath]名词性物主代词' in t),
    ('4. S10 February 判断断句（裸主语）',
     lambda t: '单词 February是一年中的' in t,
     lambda t: '单词 February[breath]是一年中的[breath]第二个月，<strong>对吗</strong>？' in t),
    ('5. J2b 量词极简（填什么量词）',
     lambda t: '的量词是什么，<strong>用什么量词</strong>？' in t,
     lambda t: '括号中<strong>填什么量词</strong>？' in t),
    ('6. E11 动词入强调（填什么关联词）',
     lambda t: '应该填<strong>什么关联词</strong>？' in t,
     lambda t: '应该<strong>填什么关联词</strong>？' in t),
    ('7. S11 算式嵌句气口',
     lambda t: '和十四减八结果一样的算式' in t,
     lambda t: '和十四减八[breath]结果一样的算式' in t),
    ('8. R1b 分数读法 + 等于是',
     lambda t: '零分之十' in t,
     lambda t: '十一分之八[breath]减十一分之三[breath]<strong>等于什么</strong>？' in t),
]

allpass = True
for name, old_pred, new_pred in items:
    old_n = count(old_pred)
    new_n = count(new_pred)
    ok = old_n == 0 and new_n > 0
    if not ok:
        allpass = False
    status = '✓ 已落地' if ok else '✗ 未完成'
    print(f'{status} | {name}')
    print(f'    旧形态残留: {old_n} | 新形态在库: {new_n} 行 | 例: {sample(new_pred)}')

print()
print('=== 8 条反馈在题库主表:', '全部落地' if allpass else '存在未完成项', '===')
