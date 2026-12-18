# -*- coding: utf-8 -*-
"""精确扫描中文词被 stress 边界切断的行（只读）：
模式: stress 前一字符 + stress 首字符 构成常见双字词（如 英+文=英文），即词语被标签切开。
排除: stress 首字符是疑问词开头（多少/什么/几/哪些…，合法形态）。"""
import csv, re, sys, io
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

rows = list(csv.DictReader(open('题库朗读转译对照表_v6.csv', encoding='utf-8-sig')))
live = [r for r in rows if r.get('语音状态') != '已下线']

# 常见双字词表（stress 前字+首字 构成这些词 = 切断）
WORDS = set('''
英文 中文 字母 数字 汉字 词语 句子 读音 发音 声母 韵母 音节 笔画 笔顺
部首 偏旁 结构 面积 周长 长度 高度 宽度 速度 温度 湿度 重量 质量 颜色
形状 大小 方向 位置 顺序 名称 全称 简称 缩写 单位 符号 标志 含义 意思
作用 用途 功能 意义 特点 特征 规律 规则 方法 方式 步骤 结果 答案 总数
总量 倍数 因数 体积 容积 半径 直径 边长 内角 外角 表面 内部 外部 侧面
正面 反面 顶端 底端 顶端 中心 圆心 半径 半径 精确 大约 约等 等于 大于
小于 乘以 除以 加上 减去 乘法 除法 加法 减法 混合 运算 计算 得数 商是
积是 和是 差是 十位 个位 百位 千位 万位 数位 计数 单数 双数 奇数 偶数
质数 合数 约分 通分 约数 倍数 分数 小数 整数 奇数 偶数 正数 负数 真分数
假分数 带分数 百分数 百分比 千分比 圆周率 直径 半径 周率 顺时针 逆时针
第一 第二 第三 第五 第六 第七 第八 第九 第十 单数 复数 主语 谓语 宾语
定语 状语 补语 句号 问号 叹号 逗号 顿号 分号 冒号 引号 括号 破折 省略
书名 号中 称谓 成语 谚语 歇后 名言 诗句 古诗 儿歌 谜语 对联 春联
'''.split())

# 疑问词开头（stress 首字符开始是疑问词 = 合法起点）
QSTART = ('多少', '什么', '怎么', '怎样', '哪个', '哪些', '几', '谁', '为什么', '哪', '怎样', '怎么办')

pat = re.compile(r'([一-龥])<strong>([一-龥][^<]*)</strong>')
hits = []
forms = Counter()
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        a, b = m.group(1), m.group(2)
        word = a + b[0]
        if word in WORDS and not any(b.startswith(q) for q in QSTART):
            forms[word] += 1
            hits.append((r['id'] or r['线上id'], word, t[:85]))

print(f'真切断: {len(hits)} 处')
for k, v in forms.most_common():
    print('  词:', k, v)
print()
seen = set()
for rid, word, t in hits[:40]:
    k = t[:35]
    if k in seen:
        continue
    seen.add(k)
    print(f'{rid} [{word}] {t}')
