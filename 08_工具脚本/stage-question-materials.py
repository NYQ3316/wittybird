#!/usr/bin/env python3
"""发布题库规范与储备题图；不生成正式题库，也不改游戏入口。"""
import hashlib
import json
import re
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / '05_资产管理/美术/题图'
SCHEMA = ROOT / '04_配置/游戏配置/question-bank.schema.json'
SPEC = ROOT / '07_技术文档/开发指南/题库与题图技术规范_v1.0.docx'
COUNTS = {'stem': 0, 'option': 14, 'shared': 16}
USE_KEYS = ('stem', 'optionCorrect', 'optionWrong')
PUBLIC_QA = ('width', 'height', 'format', 'transparent', 'pixelComparison', 'renderer')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def stage(site):
    # 发布只从三个固定来源读取，禁止用目录拷贝带入本地别名或旁系资产。
    schema = SCHEMA.read_bytes()
    require(json.loads(schema)['properties']['schemaVersion']['const'] == 1, '题库 Schema 版本错配')
    spec = SPEC.read_bytes()
    with ZipFile(SPEC) as doc:
        require(doc.testzip() is None and 'word/document.xml' in doc.namelist(), '技术规范 Word 包不完整')
    migration = json.loads((SOURCE / 'legacy-icon-migration.json').read_bytes())
    qa = {key: migration['qa'][key] for key in PUBLIC_QA}
    require((qa['width'], qa['height'], qa['format'], qa['transparent']) == (512, 512, 'PNG', True), '题图 QA 规格错配')
    baseline = {key: migration['baseline'][key] for key in ('commit', 'gameVersion', 'htmlSha256', 'questions')}
    counts = dict.fromkeys(COUNTS, 0)
    assets, images, legacy_keys, hashes = [], {}, set(), set()
    for item in migration['assets']:
        key, asset_id = item['legacyKey'], item['id']
        require(re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', key) and key not in legacy_keys, f'旧图键非法或重复：{key}')
        legacy_keys.add(key)
        uses = item['uses']
        require(set(uses) == set(USE_KEYS) and all(type(n) is int and n >= 0 for n in uses.values()), f'使用计数非法：{key}')
        group = 'shared' if uses['stem'] else 'option'
        # 此清单仅迁移旧图；旧口径出现过题干引用即归 shared。
        file = f'{group}/{group}-{key}.png'
        require(len(asset_id) <= 64 and asset_id == f'{group}-{key}' and item['file'] == file, f'题图命名或路径错配：{key}')
        path = SOURCE / file
        require(path.resolve() == SOURCE.resolve() / file, f'题图必须是源目录内的原件：{file}')
        png = path.read_bytes()
        digest = hashlib.sha256(png).hexdigest()
        require(digest == item['sha256'] and digest not in hashes, f'题图 SHA-256 错配或内容重复：{file}')
        hashes.add(digest)
        require(png.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') and len(png) > 33
                and struct.unpack('>IIBBBBB', png[16:29]) == (512, 512, 8, 6, 0, 0, 0), f'题图并非 512×512 RGBA PNG：{file}')
        counts[group] += 1
        assets.append(dict(legacyKey=key, id=asset_id, file=file, uses=uses, sha256=digest))
        images[file] = png
    require(counts == COUNTS == migration['counts'], f'题图数量错配：{counts}')
    actual = {path.relative_to(SOURCE).as_posix() for path in SOURCE.rglob('*') if path.is_file() and path.suffix.lower() == '.png'}
    require(set(images) <= actual, f'迁移题图缺失：{sorted(set(images) - actual)}')
    # 旧迁移清单仍是封闭集；正式题图库后续新增的储备图不在此清单，
    # 改为逐一对照官方题图索引与 04_配置 题图库原件，防止旁系资产混入。
    bank_root = ROOT / '04_配置/游戏配置/question-images'
    bank_files = {asset['file']: asset['id'] for asset in
                  json.loads((ROOT / '04_配置/游戏配置/question-image-index.json').read_bytes())['assets']}
    for relative in sorted(actual - set(images)):
        require(relative in bank_files, f'储备题图未登记正式题图索引：{relative}')
        require((SOURCE / relative).read_bytes() == (bank_root / relative).read_bytes(),
                f'储备题图与正式题图库不一致：{relative}')
        require(bank_files[relative] == Path(relative).stem,
                f'储备题图索引命名不一致：{relative}')

    # 对照发布盘点，确保所有题图都在工作台登记，且指向本次即将上传的文件。
    workbench = site / 'workbench'
    inventory = json.loads((workbench / 'auto-inventory.json').read_bytes())
    records = {row['id']: (row['path'], row['category'], row['status']) for row in inventory['records'] if row['id'].startswith('Q-PNG-')}
    expected = {f"Q-PNG-{item['legacyKey'].upper()}": (f"./question-bank/{item['file']}", 'question', '储备') for item in assets}
    require(records == expected, '工作台题图登记与发布清单不一致')
    payload = {'question-bank.schema.json': schema, 'question-bank-spec-v1.0.docx': spec,
               'manifest.json': (json.dumps(dict(baseline=baseline, counts=counts, qa=qa, assets=assets), ensure_ascii=False, indent=2) + '\n').encode('utf-8'),
               **images}
    destination = workbench / 'question-bank'
    require(not destination.exists(), '发布目标必须是干净的构建目录；不覆盖旧题库资料')
    with TemporaryDirectory(prefix='stage-question-', dir=workbench) as temp:
        bundle = Path(temp) / 'question-bank'
        for relative, data in payload.items():
            target = bundle / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        bundle.rename(destination)
    print(f'题库资料 3 份、题图 {len(images)} 张已校验并纳入 Pages 产物（不含题目）')


if __name__ == '__main__':
    try:
        if len(sys.argv) != 2:
            raise ValueError('用法：stage-question-materials.py <站点目录>')
        stage(Path(sys.argv[1]))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        sys.exit(f'题库资料未纳入发布：{exc}')
