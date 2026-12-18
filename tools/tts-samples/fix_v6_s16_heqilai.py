# -*- coding: utf-8 -*-
"""S16 「合起来」族修复：
用户点名: 三 和 五 合起来是<strong>几</strong>？ → 三和五[breath]<strong>合起来是几</strong>？
规则:
A) 单字数字空格版: X 和 Y 合起来是<strong>几</strong>？ → X和Y[breath]<strong>合起来是几</strong>？
B) 无空格版: ……合起来是<strong>几</strong>？ → ……[breath]<strong>合起来是几</strong>？（几并入 stress）
C) 空格版多少: 数字汉字间空格收拢 + 合起来是<strong>多少</strong>？ → [breath]<strong>合起来是多少</strong>？
D) 几分之几: 空格收拢 + 合起来是几分之<strong>几</strong>？ → [breath]<strong>合起来是几分之几</strong>？
E) 怎样合起来: 仅收拢数字汉字间空格，stress 已完整
F) strong 内空格: 哪些合起来是 一 元 → 哪些合起来是一元
不动: 已有状态行、语文组字题（stress 已完整）、科学判断题。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s16.csv'
shutil.copy(CSV, BAK)

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

stats = {k: 0 for k in 'ABCDEF'}
changed = []

def rid(r):
    return r['id'] or r['线上id'] or '?'

def squeeze(t):
    """数字汉字之间的残留空格收拢（仅汉数字后跟空格再接汉数字/量词字）"""
    return re.sub(r'([一二三四五六七八九十百千]) +(?=[一二三四五六七八九十百千个十百千分之])', r'\1', t)

def apply_rules(t):
    orig = t
    # A: 单字数字空格版
    t2 = re.sub(r'([一二三四五六七八九]) 和 ([一二三四五六七八九]) 合起来是<strong>几</strong>？',
                r'\1和\2[breath]<strong>合起来是几</strong>？', t)
    if t2 != t:
        t = t2; stats['A'] += 1
    # B: 无空格版，几并入 stress
    t2 = t.replace('合起来是<strong>几</strong>？', '[breath]<strong>合起来是几</strong>？')
    if t2 != t:
        t = t2; stats['B'] += 1
    # C: 多少版（先收空格再并入）
    if '个' in t and '合起来是<strong>多少</strong>？' in t:
        t2 = squeeze(t)
        t2 = t2.replace('合起来是<strong>多少</strong>？', '[breath]<strong>合起来是多少</strong>？')
        if t2 != t:
            t = t2; stats['C'] += 1
    # D: 几分之几版
    if '合起来是几分之<strong>几</strong>？' in t:
        t2 = squeeze(t)
        t2 = t2.replace('合起来是几分之<strong>几</strong>？', '[breath]<strong>合起来是几分之几</strong>？')
        if t2 != t:
            t = t2; stats['D'] += 1
    # E: 怎样合起来，仅收空格
    if '怎样合起来' in t and ' ' in t:
        t2 = squeeze(t)
        if t2 != t:
            t = t2; stats['E'] += 1
    # F: strong 内空格收拢
    if '合起来是 一 元' in t:
        t2 = t.replace('哪些合起来是 一 元', '哪些合起来是一元')
        if t2 != t:
            t = t2; stats['F'] += 1
    return t

n = 0
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    old = r['朗读转译文本']
    new = apply_rules(old)
    if new != old:
        r['朗读转译文本'] = new
        n += 1
        changed.append((rid(r), r['线上id'], r['语音状态'], old, new))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'统计: A={stats["A"]} B={stats["B"]} C={stats["C"]} D={stats["D"]} E={stats["E"]} F={stats["F"]}')
print(f'共修改 {n} 行\n')
for k, oid, st, old, new in changed:
    print(f'{k} [{oid}] ({st})')
    print(f'  前: {old[:80]}')
    print(f'  后: {new[:80]}')
