# -*- coding: utf-8 -*-
"""S29 诊断：点名行 + 固定词组切断扫描 + 长主语链气口家族"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s29_out.txt', 'w', encoding='utf-8')

print('=== 点名行及变体 ===', file=out)
for r in live:
    t = r['朗读转译文本']
    if '中央集' in t or '第一个统一' in t:
        print(r.get('id') or r.get('线上id'), '|', r.get('subject'), '|', r['原题目'][:40], '|', t[:72], file=out)

print('\n=== 固定词组切断扫描 ===', file=out)
pat = re.compile(r'([一-龥])<strong>([一-龥])')
PHRASES = ['集权', '王朝', '帝国', '主义', '制度', '革命', '共和国', '代表大会', '改革开放',
           '一国两制', '社会主义', '资本主义', '封建', '科举', '丝绸之路', '大运河', '生产力',
           '生产关系', '生产工具', '劳动工具', '阶级', '奴隶', '起义', '朝代', '青铜器', '司母戊',
           '甲骨文', '象形', '会意', '形声', '指南针', '造纸', '印刷', '火药', ' econom']
pairs = Counter()
ex = {}
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        p = m.group(1) + m.group(2)
        pairs[p] += 1
        ex.setdefault(p, (r.get('id') or r.get('线上id'), t[:72]))
seen = set()
for p, v in pairs.items():
    for ph in PHRASES:
        # pair 两字都落在词内（pair == ph[:2] 且 ph 更长，或 ph[-2:] == p 且 ph 更长）
        if (ph[:2] == p and len(ph) >= 3) or (len(ph) >= 3 and ph[-2:] == p):
            if p in seen:
                break
            seen.add(p)
            rid, t = ex[p]
            print(f'{p}(词:{ph}) x{v} | {rid} | {t}', file=out)
            break

print('\n=== 当前全部切断候选（含 S25 修复后剩余） ===', file=out)
QW2 = set('什几哪怎多吗的')
cnt = 0
for p, v in pairs.items():
    if p[0] in QW2 or p[1] in QW2:
        continue
    rid, t = ex[p]
    print(f'{p} x{v} | {rid} | {t}', file=out)
    cnt += 1
print('候选总数:', cnt, file=out)
out.close()
print('done -> diag_s29_out.txt')
