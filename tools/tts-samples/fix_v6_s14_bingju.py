# -*- coding: utf-8 -*-
"""S14 病句引文断句修复：
A) ……这句话<strong>的毛病是</strong>？ → ……。<strong>这句话的毛病是</strong>？
   （引文与这句话之间缺句号则补。；这句话并入强调块）
B) 孤儿 <strong>的毛病是</strong>？ → <strong>这句话的毛病是</strong>？
   （缺主语回填这句话；引文后缺句号则补。）
C) ……（这句话）的毛病是什么 → ……。<strong>这句话的毛病是</strong>？
   （无句号无强调，统一到目标形态）
E) ……这句话犯了<strong>什么毛病</strong>？ 等含「这句话」的合法问法：
   仅在引文与这句话之间缺句号时补。不改问法。
只处理在库（非已下线）行。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s14.csv'
shutil.copy(CSV, BAK)

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

# 词字符（中文或字母数字）——引文结尾，其后应补句号
WORD = r'[一-龥A-Za-z0-9]'
stats = {k: 0 for k in 'ABCE'}
changed = []

def rid(r):
    return r['id'] or r['线上id'] or '?'

def apply_rules(t):
    orig = t
    # --- C: 无句号无强调，统一形态 ---
    # 形态1: ……这句话的毛病是什么 (末尾，可带？)
    t2 = re.sub(r'这句话的毛病是什么\??$', '。<strong>这句话的毛病是</strong>？', t)
    if t2 != t:
        t = t2; stats['C'] += 1
    # 形态2: ……的毛病是什么（前面无这句话）
    t2 = re.sub(WORD + r'的毛病是什么\??$', r'\g<0>。', t)  # 占位，下面精确改
    # 上面的占位不对，改为直接构造：
    def bare_c(m):
        return m.group(1) + '。<strong>这句话的毛病是</strong>？'
    t3 = re.sub('(' + WORD + r')的毛病是什么\??$', bare_c, t)
    if t3 != t:
        t = t3; stats['C'] += 1
    # --- A: 这句话在强调块外 ---
    # 引文与这句话之间补句号（前面是词字符时）
    t2 = re.sub('(' + WORD + r')这句话<strong>的毛病是</strong>？',
                r'\1。<strong>这句话的毛病是</strong>？', t)
    if t2 != t:
        t = t2; stats['A'] += 1
    # 已有标点分隔：这句话并入强调块
    t2 = t.replace('这句话<strong>的毛病是</strong>？', '<strong>这句话的毛病是</strong>？')
    if t2 != t:
        t = t2; stats['A'] += 1
    # --- B: 孤儿强调 <strong>的毛病是</strong>？ ---
    t2 = re.sub('(' + WORD + r')<strong>的毛病是</strong>？',
                r'\1。<strong>这句话的毛病是</strong>？', t)
    if t2 != t:
        t = t2; stats['B'] += 1
    # 前面已是标点：只回填这句话
    t2 = re.sub(r'([。？！”’])<strong>的毛病是</strong>？',
                r'\1<strong>这句话的毛病是</strong>？', t)
    if t2 != t:
        t = t2; stats['B'] += 1
    # --- E: 仅补句号（这句话犯了…问法），前面是词字符时 ---
    t2 = re.sub('(' + WORD + r')这句话(犯了|的开头|里有|的毛病)',
                r'\1。这句话\2', t)
    if t2 != t:
        t = t2; stats['E'] += 1
    return t

n = 0
for r in rows:
    if r.get('语音状态', '') == '已下线':
        continue
    old = r['朗读转译文本']
    new = apply_rules(old)
    if new != old:
        r['朗读转译文本'] = new
        n += 1
        changed.append((rid(r), r['线上id'], old, new))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'统计: A(这句话并入强调)={stats["A"]}  B(孤儿回填)={stats["B"]}  C(统一形态)={stats["C"]}  E(仅补句号)={stats["E"]}')
print(f'共修改 {n} 行\n')
for k, oid, old, new in changed:
    print(f'{k} [{oid}]')
    print(f'  前: {old[:100]}')
    print(f'  后: {new[:100]}')
