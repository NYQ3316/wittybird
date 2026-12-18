# -*- coding: utf-8 -*-
"""S24 诊断：数字/数量主语 + 是 + 单字疑问词 stress 普查
点名：十个一万是<strong>多少</strong>？ → 十个一万[breath]<strong>是多少</strong>？
分型：
  N1 数字/数量短语主语 + 是 + stress(多少) —— 点名主族
  N2 数字/数量短语主语 + 是 + stress(几)
  N3 数字/数量短语主语 + 是 + stress(什么)
  X 其他主语尾 + 是 + stress(多少|几)（非数字主语，甄别后定）
  已有逗号断句的（S18 形态）跳过
"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s24_out.txt', 'w', encoding='utf-8')

P = re.compile(r'([一-龥0-9％％\.、]+)是<strong>(多少|几|什么)</strong>？')
NUMCH = re.compile(r'[零一二三四五六七八九十百千万亿两几分数点]')

n1, n2, n3, nx = [], [], [], []
for r in live:
    t = r['朗读转译文本']
    for m in P.finditer(t):
        subj, qw = m.group(1), m.group(2)
        rid = r.get('id') or r.get('线上id')
        # 主语尾若为标点/含逗号 → 跳过（已有断句形态）
        if '，' in subj or '。' in subj:
            continue
        # 数字/数量主语判定：主语含数字汉字 或 以 个/位/根/只/块/条/张/本/朵/双/杯/瓶/米/元/克/千克/吨/时/分/秒/天/年/月/日/周/度 等量词收尾
        is_num = bool(NUMCH.search(subj[-4:]))
        row = (rid, r.get('subject'), subj[-12:], qw, t)
        if is_num:
            if qw == '多少': n1.append(row)
            elif qw == '几': n2.append(row)
            else: n3.append(row)
        else:
            nx.append(row)

def dump(name, lst):
    out.write('=== %s 数量: %d ===\n' % (name, len(lst)))
    c = Counter(x[2][-3:] for x in lst)
    out.write('主语尾分布: %s\n' % dict(c.most_common(25)))
    for x in lst:
        out.write('%s | %s | 主语尾:%s | %s\n' % (x[0], x[1], x[2], x[4][:76]))
    out.write('\n')

dump('N1 数字主语+是多少', n1)
dump('N2 数字主语+是几', n2)
dump('N3 数字主语+是什么', n3)
dump('X 其他主语+是(多少|几|什么)', nx)

print('N1 数字主语+是多少:', len(n1))
print('N2 数字主语+是几:', len(n2))
print('N3 数字主语+是什么:', len(n3))
print('X 其他主语:', len(nx))
out.close()
print('done -> diag_s24_out.txt')
