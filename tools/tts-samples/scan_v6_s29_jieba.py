# -*- coding: utf-8 -*-
"""S29 通用切词清扫：jieba 词典切分纯文本，检查词典词是否被 <strong> 边界切断
方法：剥标签记边界位置 → jieba 分词 → 词典词(>=2字)跨界即切断
输出：逐行报告 + 词分布
"""
import csv, re, sys, io
from collections import Counter
import jieba
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

pat = re.compile(r'<strong>|</strong>|\[breath\]')
hits = []
for r in live:
    t = r['朗读转译文本']
    # 剥标签并记录 strong 边界位置
    bounds = []
    plain = []
    pos = 0
    depth = 0
    for m in re.finditer(r'<strong>|</strong>|\[breath\]', t):
        seg = t[pos:m.start()]
        plain.append(seg)
        if m.group(0) == '<strong>':
            depth += 1
            bounds.append((len(''.join(plain)), 0))  # (纯文本位置, 进入strong)
        elif m.group(0) == '</strong>':
            depth = 0
        pos = m.end()
    plain.append(t[pos:])
    plain_text = ''.join(plain)
    # strong 起点位置列表（仅第一个 strong 块内边界，全部记录）
    starts = []
    pos2 = 0
    for m in re.finditer(r'<strong>', t):
        # 该 strong 起点在纯文本中的位置
        before = t[:m.start()]
        clean = re.sub(r'<strong>|</strong>|\[breath\]', '', before)
        starts.append(len(clean))
    if not starts:
        continue
    segs = list(jieba.cut(plain_text))
    off = 0
    for w in segs:
        wlen = len(w)
        if wlen >= 2:
            ws, we = off, off + wlen
            for s in starts:
                if ws < s < we:
                    hits.append((r.get('id') or r.get('线上id'), w, t[:76]))
                    break
        off += wlen

print('jieba 词典词跨界切断:', len(hits))
c = Counter(x[1] for x in hits)
print('词分布:', dict(c.most_common(40)))
for x in hits:
    print(x[0], '| 词:', x[1], '|', x[2])
