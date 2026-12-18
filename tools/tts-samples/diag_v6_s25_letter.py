# -*- coding: utf-8 -*-
"""S25 诊断：字母题切词残余 + 字母后气口形态普查
点名：字母B的小<strong>写形式是</strong>？ → 字母B[breath]的<strong>小写形式是</strong>？
A 类：stress 前字+块首字构成词（S21 词表外残余，重点：小写/大写/书写/抄写…）
B 类：字母X(英文) 后接 的/是 等且 stress 形态 —— 命中点名族
C 类：库内字母题既有的 breath 形态（对照惯例）
"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']
out = open('diag_s25_out.txt', 'w', encoding='utf-8')

# A 类：切词残余（扩大词表）
WORDS = set('''
小写 大写 书写 抄写 描写 编写 改写 缩写 简写 连写 简称 全称 简谱 音标
声母 韵母 拼音 字母 单词 词组 短语 句子 句号 逗号 顿号 分号 冒号 引号
形式 方式 样式 格式 体裁 题材 体裁 顺序 序号 号码 号码牌
大小 高低 长短 多少 好坏 异同 相同 不同 类似 一样
面积 体积 周长 边长 高度 长度 宽度 深度 温度 速度 密度 湿度
单位 单数 复数 单价 总价 总量 数量 数目 数字 小数 分数 整数 奇数 偶数 质数
'''.split())
patA = re.compile(r'([一-龥])<strong>([一-龥][^<]*)</strong>')
a = []
for r in live:
    t = r['朗读转译文本']
    for m in patA.finditer(t):
        prev, inner = m.group(1), m.group(2)
        if (prev + inner[0]) in WORDS:
            # 排除疑问词开头的合法形态
            if not re.match(r'^(什么|多少|几|怎样|哪些|哪|怎么|如何)', inner):
                a.append((r.get('id') or r.get('线上id'), r.get('subject'), prev + inner[0], t))
            break

# B 类：字母X + 的 + stress（点名族全貌）
patB = re.compile(r'字母\s?[A-Za-z]+(?:、\s?[A-Za-z]+)*\s?[的一]?\s?<strong>')
b = []
for r in live:
    t = r['朗读转译文本']
    for m in patB.finditer(t):
        b.append((r.get('id') or r.get('线上id'), r.get('subject'), t))
        break

# C 类：含英文字母且后接 的 的行（breath 惯例对照）
patC = re.compile(r'[A-Za-z](?:\[breath\])?\s?的')
c = []
for r in live:
    t = r['朗读转译文本']
    if patC.search(t) and '<strong>' in t:
        c.append((r.get('id') or r.get('线上id'), r.get('subject'), t))
        if len(c) > 60:
            break

out.write('=== A 类 切词残余（S21 词表外）===\n数量: %d\n' % len(a))
for x in a:
    out.write('%s | %s | 词:%s | %s\n' % x)
out.write('\n=== B 类 字母X…stress（点名族全貌）===\n数量: %d\n' % len(b))
for x in b:
    out.write('%s | %s | %s\n' % x)
out.write('\n=== C 类 字母+的 行（对照）===\n数量: %d（截取60）\n' % len(c))
for x in c:
    out.write('%s | %s | %s\n' % x)
out.close()
print('A 切词残余:', len(a))
print('B 字母族:', len(b))
print('C 对照:', len(c))
print('done -> diag_s25_out.txt')
