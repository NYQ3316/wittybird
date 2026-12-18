# -*- coding: utf-8 -*-
"""样表链路 3/3：check_sample_stale.py
校验 xlsx 样例行与主表当前值一致。输出差异数，0 = 通过（铁律）。"""
import csv, sys, io
import openpyxl
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
XLSX = '题库转译抽检样表_v6.xlsx'

rows = {r['线上id'] or r['id']: r for r in csv.DictReader(open(CSV, encoding='utf-8-sig'))}
wb = openpyxl.load_workbook(XLSX)

diff = 0
checked = 0
for name in ['按问法抽样', '按学科抽样']:
    ws = wb[name]
    for row in ws.iter_rows(min_row=2, values_only=True):
        rid = str(row[1]) if row[1] else None
        if not rid:
            continue
        checked += 1
        r = rows.get(rid)
        if not r:
            print(f'[{name}] {rid} 不在主表!')
            diff += 1
            continue
        checks = [
            ('原题目', row[7], r['原题目']),
            ('朗读转译文本', row[8], r['朗读转译文本']),
            ('语音状态', row[4], r['语音状态']),
            ('命中规则', row[6], r['命中规则']),
        ]
        for label, xl, main in checks:
            if (xl or '') != (main or ''):
                print(f'[{name}] {rid} {label} 不一致:')
                print(f'   xlsx: {str(xl)[:80]}')
                print(f'   主表: {str(main)[:80]}')
                diff += 1

# 问法形态计数校验
ws3 = wb['问法形态清单']
for row in ws3.iter_rows(min_row=2, values_only=True):
    faq, cnt, rid = row[0], row[1], row[2]
    if rid and str(rid) in rows:
        main_faq = rows[str(rid)]['命中规则']
        if main_faq != (faq or ''):
            print(f'问法形态清单: 样例 {rid} 命中规则不一致')
            diff += 1

print(f'校验 {checked} 条样例, 差异 {diff} 处')
print('PASS' if diff == 0 else 'FAIL')
