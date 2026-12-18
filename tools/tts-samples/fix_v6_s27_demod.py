# -*- coding: utf-8 -*-
"""S27: 逗号+修饰语+块首「的」→ 修饰语回流进块（用户点名 S27）
点名：面对成长中的烦恼，正确<strong>的态度是</strong>？ → 面对成长中的烦恼，<strong>正确的态度是</strong>？
规则：，[breath]?MOD<strong>的REST → ，[breath]?<strong>MOD的REST（逗号后无 breath 的保持无 breath）
特例排除：块内含引号（401017023 的”重在）
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s27.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

P1 = re.compile(r'(，)([一-龥]{1,8})<strong>(的[^<]*</strong>？)')
P2 = re.compile(r'(，\[breath\])([一-龥]{1,8})<strong>(的[^<]*</strong>？)')

n = 0
log = []
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    new_t = t
    def repl(m):
        return m.group(1) + '<strong>' + m.group(2) + m.group(3)
    # 块内含引号的行跳过
    m = re.search(r'<strong>([^<]*)</strong>', t)
    if m and '”' in m.group(1):
        continue
    new_t = P2.sub(repl, new_t)
    new_t = P1.sub(repl, new_t)
    if new_t != t:
        r['朗读转译文本'] = new_t
        n += 1
        log.append((r.get('id') or r.get('线上id'), t[:60], new_t[:60]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print('修饰语回流:', n, '行')

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = [(r.get('id') or r.get('线上id'), r['朗读转译文本'][:66]) for r in live if P1.search(r['朗读转译文本'])]
print('V1 残留（应仅剩引号特例等）:', len(V1))
for x in V1:
    print('  ', x)
V2 = sum(1 for r in live if r['朗读转译文本'] == '面对成长中的烦恼，<strong>正确的态度是</strong>？')
print('V2 点名行:', V2)
V3 = sum(1 for r in live if re.search(r'<strong>[一-龥]{0,6}的', r['朗读转译文本']) and '，' in r['朗读转译文本'].split('<strong>')[0][-3:])
print('V3 逗号紧邻strong其他形态抽检:', V3)
