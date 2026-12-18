# -*- coding: utf-8 -*-
"""S22 动词入强调块 + S18 白名单扩展（深度分析后全库清理，用户点名 404010xxx 青蛙小时候叫什么）
规则:
A) 动词族: [动词词根][助词了/到/得]?<strong>(什么|多少|几|怎样)</strong>？
   → [breath]<strong>动词助词疑问词</strong>？（动词起点前一字为标点时不加 breath）
   特例: 一共<strong>多少</strong>？ → [breath]<strong>一共多少</strong>？（前移二字防重复）
B) S18 扩展: [名词短语主语]是<strong>(什么|多少|几)</strong>？ → 主语，<strong>是疑问词</strong>？
   名词尾词白名单扩展（反义词/近义词/下一句/平均数/公因数/百分数/小数/面积/周长/单词/电话/…）
不动:
- 病句族（应该是/转化为是/意味着是/读是/比喻是/会是/自己的是/公民的是/应该说 是…）
- 固定表达（几分之几、星期几、几岁）
- 连词枚举尾（对流和<strong>什么</strong>？）、名词短语尾（很多<strong>什么</strong>？、的重要<strong>什么</strong>？）
- stress 为多字疑问短语（几个N/几天/几只…，S19 已定形态）"""
import csv, re, shutil, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s22.csv'
shutil.copy(CSV, BAK)

# 动词词根（样例逐一确认）
VERBS = [
    '叫', '表示', '说明', '变成', '等于', '看到', '知道', '感觉到', '感觉到',
    '形容', '出现', '保持', '指出', '指出', '填', '加', '写', '写出', '读到',
    '分到', '得到', '属于', '布满', '含有', '分成', '分为', '组成', '用',
    '剩', '还剩', '指', '作', '像', '得', '读', '会', '形容', '找到',
    '包含', '包括', '说', '吃', '喝', '拿', '放', '想', '问', '回答', '决定',
    '得到', '感觉到', '觉得', '认为', '以为', '需要', '用到', '靠着', '凭着',
]
# 排除病句词根（这些 + 是 = 双动词病句，不动）
BAD = re.compile(r'(应该是|转化为|意味着|读是|比喻是|形容是|会是|需要是|又名是|作用是|牺牲在|可以说是|应该是|等多是|间应该|们应该|公民的是|自己的是|应该说)')

# A 类动词模式: 动词+可选助词 + stress 单字疑问词
pat_v = re.compile(
    r'([一-龥])((?:' + '|'.join(VERBS) + r')(?:[了到得])?)<strong>(什么|多少|几|怎样)</strong>？')

def repl_v(m):
    prevch, verb, q = m.group(1), m.group(2), m.group(3)
    breath = '' if prevch in '，。：；、！”？' else '[breath]'
    return f'{prevch}{breath}<strong>{verb}{q}</strong>？'

# 一共特例
pat_yg = re.compile(r'([一-龥])一共<strong>(多少|几)</strong>？')

def repl_yg(m):
    prevch, q = m.group(1), m.group(2)
    breath = '' if prevch in '，。：；、！”？' else '[breath]'
    return f'{prevch}{breath}<strong>一共{q}</strong>？'# B 类: 名词短语主语 + 是 + stress 单字疑问词
NOUN_TAILS = [
    '反义词', '近义词', '下一句', '上一句', '平均数', '公因数', '公倍数',
    '最大公因数', '最小公倍数', '因数', '倍数', '质数', '合数', '百分数',
    '小数', '分数', '简分数', '假分数', '带分数', '整数', '面积', '周长',
    '长度', '高度', '速度', '温度', '单词', '英文单词', '中文意思', '电话',
    '号码', '答案', '结果', '总数', '总量', '份数', '这个数', '那个数',
    '时间', '日期', '颜色', '形状', '大小', '方向', '位置', '顺序', '名称',
    '意思', '含义', '作用', '用途', '功能', '意义', '特点', '特征', '规律',
    '规则', '方法', '方式', '部分', '份', '角', '边', '字', '词', '句',
    '数', '式', '图', '音', '路', '和', '差', '积', '商', '余数', '位数',
    '斤', '克', '米', '厘米', '元', '角分', '升', '毫升', '千克', '克重',
]
pat_b = re.compile(r'([一-龥][一-龥]{1,14})(是)<strong>(什么|多少|几)</strong>？')

def repl_b(m):
    s, shi, q = m.group(1), m.group(2), m.group(3)
    if not any(s.endswith(w) for w in NOUN_TAILS):
        return m.group(0)
    if BAD.search(s):
        return m.group(0)
    return s + '，<strong>' + shi + q + '</strong>？'

with open(CSV, encoding='utf-8-sig', newline='') as f:
    reader = csv.DictReader(f)
    fields = reader.fieldnames
    rows = list(reader)

stats = {'A': 0, 'B': 0, 'C': 0}
changed = []
for r in rows:
    if r.get('语音状态') == '已下线':
        continue
    old = r['朗读转译文本']
    new = pat_yg.sub(repl_yg, old)
    new2 = pat_v.sub(repl_v, new)
    new3 = pat_b.sub(repl_b, new2)
    if new3 != old:
        stats['A'] += len(pat_yg.findall(old))
        stats['B'] += len(pat_v.findall(old))
        stats['C'] += len(pat_b.findall(old))
        r['朗读转译文本'] = new3
        changed.append((r['id'] or r['线上id'], old[:70], new3[:75]))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'备份: {BAK}')
print(f"统计: A(一共特例)={stats['A']}  B(动词族)={stats['B']}  C(S18扩展)={stats['C']}")
print(f'共修改 {len(changed)} 行\n')
for rid, old, new in changed[:40]:
    print(f'{rid}:')
    print(f'  前: {old}')
    print(f'  后: {new}')
