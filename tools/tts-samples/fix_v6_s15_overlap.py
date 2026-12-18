# -*- coding: utf-8 -*-
"""S15 重叠强调块乱码修复（138 行）：
乱码形态: prefix<strong>S1</strong>[breath]<strong>S2</strong>？
  其中 S1 尾部与 S2 头部重叠重复（老转换 bug 产物）。
修复:
  1) 重叠合并还原纯文本: 找 S1 的最长后缀 s，使 s 在 S2 中出现，
     merged = prefix + S1 + S2[出现位置+len(s):] + tail
  2) 重新强调（对齐全库主流惯例，疑问词起 stress 收尾，无气口）:
     - 优先: 最后分句（最后一个逗号后）中第一个疑问词 → stress 到句尾
     - fallback: 整句第一个疑问词 → stress 到句尾
     - 整句无疑问词: stress = 最后分句整体
只处理在库（非已下线）行；文本不完全匹配乱码结构的行单独报告不改动。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s15.csv'
shutil.copy(CSV, BAK)

BROKEN = re.compile(
    r'^(?P<pre>(?:[^<]|<(?!/?strong>))*)'
    r'<strong>(?P<s1>[^<]*)</strong>\[breath\]<strong>(?P<s2>[^<]*)</strong>'
    r'(?P<tail>[？?!！。]*)$')

QWORDS = ['什么', '哪个', '哪些', '怎么', '怎样', '多少', '为什么', '几', '谁', '哪']

def longest_suffix_in(s1, s2):
    """返回 (长度, S2中出现位置) —— S1 最长后缀在 S2 中出现的情形"""
    for k in range(len(s1), 0, -1):
        suf = s1[-k:]
        pos = s2.find(suf)
        if pos != -1:
            return k, pos
    return 0, -1

def restress(sentence):
    """sentence: 不含尾部标点的纯文本 → 加 <strong>"""
    # 最后分句
    ci = sentence.rfind('，')
    last = sentence[ci + 1:] if ci != -1 else sentence
    start = -1
    for qw in QWORDS:
        p = last.find(qw)
        if p != -1:
            cand = ci + 1 + p
            if start == -1 or cand < start:
                start = cand
    if start == -1:
        for qw in QWORDS:
            p = sentence.find(qw)
            if p != -1:
                start = p
                break
    if start == -1:
        start = ci + 1 if ci != -1 else 0
    return sentence[:start] + '<strong>' + sentence[start:] + '</strong>'

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

fixed, skipped = [], []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    t = r['朗读转译文本']
    m = BROKEN.match(t)
    if not m:
        if '</strong>[breath]<strong>' in t:
            skipped.append((r['id'] or r['线上id'], t))
        continue
    pre, s1, s2, tail = m.group('pre'), m.group('s1'), m.group('s2'), m.group('tail')
    k, pos = longest_suffix_in(s1, s2)
    if k == 0:
        skipped.append((r['id'] or r['线上id'], t + '  [无可重叠后缀]'))
        continue
    plain = pre + s1 + s2[pos + k:] + tail
    body = plain[:-len(tail)] if tail else plain
    stressed = restress(body) + tail
    if stressed != t:
        r['朗读转译文本'] = stressed
        fixed.append((r['id'] or r['线上id'], r['grade'] + r['subject'], t, stressed))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'修复 {len(fixed)} 行，跳过 {len(skipped)} 行\n')
for rid, gs, old, new in fixed:
    print(f'{rid}({gs})')
    print(f'  乱: {old[:110]}')
    print(f'  修: {new[:110]}')
print('\n== 跳过(需人工) ==')
for rid, t in skipped:
    print(f'{rid}: {t[:110]}')
