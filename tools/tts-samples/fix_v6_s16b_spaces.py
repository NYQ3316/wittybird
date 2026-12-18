# -*- coding: utf-8 -*-
"""S16b 全库汉字间空格收拢（数字转汉字残留产物）：
规则: (?<=[一-龥]) +(?=[一-龥]) → ''（lookbehind/lookahead 不消耗，一次遍历全收拢）
影响范围: 数字/单位转换后的残留空格（六 的 四 倍、分成 四 份、比 三千 大 等），
经分型确认全部为转换残留，无合法中文空格场景。
不动: 英文相关空格（AABB 式、单词引导）、全角空格（填空指引 3 行）、标签边界空格。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s16b.csv'
shutil.copy(CSV, BAK)

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

PAT = re.compile(r'(?<=[一-龥]) +(?=[一-龥])')
n = 0
samples = []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    old = r['朗读转译文本']
    new = PAT.sub('', old)
    if new != old:
        r['朗读转译文本'] = new
        n += 1
        if len(samples) < 15:
            samples.append((r['id'] or r['线上id'], old, new))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'收拢空格: {n} 行\n')
for rid, old, new in samples:
    print(f'{rid}:')
    print(f'  前: {old[:75]}')
    print(f'  后: {new[:75]}')
