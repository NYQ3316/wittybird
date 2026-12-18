# -*- coding: utf-8 -*-
"""S29: 固定词组/词典词切断统一回流（jieba 全库清扫后的 curated 修复）
规则：词 W 跨 <strong> 边界且切断点在词内 → 词的 stem 部分回流进块
  move=N：stem 末尾 N 字随词回流（2-4字词）；stem 尾为 [breath] 时字在 breath 前、breath 保留在块前
特例：6900 用户点名三气口节奏；401026026/401006045 含引号；401024039/401014033 成语回流
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s29.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

# id -> 回流字数
M1 = '''4433 4458 4459 4762 4774 5027 5088 604016023 404031013 4129 4130 4132 4147 4163 4174 4175 4220 4237 4284 4334 4394 4395 4411 4415 4417 4423 4425 4430 4441 4450 4453 4470 4478 4706 4729 4733 4735 4747 4773 5042 5055 5062 5072 5079 5332 5352 5386 6386 6422 6774 6776 6856 6857 6866 6899 6908 302004031 405002005 401005005 401011011 401014012 401014016 401015034 401018028 401018033 401019018 401020020 401020025 401020026 401024039 401025008 401025015 401026023 401028015 402016013 402017020 402023011 403010009 403011012 403016012 403019030 403020025 403024038 404003013 404003014 404012019 404023031 404030008 405020031 407007014 301032012 501016019 501016020 501016021 501016024 501023031 501023039 501025023 501026020 501026028 501028015 501028016 501028017 503003052 503008015 503020036 503025034 503025038 504003017 504006017 504010019 504010027 504015014 504016021 504021013 504022006 504024009 504028014 504031015 505009021 505014028 505014029 505019018 505020008 505020014 505026014 507006015 507007035 507007045 507011010 601014025 601024010 601028011 602008038 602023009 604003012 604003016 604004026 604007030 604009012 604010031 604020027 604023025 604024011 604027009 604028011 604028019 604031019 607010022'''
M2 = '''6853 6879 6880 6881 501027009 504012025 504029009 505021019 507006013 507007036 602007035 604003011 604004032 604013017 604020023 607008014'''
M3 = '''607006041'''
SPECIAL = {
    '6900': '我国历史上[breath]第一个[breath]统一的[breath]<strong>中央集权王朝是</strong>？',
    '401026026': '天净沙·秋思标题中，<strong>“天净沙”是</strong>？',
    '401006045': '同学们七手八脚地把新书搬进教室。句中<strong>“七手八脚”形容</strong>？',
    # breath-cross：字在 [breath] 前，回流后 breath 保留在块前
    '402006033': '余数必须比[breath]<strong>除数怎样</strong>？',
    '402023012': '梯形的两条腰长五和七厘米。已知上底四 、下底八厘米，[breath]<strong>周长多少</strong>？',
    '402015030': '班里四人平均有八本书，加入带八本的同学。新[breath]<strong>平均数多少</strong>？',
    '402023013': '梯形的上底、下底之间的垂直距离[breath]<strong>叫作什么</strong>？',
    '407006013': '在秦始皇陵附近出土的人形陶器，常被[breath]<strong>称作什么</strong>？',
    '407007013': '绿野仙踪里，稻草人想向魔法师[breath]<strong>求得什么</strong>？',
    '507007043': '神话精卫填海中，炎帝的小女儿溺水后[breath]<strong>化作了什么</strong>？',
    '601009012': '波光粼粼常用来[breath]<strong>描写什么</strong>？',
}

MAP = {}
for i in M1.split():
    MAP[i] = 1
for i in M2.split():
    MAP[i] = 2
for i in M3.split():
    MAP[i] = 3

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

n_spec, n_move, miss = 0, 0, []
for r in rows:
    rid = r.get('id') or r.get('线上id')
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    if rid in SPECIAL:
        r['朗读转译文本'] = SPECIAL[rid]
        n_spec += 1
        continue
    if rid not in MAP:
        continue
    move = MAP[rid]
    idx = t.find('<strong>')
    if idx == -1:
        miss.append((rid, 'no strong'))
        continue
    stem = t[:idx]
    rest = t[idx:]
    if stem.endswith('[breath]'):
        miss.append((rid, 'breath-tail unexpected'))
        continue
    moved = stem[-move:]
    new_t = stem[:-move] + '<strong>' + moved + rest[8:]
    r['朗读转译文本'] = new_t
    n_move += 1

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'特例替换: {n_spec} 行；回流修复: {n_move} 行；未命中: {miss}')

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
bad = [r['朗读转译文本'][:60] for r in live if r.get('id') in MAP or r.get('线上id') in MAP]
ok = sum(1 for r in live if (r.get('id') in MAP or r.get('线上id') in MAP) and '<strong>' in r['朗读转译文本'])
print(f'V1 MAP 行读回: {ok}/{len(MAP)}')
V2 = sum(1 for r in live if r['朗读转译文本'] == SPECIAL['6900'])
print('V2 点名行:', V2)
V3 = sum(1 for r in live if '[breath][breath]' in r['朗读转译文本'] or '<strong>[breath]' in r['朗读转译文本'])
print('V3 气口异常:', V3)
