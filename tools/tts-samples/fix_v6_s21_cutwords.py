# -*- coding: utf-8 -*-
"""S21 中文词被强调块切断修复（用户点名 403004031 类：英<strong>文缩写是</strong>）：
规则: stress 前一字符 + stress 首字符构成常见双字词（英文/复数/第二/面积/表面/中文…）
  → 前字并入 stress 块（stress 前移一字）。
排除: stress 首字符为疑问词开头的合法形态（是<strong>多少</strong>？等）。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s21.csv'
shutil.copy(CSV, BAK)

WORDS = set('''
英文 中文 字母 数字 汉字 词语 句子 读音 发音 声母 韵母 音节 笔画 笔顺
部首 偏旁 结构 面积 周长 长度 高度 宽度 速度 温度 湿度 重量 质量 颜色
形状 大小 方向 位置 顺序 名称 全称 简称 缩写 单位 符号 标志 含义 意思
作用 用途 功能 意义 特点 特征 规律 规则 方法 方式 步骤 结果 答案 总数
总量 倍数 因数 体积 容积 半径 直径 边长 表面 内部 外部 侧面 单数 复数
分数 小数 整数 质数 合数 约数 十位 个位 百位 千位 万位 数位 单数 双数
第一 第二 第三 第五 第六 第七 第八 第九 第十 破折 省略 歇后 运算 乘法
除法 加法 减法 乘以 除以 加上 减去
'''.split())
QSTART = ('多少', '什么', '怎么', '怎样', '哪个', '哪些', '几', '谁', '为什么', '哪')

pat = re.compile(r'([一-龥])<strong>([一-龥][^<]*)</strong>')

def repl(m):
    a, b = m.group(1), m.group(2)
    if (a + b[0]) in WORDS and not any(b.startswith(q) for q in QSTART):
        return '<strong>' + a + b + '</strong>'
    return m.group(0)

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

n = 0
changed = []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    old = r['朗读转译文本']
    new = pat.sub(repl, old)
    if new != old:
        r['朗读转译文本'] = new
        n += 1
        if len(changed) < 20:
            changed.append((r['id'] or r['线上id'], old[:70], new[:70]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'修复 {n} 行\n')
for rid, old, new in changed:
    print(f'{rid}:')
    print(f'  前: {old}')
    print(f'  后: {new}')
