# -*- coding: utf-8 -*-
"""S22c 三轮补扫:
1) 双助词: 写到了 / 跑出了 / 长成了（动词+助+助）
2) VERBS 扩充: 排出/呼出/比喻/取决于/少/有/高/多/重/长/快
3) 动宾结构: 告诉我们<strong>什么 → 动词+短宾语+什么 跨接入块
4) 幂等与病句排除同前"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s22c.csv'
shutil.copy(CSV, BAK)

VERBS = [
    # 前两轮词表
    '叫', '表示', '说明', '变成', '等于', '看到', '知道', '感觉到',
    '形容', '出现', '保持', '指出', '填', '加', '写', '写出', '读到',
    '分到', '得到', '属于', '布满', '含有', '分成', '分为', '组成', '用',
    '剩', '还剩', '指', '作', '像', '得', '读', '会', '找到', '包含',
    '包括', '说', '吃', '喝', '拿', '放', '想', '问', '回答', '决定',
    '觉得', '认为', '以为', '需要', '用到', '靠着', '凭着',
    '看', '看出', '听见', '听到', '告诉', '取决', '覆盖', '发育', '做',
    '标示', '显出', '显示', '变', '留', '带', '带走', '带来', '拿走',
    '装', '盛', '称', '称为', '记', '住', '投向', '朝着', '冲着',
    '见', '闻', '尝', '摸', '听', '答', '画', '数', '算', '量',
    '称作', '叫作', '记作', '读作', '写作',
    # S22c 扩充
    '排出', '呼出', '吸出', '放出', '比喻', '取决', '少', '有', '高',
    '重', '长', '快', '多', '低', '大', '小', '强', '弱', '给',
]
AUX = r'(?:(?:了|到|得|着|成|出)(?:了|得)?)?'          # 支持双助词
OBJ = r'(?:我们|它们|他们|她们|大家|自己|你|我|它)?'    # 短宾语

pat_v = re.compile(
    r'(.?)((?:' + '|'.join(sorted(VERBS, key=len, reverse=True)) + r')' + AUX + OBJ + r')<strong>(什么|多少|几|怎样)</strong>？')

def repl_v(m):
    prev, verb, q = m.group(1), m.group(2), m.group(3)
    if prev == ']':
        return m.group(0)
    breath = '' if (prev == '' or prev in '，。：；、！”？[') else '[breath]'
    return f'{prev}{breath}<strong>{verb}{q}</strong>？'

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
    new = pat_v.sub(repl_v, old)
    if new != old:
        r['朗读转译文本'] = new
        n += 1
        changed.append((r['id'] or r['线上id'], new[:80]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f'三轮补扫: {n} 行\n')
for rid, new in changed[:40]:
    print(f'{rid}: {new}')
