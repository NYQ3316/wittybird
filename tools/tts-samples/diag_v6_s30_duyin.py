# -*- coding: utf-8 -*-
"""S30 诊断：读音考查题家族普查
点名：刚正不阿的阿[breath]<strong>读什么</strong>？ → 词语中[breath]第4个字<strong>读什么</strong>？
分型：
  R1 「词语」的「字」读什么（引号指定字）——点名主族
  R2 已有的 括号中的字怎么读 模板（110 行，对照）
  R3 其他 词语内指定字读音形态（X的Y读什么/读音是/怎么读，Y 为词语内某字）
  R4 多音字风险：转译文本实际读出考查字本身的行
"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s30_out.txt', 'w', encoding='utf-8')

r1, r3 = [], []
cnt_r2 = 0
for r in live:
    t = r['朗读转译文本']
    o = r['原题目']
    rid = r.get('id') or r.get('线上id')
    # R2 括号模板
    if '括号中的字' in t:
        cnt_r2 += 1
    # R1: 原题含「X」的「Y」+读
    if re.search(r'「[^」]{2,6}」的「[^」]」', o) and re.search(r'读|音', o):
        r1.append((rid, r.get('subject'), o[:44], t[:60]))
    # R3: 转译形态 X的Y[breath]<strong>读什么/怎么读/读音是
    elif re.search(r'[一-龥]的[一-龥](\[breath\])?<strong>(读什么|怎么读|读音是什么|的读音是|读音是)', t):
        r3.append((rid, r.get('subject'), o[:44], t[:60]))

out.write('=== R2 括号模板行数 ===\n%d\n\n' % cnt_r2)
out.write('=== R1 原题「词语」的「字」读什么 === 数量: %d\n' % len(r1))
for x in r1:
    out.write('%s | %s | %s | %s\n' % x)
out.write('\n=== R3 转译 X的Y+读什么 形态 === 数量: %d\n' % len(r3))
for x in r3:
    out.write('%s | %s | %s | %s\n' % x)
out.close()
print('R2 括号模板:', cnt_r2)
print('R1 引号指定字:', len(r1))
print('R3 X的Y读什么形态:', len(r3))
