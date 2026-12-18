# -*- coding: utf-8 -*-
"""S22b 补扫：
1) group(1) 标点 bug: 「，动词<strong>什么</strong>？」（明/出/叫/到/于/着 等 ~60 处）漏改
2) VERBS 词表扩充: 看/看出/听到/告诉/覆盖/发育/做/标示/取决/看见/留/带 等 + 助词扩充(了到得着成出)
3) 历史遗留重叠动词 2 行: 先看<strong>看什么</strong>？ → 先[breath]<strong>看看什么</strong>？
4) 幂等保护: 已有 [breath]<strong> 的行不重改"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s22b.csv'
shutil.copy(CSV, BAK)

VERBS = [
    # S22 原表
    '叫', '表示', '说明', '变成', '等于', '看到', '知道', '感觉到',
    '形容', '出现', '保持', '指出', '填', '加', '写', '写出', '读到',
    '分到', '得到', '属于', '布满', '含有', '分成', '分为', '组成', '用',
    '剩', '还剩', '指', '作', '像', '得', '读', '会', '找到', '包含',
    '包括', '说', '吃', '喝', '拿', '放', '想', '问', '回答', '决定',
    '觉得', '认为', '以为', '需要', '用到', '靠着', '凭着',
    # S22b 扩充
    '看', '看出', '听见', '听到', '告诉', '取决', '覆盖', '发育', '做',
    '标示', '显出', '显示', '变', '留', '带', '带走', '带来', '拿走',
    '装', '盛', '称', '称为', '记', '住', '放', '投向', '朝着', '冲着',
    '见', '闻', '尝', '摸', '听', '问', '答', '画', '数', '算', '量',
    '称作', '叫作', '记作', '读作', '写作',
]
# 助词扩充: 了 到 得 着 成 出
AUX = '[了到得着成出]?'

pat_v = re.compile(
    r'(.?)((?:' + '|'.join(sorted(VERBS, key=len, reverse=True)) + r')' + AUX + r')<strong>(什么|多少|几|怎样)</strong>？')

def repl_v(m):
    prev, verb, q = m.group(1), m.group(2), m.group(3)
    if prev == ']':   # 已有 [breath] 结尾，幂等保护
        return m.group(0)
    breath = '' if (prev == '' or prev in '，。：；、！”？[') else '[breath]'
    return f'{prev}{breath}<strong>{verb}{q}</strong>？'

FIX_KK = [
    ('开门前，要先看<strong>看什么</strong>？', '开门前，要先[breath]<strong>看看什么</strong>？'),
    ('笔袋拉不上，先看<strong>看什么</strong>？', '笔袋拉不上，先[breath]<strong>看看什么</strong>？'),
]

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

n_v = n_kk = 0
changed = []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    old = r['朗读转译文本']
    t = old
    for o, nw in FIX_KK:
        if t == o:
            t = nw
            n_kk += 1
    t2 = pat_v.sub(repl_v, t)
    if t2 != t:
        n_v += 1
        t = t2
    if t != old:
        r['朗读转译文本'] = t
        changed.append((r['id'] or r['线上id'], old[:75], t[:78]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'动词族补扫: {n_v} 行, 重叠动词: {n_kk} 行, 共 {len(changed)} 行\n')
for rid, old, new in changed[:35]:
    print(f'{rid}: {new}')
