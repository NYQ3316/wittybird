# -*- coding: utf-8 -*-
"""S33: 形容/比喻/成语描述题「主语回流 + 是哪个」统一化（用户点名）
点名：形容春风轻轻<strong>吹拂，是</strong>？ → 形容[breath]春风轻轻吹拂，<strong>是哪个</strong>？
规则：块内容 = Y，是 → Y 回流 stem、问话补全为 是哪个
  形容/比喻 开头：head 后加 [breath]；成语故事场景行（无 head 动词）：直接回流
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s33.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

P = re.compile(r'^(形容|比喻)?(.*?)<strong>(.*)，是</strong>？$')
n, miss = 0, []
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    m = P.match(t)
    if not m:
        continue
    head, content, y = m.group(1) or '', m.group(2), m.group(3)
    if head:
        new_t = f'{head}[breath]{content}{y}，<strong>是哪个</strong>？'
    else:
        new_t = f'{content}{y}，<strong>是哪个</strong>？'
    if new_t != t:
        r['朗读转译文本'] = new_t
        n += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)
print(f'统一化转换: {n} 行')

back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
V1 = [r['朗读转译文本'][:60] for r in live if re.search(r'，是</strong>？', r['朗读转译文本'])]
print('V1 旧形态残留:', len(V1), V1[:5])
V2 = sum(1 for r in live if r['朗读转译文本'] == '形容[breath]春风轻轻吹拂，<strong>是哪个</strong>？')
print('V2 点名行:', V2)
V3 = sum(1 for r in live if r['朗读转译文本'].endswith('，<strong>是哪个</strong>？'))
print('V3 新形态总数:', V3)
V4 = [(r.get('id') or r.get('线上id'), r['朗读转译文本'][:60]) for r in live if r['朗读转译文本'].endswith('，<strong>是哪个</strong>？') and not (r['朗读转译文本'].startswith('形容[breath]') or r['朗读转译文本'].startswith('比喻[breath]'))]
print('V4 无head行样例:', len(V4), V4[:4])
