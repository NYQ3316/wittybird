#!/usr/bin/env python3
"""飞书题目表 → 游戏题库配置生成器与漏配校验门禁。

配置规则（唯一口径，禁止逐题手工改题库 JSON 绕过本工具）：
  1. 飞书 F/G/H 分别映射题库 stem / correct / wrong；G/H 以 " / " 分隔多个选项。
  2. 飞书 I 列登记本题正式 assetId（以 " / " 分隔），所有引用必须在 question-image-index.json 中。
  3. 题干图 pic 由展示区规则单独给定（pic.assetId/n/b 或 pic.groups），不从答案反推。
  4. 答案/干扰项中，凡文本能完整解析为「颜色+形状」图形名（可带数量，支持 "、" / "和" 连接）
     的选项，一律自动生成 optionImages[side][index] = 有序 assetId 数组：
       - 单个图形名 → 单元素数组（v1.181 makeOptionGroup：只显示图形，不显示选项文字）；
       - 多个/带数量图形 → 按文本出现顺序和数量展开为有序数组；
       - 概念项（如「两个都有」「每种都有1个」「一样多」）→ 不配图，保留文字。
  5. 解析出的 assetId 必须同时出现在飞书 I 列（若登记）与正式题图索引，缺少即报错。

用法：
  python feishu-bank-sync.py --check
  python feishu-bank-sync.py --generate --feishu <csv|json> --output <question-bank.json>
"""
import argparse
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BANK = ROOT / '04_配置/游戏配置/question-bank.json'
INDEX = ROOT / '04_配置/游戏配置/question-image-index.json'

# 中文规范图形名 → 正式 assetId（与 question-image-index.json 一致；黄星星复用 shared-star）
SHAPE_ASSETS = {
    '蓝正方形': 'shared-square-blue',
    '红正方形': 'shared-square-red',
    '绿圆形': 'shared-circle-green',
    '橙圆形': 'shared-circle-orange',
    '紫三角形': 'shared-triangle-purple',
    '黄星星': 'shared-star',
    '红星星': 'shared-star-red',
    '蓝菱形': 'option-diamond',
    '朝下的橙三角形': 'option-triangle-down',
    '朝右的绿三角形': 'option-triangle-right',
    '朝左的玫红三角形': 'option-triangle-left',
    '空心圆': 'shared-circle-outline',
    '实心圆': 'shared-circle-solid',
    '空心正方形': 'shared-square-outline',
    '实心正方形': 'shared-square-solid',
}
SHAPE_RE = '|'.join(sorted(map(re.escape, SHAPE_ASSETS), key=len, reverse=True))
TOKEN_RE = re.compile(r'(?:(\d+)\s*个?)?(' + SHAPE_RE + r')')


def parse_option_ids(text, shapes=SHAPE_ASSETS):
    """把一条答案文本解析为有序 assetId 数组；非纯图形描述返回 None。

    括号内若注明「交替排列/间隔排列」，两色图形按交替穿插展开，从数量较多者起头；
    否则按文本出现顺序和数量依次展开。
    """
    if text is None:
        return None
    raw = str(text)
    note = ''.join(a or b for a, b in re.findall(r'（([^）]*)）|\(([^)]*)\)', raw))
    s = re.sub(r'（[^）]*）|\([^)]*\)', '', raw).strip()
    if not s:
        return None
    pattern = '|'.join(sorted(map(re.escape, shapes), key=len, reverse=True))
    token = re.compile(r'(?:(\d+)\s*个?)?(' + pattern + r')')
    parts = []
    for part in re.split(r'[、,，]|和', s):
        m = token.fullmatch(part.strip())
        if not m:
            return None
        count = int(m.group(1) or 1)
        if count < 1 or count > 12:
            return None
        parts.append((shapes[m.group(2)], count))
    if re.search(r'交替|间隔', note) and len(parts) == 2:
        (a, na), (b, nb) = parts
        if nb > na:
            (a, na), (b, nb) = (b, nb), (a, na)
        ids = []
        while na or nb:
            if na:
                ids.append(a); na -= 1
            if nb:
                ids.append(b); nb -= 1
        return ids
    ids = []
    for aid, count in parts:
        ids.extend([aid] * count)
    return ids or None


def option_images_for(correct, wrong, shapes=SHAPE_ASSETS):
    """按 correct/wrong 的原始索引生成 optionImages；无一命中返回 None。"""
    oi = {}
    for side, values in (('correct', correct), ('wrong', wrong)):
        for i, val in enumerate(values):
            ids = parse_option_ids(val, shapes)
            if ids:
                oi.setdefault(side, {})[str(i)] = ids
    return oi or None


def split_cell(value):
    if value is None:
        return []
    return [x.strip() for x in str(value).split(' / ') if x.strip()]


def load_rows(path):
    """读取飞书导出表：JSON 数组或 CSV（表头含 id、F、G、H、I）。"""
    p = Path(path)
    text = p.read_text(encoding='utf-8-sig')
    if p.suffix.lower() == '.json':
        data = json.loads(text)
        return [dict(id=str(x['id']), F=x.get('F', ''), G=x.get('G', ''),
                     H=x.get('H', ''), I=x.get('I', '')) for x in data]
    rows = []
    for row in csv.DictReader(text.splitlines()):
        if row.get('id', '').strip():
            rows.append({k: (row.get(k) or '').strip() for k in ('id', 'F', 'G', 'H', 'I')})
    return rows


def registered_assets(index_path=INDEX):
    return {a['id'] for a in json.loads(Path(index_path).read_text(encoding='utf-8'))['assets']}


def check(bank_path=BANK, index_path=INDEX):
    """门禁：全库校验图形选项是否都按规范配置了 optionImages，资产是否已登记。"""
    bank = json.loads(Path(bank_path).read_text(encoding='utf-8'))
    assets = registered_assets(index_path)
    issues = []
    checked, with_images = 0, 0
    for q in bank['questions']:
        oi = q.get('optionImages') or {}
        for side in ('correct', 'wrong'):
            for i, val in enumerate(q.get(side, [])):
                expected = parse_option_ids(val)
                if not expected:
                    continue
                checked += 1
                actual = oi.get(side, {}).get(str(i))
                if actual is None:
                    issues.append(f"Q{q['id']} {side}[{i}]「{val}」应自动配选项图，实际缺失")
                    continue
                norm = [actual] if isinstance(actual, str) else actual
                if not isinstance(norm, list) or norm != expected:
                    issues.append(f"Q{q['id']} {side}[{i}]「{val}」选项图不一致：期望 {expected}，实际 {actual}")
                with_images += 1
        # 所有 optionImages 引用必须是已登记资产
        for side, mapping in oi.items():
            for pos, aid in mapping.items():
                ids = [aid] if isinstance(aid, str) else aid
                for a in ids:
                    if a not in assets:
                        issues.append(f"Q{q['id']} optionImages.{side}.{pos} 引用未登记资产：{a}")
    print(f'[feishu-bank-sync --check] 题库 {bank.get("bankVersion")} | '
          f'图形选项 {checked} 项（已配图 {with_images}）| 问题 {len(issues)}')
    for line in issues[:50]:
        print('  !', line)
    return issues


def generate(bank_path, rows, index_path=INDEX, out_path=None):
    """由飞书 F/G/H/I 重建题干、答案与 optionImages；保留原有 pic 等展示配置。"""
    bank = json.loads(Path(bank_path).read_text(encoding='utf-8'))
    assets = registered_assets(index_path)
    by_id = {q['id']: q for q in bank['questions']}
    issues, changed = [], set()
    for r in rows:
        qid = int(r['id'])
        q = by_id.get(qid)
        if q is None:
            issues.append(f'Q{qid} 不在题库中（可能已弃用），跳过')
            continue
        icons = split_cell(r.get('I'))
        for aid in icons:
            if aid not in assets:
                issues.append(f'Q{qid} 飞书 I 列含未登记资产：{aid}')
        if r.get('F'):
            q['stem'] = r['F'].strip()
        for col, side in (('G', 'correct'), ('H', 'wrong')):
            if r.get(col):
                q[side] = split_cell(r[col])
        oi = option_images_for(q['correct'], q['wrong'])
        if oi:
            q['optionImages'] = oi
        else:
            q.pop('optionImages', None)
        changed.add(qid)
    if issues:
        raise ValueError('生成前校验未通过：\n' + '\n'.join(issues[:30]))
    text = json.dumps(bank, ensure_ascii=False, indent=1) + '\n'
    if out_path:
        Path(out_path).write_text(text, encoding='utf-8', newline='\n')
    print(f'[feishu-bank-sync --generate] 已按飞书重建 {len(changed)} 道题的 stem/correct/wrong/optionImages'
          + (f' → {out_path}' if out_path else '（未写文件）'))
    return bank


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='只读校验题库图形选项配置是否漏配')
    parser.add_argument('--generate', action='store_true', help='由飞书导出表生成题库配置')
    parser.add_argument('--feishu', help='飞书导出 CSV/JSON 路径（id,F,G,H,I）')
    parser.add_argument('--input', default=str(BANK), help='基线题库路径')
    parser.add_argument('--index', default=str(INDEX), help='正式题图索引路径')
    parser.add_argument('--output', help='生成结果输出路径，不传则不写文件')
    args = parser.parse_args()
    if args.generate:
        if not args.feishu:
            parser.error('--generate 需要 --feishu')
        generate(args.input, load_rows(args.feishu), args.index, args.output)
    if args.check or not args.generate:
        problems = check(args.input, args.index)
        if problems:
            sys.exit(1)


if __name__ == '__main__':
    main()
