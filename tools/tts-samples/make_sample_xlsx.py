# -*- coding: utf-8 -*-
"""样表链路 2/3：make_sample_xlsx.py
从 sample_check.json 生成 题库转译抽检样表_v6.xlsx（三 sheet）"""
import json, sys, io
import openpyxl
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

DATA = 'sample_check.json'
XLSX = '题库转译抽检样表_v6.xlsx'

d = json.load(open(DATA, encoding='utf-8'))
wb = openpyxl.Workbook()

HEAD = ['维度标签', '线上id', '年级', '科目', '语音状态', '语气', '命中规则（问法形态）', '原题目', '朗读转译文本']

# Sheet1 按问法抽样
ws = wb.active
ws.title = '按问法抽样'
ws.append(HEAD)
for rid in d['faq_ids']:
    r = d['rows'].get(rid)
    if not r:
        continue
    ws.append([r['命中规则'], rid, r['grade'], r['subject'], r['语音状态'],
               r['语气配置'], r['命中规则'], r['原题目'], r['朗读转译文本']])

# Sheet2 按学科抽样
ws2 = wb.create_sheet('按学科抽样')
ws2.append(['维度标签', '线上id', '年级', '科目', '语音状态', '语气', '命中规则', '原题目', '朗读转译文本'])
for rid in d['subj_ids']:
    r = d['rows'].get(rid)
    if not r:
        continue
    ws2.append([r['grade'] + '年级' + r['subject'], rid, r['grade'], r['subject'], r['语音状态'],
                r['语气配置'], r['命中规则'], r['原题目'], r['朗读转译文本']])

# Sheet3 问法形态清单
ws3 = wb.create_sheet('问法形态清单')
ws3.append(['命中规则组合', '该问法总题数', '样例线上id'])
seen = set()
for rid in d['faq_ids']:
    r = d['rows'].get(rid)
    if not r:
        continue
    faq = r['命中规则']
    if faq in seen:
        continue
    seen.add(faq)
    ws3.append([faq, d['faq_counts'].get(faq, 0), rid])

wb.save(XLSX)
print(f'生成 {XLSX}: 问法 {ws.max_row - 1} 条, 学科 {ws2.max_row - 1} 条, 问法形态 {ws3.max_row - 1} 组')
