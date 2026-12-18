# -*- coding: utf-8 -*-
"""S28: 会族残缺问句补全（用户点名：沉迷网络游戏会？ → 沉迷网络游戏[breath]<strong>会怎样</strong>？）
A 族：块尾挂会（X…<strong>Y会</strong>？）→ 块内会前内容回流 stem + [breath] + <strong>会怎样</strong>？
B 族：X会是<strong>什么</strong>？ → X[breath]<strong>会怎样</strong>？（同句 fill 变体对齐）
排除：完整问句（怎样开头的块，如 怎样让新同学有参与机会）；学会是 病句行
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s28.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

PA = re.compile(r'<strong>([^<]*会)</strong>？')
def breath_for(stem):
    if stem.endswith('[breath]'):
        return ''
    if stem and stem[-1] in '，。：；、！？」”':
        return ''
    return '[breath]'

n_a, n_b = 0, 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    new_t = t
    m = PA.search(t)
    if m and not re.match(r'^(什么|哪些|谁|怎样|怎么|哪)', m.group(1)):
        head = t[:m.start()]
        inner = m.group(1)
        stem = head + inner[:-1]          # 去掉尾「会」回流
        br = breath_for(stem)
        new_t = stem + br + '<strong>会怎样</strong>？'
        n_a += 1
    elif t.endswith('会是<strong>什么</strong>？') and '学会' not in t:
        stem = t[:-len('会是<strong>什么</strong>？')]
        br = breath_for(stem)
        new_t = stem + br + '<strong>会怎样</strong>？'
        n_b += 1
    if new_t != t:
        r['朗读转译文本'] = new_t

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'A 族补全: {n_a} 行；B 族 fill 变体: {n_b} 行')

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = [(r.get('id') or r.get('线上id'), r['朗读转译文本'][:66]) for r in live if PA.search(r['朗读转译文本']) and not re.match(r'^(什么|哪些|谁|怎样|怎么|哪)', PA.search(r['朗读转译文本']).group(1))]
print('V1 A 族残留:', len(V1), V1[:5])
V2 = [r['朗读转译文本'] for r in back if r['朗读转译文本'] == '沉迷网络游戏[breath]<strong>会怎样</strong>？']
print('V2 点名行落地:', len(V2))
V3 = [r['朗读转译文本'][:60] for r in live if r['朗读转译文本'].endswith('会是<strong>什么</strong>？') and '学会' not in r['朗读转译文本']]
print('V3 B 族残留:', len(V3), V3[:5])
V4 = sum(1 for r in live if '[breath][breath]' in r['朗读转译文本'])
print('V4 气口双写:', V4)
