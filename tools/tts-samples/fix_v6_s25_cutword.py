# -*- coding: utf-8 -*-
"""S25: S21 切词残余全库清扫
规则（S21 同款）：stress 前字+块首字构成被切断的词 → 前字回流进块
  move1: 2字词切在前字|块首（小|写形式 → <strong>小写形式）
  move2 特例: 3字词切在 词首2字|块首（凹面|镜 → <strong>凹面镜；班干|部；诺贝|尔；润滑|油；邱少|云）
字母行特例: 字母X(无空格)的<strong> → 字母X[breath]的<strong>（用户点名 5302）
"""
import csv, shutil, sys, io, os, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CSV = '题库朗读转译对照表_v6.csv'
BAK = '题库朗读转译对照表_v6.bak_s25.csv'
if not os.path.exists(BAK):
    shutil.copy(CSV, BAK)
    print('备份 ->', BAK)
else:
    print('备份已存在，跳过（防重入）')

# move1: 2字词切断（前字回流）
CUT1 = set('''
主要 哺乳 液体 服务 必须 照明 分词 观察 测量 称量 繁殖 平滑 爬行 消毒 解毒
日心 一片 柳叶 没有 移动 电话 短信 投诉 事故 开斋 火把 三月 对歌 盘王 正确
进化 气体 白色 火警 急救 报警 泼水 固体 物主 恰当 传统 做法 最大 最小 应该
宾格 否定 这种 时候 械能 迟到 困难 网络 共同 大声 专用 肯定 这个 航天 看成
添上 细小 反应 同学 少数 大写 小写 数量 一样 氧气 花纹 地球 遇到 脊椎 暗处
太阳 听到 针织 走路 结出 互为 范围 动力 淡水 费力 传播 来源 日常 现象 电流
内能 缺少 一般 处于 系统 学能 蒸腾 有效 森林 手机 中华 火灾 批评 唠叨 落水
爱护 受到 曲作 作曲 求学 书法 殖民 完整 成文 圆周 纪念 周期 经过 光能 利用
电器 尊重 根本 古代 整理 行为 权利 自己 他人 不定 欢吃 平面 排列 说明 依据
说话 错别 转折 水资 绝缘 这样 化成 百分 立体 电池 认识 蚂蚁 重叠 声调 检字
略微 顿时 相互 机敏 摇曳 空旷 摆动 形容 耳朵
'''.split())

# move2: 3字词切断，词首2字回流 (pair -> 前两字)
CUT2 = {'面镜': '凹面', '滑油': '润滑', '干部': '班干', '贝尔': '诺贝', '少云': '邱少'}

rows = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
fields = list(rows[0].keys())

n1, n2, n3 = 0, 0, 0
for r in rows:
    t = r.get('朗读转译文本', '')
    if r.get('语音状态') == '已下线':
        continue
    new_t = t
    # move1
    for p in CUT1:
        old = p[0] + '<strong>' + p[1]
        new = '<strong>' + p
        if old in new_t:
            new_t = new_t.replace(old, new)
            n1 += 1
    # move2
    for pair, head in CUT2.items():
        old = head + '<strong>' + pair[1]
        new = '<strong>' + head + pair[1]
        if old in new_t:
            new_t = new_t.replace(old, new)
            n2 += 1
    # 字母行气口
    new_t = re.sub(r'(字母[A-Za-z])的<strong>', r'\1[breath]的<strong>', new_t)
    if new_t != t:
        if re.search(r'字母[A-Za-z]\[breath\]的<strong>', new_t):
            n3 += 1
        r['朗读转译文本'] = new_t

with open(CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    w.writerows(rows)

print(f'move1 词对修复: {n1} 处；move2 三字词: {n2} 处；字母行气口: {n3} 行')

# 读回验证
back = list(csv.DictReader(open(CSV, encoding='utf-8-sig')))
live = [r for r in back if r.get('语音状态') != '已下线']
pat = re.compile(r'([一-龥])<strong>([一-龥])')
left = set()
for r in live:
    t = r['朗读转译文本']
    for m in pat.finditer(t):
        p = m.group(1) + m.group(2)
        if p in CUT1:
            left.add(p)
print('V1 move1 残留词对:', len(left), sorted(left)[:10])
left2 = [p for p in CUT2 if (CUT2[p] + '<strong>' + p[1]) in ''.join(r['朗读转译文本'] for r in live)]
print('V2 move2 残留:', left2)

# V3 点名行
hit = [(r.get('id') or r.get('线上id'), r['朗读转译文本']) for r in back if '字母B[breath]的<strong>小写形式是</strong>？' in r['朗读转译文本']]
print('V3 点名行:', hit)

# V4 气口健康
bad = [r['朗读转译文本'][:50] for r in live if '[breath][breath]' in r['朗读转译文本']]
print('V4 气口双写:', len(bad))
