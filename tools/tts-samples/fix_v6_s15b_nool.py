# -*- coding: utf-8 -*-
"""S15b 无重叠残行修复：S1+S2 直接拼接（语义完整无重复）+ restress"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

BROKEN = re.compile(
    r'^(?P<pre>(?:[^<]|<(?!/?strong>))*)'
    r'<strong>(?P<s1>[^<]*)</strong>\[breath\]<strong>(?P<s2>[^<]*)</strong>'
    r'(?P<tail>[？?!！。]*)$')
QWORDS = ['什么', '哪个', '哪些', '怎么', '怎样', '多少', '为什么', '几', '谁', '哪']

def restress(sentence):
    ci = sentence.rfind('，')
    last = sentence[ci + 1:] if ci != -1 else sentence
    start = -1
    for qw in QWORDS:
        p = last.find(qw)
        if p != -1 and (start == -1 or ci + 1 + p < start):
            start = ci + 1 + p
    if start == -1:
        for qw in QWORDS:
            p = sentence.find(qw)
            if p != -1:
                start = p
                break
    if start == -1:
        start = ci + 1 if ci != -1 else 0
    return sentence[:start] + '<strong>' + sentence[start:] + '</strong>'

with open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)
n = 0
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    t = r['朗读转译文本']
    m = BROKEN.match(t)
    if not m:
        continue
    pre, s1, s2, tail = m.group('pre'), m.group('s1'), m.group('s2'), m.group('tail')
    plain = pre + s1 + s2 + tail
    body = plain[:-len(tail)] if tail else plain
    stressed = restress(body) + tail
    if stressed != t:
        print(f"{r['id'] or r['线上id']} | {t[:80]}")
        print(f'   -> {stressed[:90]}')
        r['朗读转译文本'] = stressed
        n += 1
with open('题库朗读转译对照表_v6.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print('fixed:', n)
