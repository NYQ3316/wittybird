# -*- coding: utf-8 -*-
"""S18 名词短语主语断句（用户点名 7491 晴的部首）：
晴的部首是<strong>什么</strong>？ → 晴的部首，<strong>是什么</strong>？
范围: 主语 = 「X的YY」名词短语（名词尾词白名单），且主语内无动词（需要/应该/会是/能等）
排除: 双动词病句（读是/比喻是/会是/需要是/又名是 等）、残缺句尾——非本轮范围。"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s18.csv'
shutil.copy(CSV, BAK)

NOUN_TAILS = [
    '部首', '偏旁', '笔顺', '结构', '读音', '声母', '韵母', '音节',
    '含义', '意思', '作用', '用途', '功能', '意义', '象征', '特点', '特征',
    '名称', '名字', '全名', '颜色', '形状', '单位', '符号', '标志', '别称',
    '大小', '方向', '位置', '面积', '周长', '长度', '高度', '速度', '温度',
    '时间', '答案', '结果', '规律', '依据', '条件', '方法', '方式', '公式',
    '顺序', '规则', '口诀', '要领', '原因', '目的', '用处', '写法', '做法',
    '说法', '叫法', '由来', '来历', '组成', '成分', '内容', '部分', '来源',
]
pat = re.compile(r'([一-龥][一-龥]{1,12})是<strong>什么</strong>？')
VERB_IN = re.compile(r'(需要|应该|必须|会是|能不能|可以|必须是)')

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

n = 0
changed = []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    t = r['朗读转译文本']

    def repl(m):
        s = m.group(1)
        if not any(s.endswith(w) for w in NOUN_TAILS):
            return m.group(0)
        if VERB_IN.search(s):
            return m.group(0)
        return s + '，<strong>是什么</strong>？'

    new = pat.sub(repl, t)
    if new != t:
        r['朗读转译文本'] = new
        n += 1
        changed.append((r['id'] or r['线上id'], t[:70], new[:70]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'修复 {n} 行\n')
for rid, old, new in changed:
    print(f'{rid}: {old}')
    print(f'   → {new}')
