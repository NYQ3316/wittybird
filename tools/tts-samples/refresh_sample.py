# -*- coding: utf-8 -*-
"""样表链路 1/3：refresh_sample.py
从主表重建样表数据 sample_check.json：
- 保留现 xlsx 已抽中的线上id（含历史点名行）
- 主表新出现的分组追加首条样例
- 重算问法形态清单计数
输出: sample_check.json"""
import csv, json, sys, io
import openpyxl
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
XLSX = '题库转译抽检样表_v6.xlsx'
OUT = 'sample_check.json'

rows = {r['线上id'] or r['id']: r for r in csv.DictReader(open(CSV, encoding='utf-8-sig'))}

wb = openpyxl.load_workbook(XLSX)

def sheet_ids(ws):
    ids = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        if row[1]:
            ids.append(str(row[1]))
    return ids

# 现有抽样
faq_ids = sheet_ids(wb['按问法抽样'])
subj_ids = sheet_ids(wb['按学科抽样'])

# 主表分组（问法 = 命中规则；学科 = 年级+科目）
by_faq, by_subj = {}, {}
for rid, r in rows.items():
    if r.get('语音状态') == '已下线':
        continue
    faq = r['命中规则']
    subj = r['grade'] + '年级' + r['subject']
    by_faq.setdefault(faq, []).append(rid)
    by_subj.setdefault(subj, []).append(rid)

# 追加新分组首条（xlsx 中未覆盖的）
known_faq_sample = {}
for rid in faq_ids:
    if rid in rows:
        known_faq_sample[rows[rid]['命中规则']] = rid
for faq, ids in by_faq.items():
    if faq not in known_faq_sample and ids:
        faq_ids.append(ids[0])
        print('追加问法组:', faq, ids[0])

known_subj_sample = {}
for rid in subj_ids:
    if rid in rows:
        known_subj_sample[rows[rid]['grade'] + '年级' + rows[rid]['subject']] = rid
for subj, ids in by_subj.items():
    if subj not in known_subj_sample and ids:
        subj_ids.append(ids[0])
        print('追加学科组:', subj, ids[0])

data = {
    'faq_ids': faq_ids,
    'subj_ids': subj_ids,
    'faq_counts': {k: len(v) for k, v in by_faq.items()},
    'rows': {},
}
for rid in set(faq_ids + subj_ids):
    r = rows.get(rid)
    if not r:
        print('警告: 样例id不在主表:', rid)
        continue
    data['rows'][rid] = {
        '线上id': rid, 'grade': r['grade'], 'subject': r['subject'],
        '语音状态': r['语音状态'], 'type': r['type'],
        '语气配置': r['语气配置'], '命中规则': r['命中规则'],
        '原题目': r['原题目'], '朗读转译文本': r['朗读转译文本'],
    }

json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'按问法 {len(faq_ids)} 条, 按学科 {len(subj_ids)} 条, 共 {len(data["rows"])} 条样例 -> {OUT}')
