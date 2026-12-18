# -*- coding: utf-8 -*-
"""检测 S22c 拆词错误：stress 前字+stress 首字构成双字词 = 拆词 bug"""
import csv, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

# 双字动词/形容词表（S22c 单字动词可能拆开它们）
WORDS = set('''
增长 增加 降低 升高 下降 提高 提升 吸住 抓住 拿住 接住 记住 停住
很多 不少 最多 至多 至少 较多 较少 好多 多多 给予 交给 留给 让给
取得 获得 取得 得到 变得 显得 懂得 记得 认得 觉得 制作 创作 写作
著作 改变 转变 变化 计算 丈量 测量 衡量 估计 计算 数数 出产 产生
寻找 找到 找出 搜寻
发生 生成 组成 构成 变成 化成 写成 做成 组成 分成 划分 分为 化为
比喻 比如 比方 包含 包括 具有持有 带有 含有 拥有 存在 留下 剩下
剩下 写下 记下 落下 放下 交下 传下 接着 跟着 随着 朝着 向着 冲着
属于 由于 等于 对于 关于 终于 位于 处于 在于 敢于 勇于 便于
'''.split())

pat = re.compile(r'([一-龥])\[breath\]<strong>([一-龥][^<]*)</strong>')
bad = []
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        prev, inner = m.group(1), m.group(2)
        if (prev + inner[0]) in WORDS:
            bad.append((r['id'] or r['线上id'], prev + inner[0], t[:80]))

print('拆词错误:', len(bad))
for x in bad:
    print(x)
