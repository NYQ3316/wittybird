#!/usr/bin/env python3
"""从 Git 提交中的工作台资源节点生成状态盘点和有限范围历史摘要。"""
import json
import os
import posixpath
from datetime import datetime, timezone
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
SOURCE = '03_代码/src/workbench/resource-data.js'
ALLOWED_STATUSES = {'已接入', '有素材未接入', '程序表现待抽离', '缺失', '待确认', '储备'}
ALLOWED_CATEGORIES = {'icon', 'character', 'scene', 'audio', 'animation', 'effect', 'motion', 'expression', 'accessory', 'ui', 'question', 'recommendation', 'mode'}
ASSET_ROOTS = ('05_资产管理/', '03_代码/src/assets/')
# UI 组件及跨页面复用的角色图由页面总览管理，不另作资产候选。
UI_REFERENCE_ROOTS = ('05_资产管理/美术/UI/', '03_代码/src/assets/ui/', '03_代码/src/assets/shared/ui/', '03_代码/src/assets/shared/characters/')
# 这八个文件是历史程序快照，不作为正式角色资源或待登记候选。
LEGACY_CHARACTER_SNAPSHOTS = {
    f'{root}/bird-{role}.png'
    for root in ('03_代码/src/assets/characters', '05_资产管理/美术/角色/预览')
    for role in ('yellow', 'teal', 'blue', 'purple')
}
CODE_BACKED_CATEGORIES = {'icon', 'character', 'animation', 'effect', 'motion', 'expression', 'accessory', 'scene', 'ui', 'audio', 'question'}


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def exists_at(commit, path):
    return subprocess.run(['git', 'cat-file', '-e', f'{commit}:{path}'], cwd=ROOT,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                          check=False).returncode == 0


def nodes_at(commit):
    result = subprocess.run(['git', 'show', f'{commit}:{SOURCE}'], cwd=ROOT,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if result.returncode:
        return None
    extractor = "const vm=require('node:vm');let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>s+=c);process.stdin.on('end',()=>{const result=vm.runInNewContext(s+'\\n;JSON.stringify(RESOURCES)',{}, {timeout:1000});process.stdout.write(result)});"
    data = subprocess.run(['node', '-e', extractor], input=result.stdout,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, cwd=ROOT)
    nodes = json.loads(data.stdout.decode('utf-8'))
    if not isinstance(nodes, list) or any(not isinstance(node, dict) or not isinstance(node.get('id'), str) for node in nodes):
        raise ValueError(f'无效资源节点清单：{commit}')
    if len({node['id'] for node in nodes}) != len(nodes):
        raise ValueError(f'资源节点 ID 重复：{commit}')
    return nodes


def dependencies(item):
    paths = set()
    values = [item.get(field) for field in ('path', 'preview', 'archivePath')]
    # 三视图按文件追踪；任意一张缺失都不能认定为已确认的正式储备。
    values.extend(preview['path'] for preview in item.get('previews', []))
    for value in values:
        if isinstance(value, str) and value:
            path = posixpath.normpath(posixpath.join('03_代码/src/workbench', value.split('#', 1)[0]))
            if path.startswith(('03_代码/', '05_资产管理/')):
                paths.add(path)
    category = normalize_category(item.get('category', ''))
    if category in CODE_BACKED_CATEGORIES and item.get('type') != '规范题图' and not (
        item.get('type') == '正式角色三视图' and item.get('status') != '已接入'
    ):
        paths.add('03_代码/src/index.html')
    return paths


def directory_dependencies(item):
    paths = set()
    for field in ('path', 'preview', 'archivePath'):
        value = item.get(field)
        if isinstance(value, str) and value.split('#', 1)[0].endswith('/'):
            path = posixpath.normpath(posixpath.join('03_代码/src/workbench', value.split('#', 1)[0]))
            if path.startswith(('03_代码/', '05_资产管理/')):
                paths.add(path)
    return paths


def dependency_changes(paths, directories, changed_paths):
    return {changed for changed in changed_paths
            if any(changed == path or path in directories and changed.startswith(path + '/') for path in paths)}


def asset_files_at(commit):
    files = git('ls-tree', '-r', '-z', '--name-only', commit).decode('utf-8').split('\0')
    return {path for path in files if path.startswith(ASSET_ROOTS) and not path.startswith(UI_REFERENCE_ROOTS)
            and path not in LEGACY_CHARACTER_SNAPSHOTS
            and posixpath.splitext(path)[1].lower() in {'.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif',
                                                        '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm',
                                                        '.woff', '.woff2', '.ttf', '.otf', '.psd', '.aseprite'}}


def asset_candidates(commit, nodes):
    mapped = set().union(*(dependencies(item) for item in nodes.values())) if nodes else set()
    # 被规范 PNG 替换的 SVG 仅留作历史参考；不再计入登记或候选。
    mapped.update(path for item in nodes.values() for path in item.get('legacyPaths', []))
    directories = set().union(*(directory_dependencies(item) for item in nodes.values())) if nodes else set()
    return {path for path in asset_files_at(commit)
            if path not in mapped and not any(path.startswith(directory + '/') for directory in directories)}


def normalize_category(category):
    return {'SCENES[]': 'scene', 'B9ORDER / birdDraw()': 'character'}.get(category, category)


def node_changes(commit, parent, old_nodes, nodes, prior):
    changed_paths = set(git('diff', '--name-only', '-z', '--no-renames', parent, commit, '--').decode('utf-8').split('\0')) if parent else set()
    changes = []
    effective = dict(prior)
    for item_id in sorted(set(old_nodes) | set(nodes)):
        old = old_nodes.get(item_id)
        item = nodes.get(item_id)
        if item is None:
            changes.append({'id': item_id, 'category': normalize_category(old.get('category', '')) if old else '待确认',
                            'reason': '资源节点已移除，需确认'})
            continue
        category = normalize_category(item.get('category', ''))
        category = category if category in ALLOWED_CATEGORIES else '待确认'
        if old is None:
            status = item.get('status')
            effective[item_id] = status if status in ALLOWED_STATUSES else '待确认'
            changes.append({'id': item_id, 'category': category, 'reason': '资源节点新增，采用节点声明状态；不等于独立验收结论'})
            continue
        touched = sorted(dependency_changes(dependencies(item) | dependencies(old),
                                            directory_dependencies(item) | directory_dependencies(old), changed_paths))
        old_definition = {key: value for key, value in old.items() if key not in ('status', 'reviewBase')}
        new_definition = {key: value for key, value in item.items() if key not in ('status', 'reviewBase')}
        review_changed = old.get('reviewBase') != item.get('reviewBase')
        reviewed = (review_changed and item.get('reviewBase') == parent and parent
                    and item.get('status') in ALLOWED_STATUSES
                    and old_definition == new_definition and not touched)
        first_status = old.get('status') not in ALLOWED_STATUSES and item.get('status') in ALLOWED_STATUSES
        if reviewed:
            effective[item_id] = item['status']
            changes.append({'id': item_id, 'category': category,
                            'reason': '人工复核声明，基准提交：' + parent + '；不等于独立验收结论'})
        elif first_status and not touched and not review_changed:
            effective[item_id] = item['status']
            changes.append({'id': item_id, 'category': category, 'reason': '首次建立节点状态基线；不等于独立验收结论'})
        elif touched or old != item:
            reasons = []
            if touched:
                reasons.append('关联文件变更：' + '、'.join(touched))
            if old_definition != new_definition:
                reasons.append('节点定义变更')
            if review_changed or old.get('status') != item.get('status'):
                reasons.append('未满足人工复核条件')
            changes.append({'id': item_id, 'category': category, 'reason': '；'.join(reasons)})
            effective[item_id] = '待确认'
        else:
            if item_id not in effective:
                status = item.get('status')
                effective[item_id] = status if status in ALLOWED_STATUSES else '待确认'
    return changes, effective


def main():
    output = Path(sys.argv[1])
    head_result = subprocess.run(['git', 'rev-parse', '--verify', 'HEAD'], cwd=ROOT,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if head_result.returncode:
        raise SystemExit('Git 历史为空或不可用，无法生成资源盘点')
    head = head_result.stdout.decode().strip()
    commits = git('rev-list', '--first-parent', head).decode().splitlines()
    commits.reverse()
    if not commits:
        raise SystemExit('Git 历史为空，无法生成资源盘点')

    nodes_by_commit = {}
    for commit in commits:
        nodes = nodes_at(commit)
        if nodes is not None:
            nodes_by_commit[commit] = {node['id']: node for node in nodes}
    current_nodes = nodes_by_commit.get(head)
    if current_nodes is None:
        raise SystemExit('当前提交缺少资源节点数据，无法生成盘点')

    first_nodes = nodes_by_commit.get(commits[0], {})
    effective = {item_id: item.get('status') if item.get('status') in ALLOWED_STATUSES else '待确认'
                 for item_id, item in first_nodes.items()}
    history = []
    for index, commit in enumerate(commits[1:], start=1):
        nodes = nodes_by_commit.get(commit)
        parent = commits[index - 1]
        old_nodes = nodes_by_commit.get(parent, {})
        if nodes is None:
            effective.clear()
            history.append({'commit': commit, 'parent': parent,
                            'committedAt': git('show', '-s', '--format=%cI', commit).decode().strip(),
                            'message': git('show', '-s', '--format=%s', commit).decode('utf-8', errors='replace').strip(),
                            'summary': '此提交缺少资源节点数据，无法比较', 'changes': [], 'available': False})
            continue
        changes, updates = node_changes(commit, parent, old_nodes, nodes, effective)
        old_candidates = asset_candidates(parent, old_nodes)
        new_candidates = asset_candidates(commit, nodes)
        changed_paths = set(git('diff', '--name-only', '-z', '--no-renames', parent, commit, '--').decode('utf-8').split('\0'))
        for path in sorted(new_candidates - old_candidates):
            changes.append({'id': 'UNMAPPED:' + path, 'category': '待确认',
                            'reason': '发现未映射资产文件，需确认是否为正式资源或副本'})
        for path in sorted(old_candidates - new_candidates):
            changes.append({'id': 'UNMAPPED:' + path, 'category': '待确认',
                            'reason': '未映射资产文件已移除，需确认'})
        for path in sorted(changed_paths & old_candidates & new_candidates):
            changes.append({'id': 'UNMAPPED:' + path, 'category': '待确认',
                            'reason': '未映射资产文件有变更，需确认是否为正式资源或副本'})
        for item_id in old_nodes.keys() - nodes.keys():
            effective.pop(item_id, None)
        effective.update(updates)
        categories = {}
        for change in changes:
            category = change['category']
            categories[category] = categories.get(category, 0) + 1
        summary = ('涉及 ' + '、'.join(f'{category} {count} 项' for category, count in sorted(categories.items()))
                   if changes else '未检测到资源节点或关联文件变化')
        history.append({'commit': commit, 'parent': parent,
                        'committedAt': git('show', '-s', '--format=%cI', commit).decode().strip(),
                        'message': git('show', '-s', '--format=%s', commit).decode('utf-8', errors='replace').strip(),
                        'summary': summary, 'changes': changes})

    records = []
    for item_id, item in current_nodes.items():
        category = normalize_category(item.get('category', ''))
        category = category if category in ALLOWED_CATEGORIES else '待确认'
        paths = dependencies(item)
        missing = sorted(path for path in paths if not exists_at(head, path))
        status = effective.get(item_id, '待确认')
        reason = '沿用最近提交的资源节点状态；状态不等于独立验收结论。' if status != '待确认' else '资源状态或关联变更无法可靠核实，需人工确认。'
        if missing:
            status = '待确认'
            reason = '资源状态或关联变更无法可靠核实，需人工确认。 关联路径在当前提交中不可验证：' + '、'.join(missing)
        records.append({'id': item_id, 'path': item.get('publishedPreview') or item.get('path') or '', 'category': category,
                        'role': item.get('role'), 'status': status, 'reason': reason})

    candidates = [{'path': path, 'status': '待确认',
                   'reason': '已提交文件尚未映射到资源节点，可能为副本或其他文件，需人工确认'}
                  for path in sorted(asset_candidates(head, current_nodes))]
    current_changes = history[-1]['changes'] if history else []
    status_counts = {status: sum(record['status'] == status for record in records) for status in sorted(ALLOWED_STATUSES)}
    text = f"资源节点 {len(records)} 项，另有 {len(candidates)} 个未映射资产文件待确认；Git 第一父链历史回溯 {len(history)} 次提交，最新提交涉及 {len(current_changes)} 个节点或候选文件变更。"
    text += ' 历史来源为 Git 提交记录，发布 JSON 每次部署重算。'
    result = {'gitHead': head, 'generatedAt': datetime.now(timezone.utc).isoformat(),
              'historyRange': {'firstCommit': commits[0], 'lastCommit': head, 'firstParentChain': True},
              'summary': {'total': len(records), 'changed': len(current_changes),
                          'pending': status_counts['待确认'], 'candidateCount': len(candidates),
                          'byStatus': status_counts, 'text': text},
              'records': records, 'candidates': candidates, 'changes': current_changes, 'history': history}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as report:
            report.write(f'## 自动盘点\n\n提交：`{head}`\n\n{text}\n')
    print(text)


if __name__ == '__main__':
    main()
