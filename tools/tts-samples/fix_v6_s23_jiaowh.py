# -*- coding: utf-8 -*-
"""S23: 叫族残缺问法修复（点名 404003001/504003005/604003008 + 同族）
规则：
  R1 重构：块尾=叫、全句无疑问词 → 块内叫之前的一切回流 stem，
     新块 = (叫|这叫) + 补全，stem 尾非标点时加 [breath]
  R2 补全：stem 尾为类别名词 → 叫什么；科学 bare 现象描述 → 叫什么现象；其他 → 叫什么
  R3 特例：101017011 句首疑问词重打块；107002092 听到被切断 → 谁在叫 独立成块
  SKIP：块首即疑问词（哪些会叫/什么动物会汪汪叫）→ 合法不动
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s23.csv'

if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

A = re.compile(r'<strong>([^<]*叫)</strong>？')
QW = re.compile(r'什么|多少|几|怎样|哪些|哪|吗|对吗|如何|怎么')
CAT = re.compile(r'(力|速度|过程|现象|变化|方式|方法|技术|结构|标准|桥|车|坑|城市|定理|程序|文字|发育|能量|物体|部分|体积|天体|繁殖|步骤|规律|算法)$')
OVERRIDE = {'声音的高低': '什么', '声音的强弱': '什么'}

HARD_101017011 = ('谁常在水边跳来跳去<strong>，还会叫</strong>？',
                  '谁<strong>常在水边跳来跳去，还会叫</strong>？')
HARD_107002092 = ('夏夜在水边常会听<strong>到谁在叫</strong>？',
                  '夏夜在水边常会听到[breath]<strong>谁在叫</strong>？')

def breath_for(stem):
    if stem.endswith('[breath]'):
        return ''
    if stem and stem[-1] in '，。：；、！？」”':
        return ''
    return '[breath]'

def completion(stem, subj):
    core = stem.rstrip('，。、；：！？”')
    for k, v in OVERRIDE.items():
        if core.endswith(k):
            return v
    base = core[-1:] if core.endswith('的') is False else core[:-1]
    probe = core if not core.endswith('的') else core[:-1]
    if CAT.search(probe[-4:] if len(probe) >= 4 else probe):
        return '什么'
    if subj in ('科学', 'science'):
        return '什么现象'
    return '什么'

n = 0
log = []
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    new_t = t
    # 特例
    if t == HARD_101017011[0]:
        new_t = HARD_101017011[1]
    elif t == HARD_107002092[0]:
        new_t = HARD_107002092[1]
    else:
        m = A.search(t)
        if not m:
            continue
        inner = m.group(1)
        if re.match(r'^(什么|哪些|谁)', inner):
            continue  # SKIP 合法
        head = t[:m.start()]
        # 叫之前的一切回流 stem；这叫 保留
        sep = len(inner) - 1
        if inner[-2:] == '这叫':
            sep = len(inner) - 2
        stem = head + inner[:sep]
        block = inner[sep:]
        comp = completion(stem, r.get('subject') or '')
        br = breath_for(stem)
        new_t = stem + br + '<strong>' + block + comp + '</strong>？'
    if new_t != t:
        r['朗读转译文本'] = new_t
        n += 1
        log.append((r.get('id') or r.get('线上id'), t, new_t))

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print('修改行数:', n)

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']

# V1 剩余叫块尾（应仅剩 11 条 SKIP 白名单）
SKIP_TXT = set(['下面<strong>哪些会叫</strong>？', '<strong>什么会喵喵叫</strong>？',
                '<strong>什么动物会汪汪叫</strong>？', '<strong>什么动物会喵喵叫</strong>？',
                '<strong>什么小动物会飞，也常站在树上叫</strong>？',
                '<strong>什么常在田边跳，也常在水边叫</strong>？',
                '<strong>什么动物常在一大早大声叫</strong>？',
                '图里<strong>什么会汪汪叫</strong>？'])
left = [r for r in live if A.search(r['朗读转译文本']) and r['朗读转译文本'] not in SKIP_TXT]
print('V1 叫块尾残缺残留:', len(left))
for x in left[:10]:
    print('  ', x.get('id') or x.get('线上id'), x['朗读转译文本'][:70])

# V2 点名 3 行
target = '水蒸气直接变成冰[breath]<strong>叫什么现象</strong>？'
ok = [r for r in back if r['朗读转译文本'] == target]
print('V2 点名行落地:', len(ok), [r['id'] for r in ok])

# V3 气口健康
bad_breath = sum(1 for r in live if '[breath][breath]' in r['朗读转译文本'] or '[breath]<strong>，' in r['朗读转译文本'] or '。[breath]<strong>' in r['朗读转译文本'])
print('V3 气口异常:', bad_breath)

# V4 新块首切词检查：新块首字不能与 stem 尾字成词（抽检叫族新形态）
new_forms = [(r.get('id') or r.get('线上id'), r['朗读转译文本']) for r in live
             if re.search(r'(<strong>)(叫|这叫)(什么)', r['朗读转译文本'])]
print('V4 叫/这叫+什么 新形态行数:', len(new_forms))
for x in new_forms[:8]:
    print('  ', x[0], x[1][:70])
