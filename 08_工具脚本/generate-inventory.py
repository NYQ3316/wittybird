#!/usr/bin/env python3
"""从 Git 提交中的工作台资源节点生成状态盘点和有限范围历史摘要。"""
import json
import difflib
import re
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
# 细分规则只用于本次修复之后的提交，不重算此前历史结论。
GRANULAR_BASELINE = '96855824b0596bad6275fdb52fec25efe7fce376'
GAME_INDEX = '03_代码/src/index.html'
LAKE_CODE = {'03_代码/src/ui/lake-lobby.js', '03_代码/src/ui/lake-lobby.css'}


def metadata_only_change(old, new):
    """只识别经过审查的题目信息栏局部样式及版本号；其他变化一律回退。"""
    if not isinstance(old, str) or not isinstance(new, str):
        return False
    version = re.compile(r"^\s*VERSION:\s*'[0-9]+\.[0-9]+',\s*//[^\r\n]*$")
    selector = re.compile(r'#stage\.quiz-active\s+(?:#questionBar\.sprint\s+)?#(?:qRound|qSubject|qType)(?:::before|::after)?')
    props = {'left', 'right', 'width', 'padding-left', 'box-sizing', 'font-size',
             'white-space', 'gap', 'position', 'flex', 'top', 'height'}
    comment = '/* 题目信息分成等宽双栏，轮次和年级科目分别居中。 */'

    def inspect(text):
        lines = text.splitlines(keepends=True)
        opens = [i for i, line in enumerate(lines) if re.fullmatch(r'\s*<style>\s*', line)]
        closes = [i for i, line in enumerate(lines) if re.fullmatch(r'\s*</style>\s*', line)]
        configs = [i for i, line in enumerate(lines) if re.fullmatch(r'\s*const CFG = \{\s*', line)]
        versions = [i for i, line in enumerate(lines) if version.fullmatch(line.rstrip('\r\n'))]
        if len(opens) != 1 or len(closes) != 1 or opens[0] >= closes[0] or len(configs) != 1 or len(versions) != 1:
            return None
        # 版本行所在位置之前不能出现 CFG 对象的结束符；异常结构直接回退。
        if versions[0] <= configs[0] or any('}' in line or '{' in line for line in lines[configs[0] + 1:versions[0]]):
            return None
        return lines, opens[0], closes[0], versions[0]

    def css_line(line):
        pos = 0
        count = 0
        while pos < len(line):
            match = re.match(r'\s*([^{}]+)\{([^{}]*)\}', line[pos:])
            if not match:
                return not line[pos:].strip() and count > 0
            selectors, body = match.groups()
            if not all(selector.fullmatch(s.strip()) for s in selectors.split(',')):
                return False
            for declaration in body.split(';'):
                if not declaration.strip():
                    continue
                if ':' not in declaration:
                    return False
                prop, value = (part.strip() for part in declaration.split(':', 1))
                if prop == 'content':
                    if value != "''":
                        return False
                elif prop == 'background':
                    if value not in {"url('assets/shared/ui/question/quiz-meta-divider.png') center/100% 100% no-repeat",
                                     "url('assets/shared/ui/question/quiz-decisive-badge.png') center/contain no-repeat"}:
                        return False
                elif prop not in props or not value or not re.fullmatch(r'[\w\s.#%+(),-]+', value):
                    return False
            count += 1
            pos += match.end()
        return count > 0

    a, b = inspect(old), inspect(new)
    if a is None or b is None:
        return False

    def allowed(line, index, info):
        stripped = line.strip()
        if index == info[3]:
            return bool(version.fullmatch(line.rstrip('\r\n')))
        if not info[1] < index < info[2]:
            return False
        return not stripped or stripped == comment or css_line(stripped)

    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a[0], b[0], autojunk=False).get_opcodes():
        if tag != 'equal' and (any(not allowed(a[0][i], i, a) for i in range(i1, i2)) or
                               any(not allowed(b[0][j], j, b) for j in range(j1, j2))):
            return False
    return True


SFX_IDS = {'right': 'AUD-SFX-CORRECT', 'wrong': 'AUD-SFX-WRONG', 'jump': 'AUD-SFX-JUMP',
           'combo': 'AUD-SFX-COMBO', 'win': 'AUD-SFX-WIN', 'level': 'AUD-SFX-LEVEL',
           'finale': 'AUD-SFX-FINALE'}


def sfx_method_changes(old, new):
    """仅在完整页面差异局限于已识别音效方法时返回受影响 ID，否则回退。"""
    def spans(text):
        anchor = 'const Sfx = {'
        if text.count(anchor) != 1:
            return None
        start = text.index(anchor) + len(anchor)
        end = text.find('\n};', start)
        if end < 0:
            return None
        section = text[start:end]
        found = {}
        for match in re.finditer(r'(?m)^  (right|wrong|jump|combo|win|level|finale)\s*\([^(){}]*\)\s*\{', section):
            name = match.group(1)
            if name in found:
                return None
            position = match.end()
            depth = 1
            quote = None
            while position < len(section) and depth:
                char = section[position]
                nxt = section[position:position + 2]
                if quote:
                    if char == '\\':
                        position += 2
                        continue
                    if char == quote:
                        quote = None
                    elif char in '\r\n':
                        return None
                elif nxt == '//':
                    stop = section.find('\n', position + 2)
                    if stop < 0:
                        return None
                    position = stop
                    continue
                elif nxt == '/*':
                    stop = section.find('*/', position + 2)
                    if stop < 0:
                        return None
                    position = stop + 2
                    continue
                elif char in "'\"":
                    quote = char
                elif char in '`/':
                    return None
                elif char == '{':
                    depth += 1
                elif char == '}':
                    depth -= 1
                position += 1
            if depth or quote:
                return None
            found[name] = (start + match.start(), start + position)
        if set(found) != set(SFX_IDS):
            return None
        ordered = sorted(found.values())
        if any(a[1] > b[0] for a, b in zip(ordered, ordered[1:])):
            return None
        return found

    if not isinstance(old, str) or not isinstance(new, str):
        return None
    before, after = spans(old), spans(new)
    if before is None or after is None:
        return None

    def mask(text, locations):
        for name, (begin, end) in sorted(locations.items(), key=lambda entry: entry[1][0], reverse=True):
            text = text[:begin] + '__SFX_' + name + '__' + text[end:]
        return text

    if mask(old, before) != mask(new, after):
        return None
    # 只允许既有方法内调整数字参数；增删语句、引入副作用等代码改动需全部回退。
    def shape(text):
        return re.sub(r'(?<![\w.])(?:\d+(?:\.\d+)?|\.\d+)(?![\w.])', '<number>', text)
    for name in SFX_IDS:
        old_method, new_method = old[slice(*before[name])], new[slice(*after[name])]
        if old_method != new_method and shape(old_method) != shape(new_method):
            return None
    return {SFX_IDS[name] for name in SFX_IDS if old[slice(*before[name])] != new[slice(*after[name])]}


def fine_code_dependencies(item):
    """保留局前依赖，并追踪已调用闹闹序列的代码。"""
    paths = set()
    if item.get('id') in {'SCENE-LOBBY-LAKE', 'SCENE-TITLE-COVER', 'MOTION-LAKE-SETUP', 'MOTION-LAKE-COVER'} or item.get('id', '').startswith('ICON-SUBJECT-'):
        paths.update(LAKE_CODE)
    if item.get('role') == 'yellow' and item.get('actionCode') in {'G0', 'G1', 'G2', 'G6', 'G7'}:
        paths.add('03_代码/src/ui/bird-sequences.js')
    return paths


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


def node_changes(commit, parent, old_nodes, nodes, prior, granular=False):
    changed_paths = set(git('diff', '--name-only', '-z', '--no-renames', parent, commit, '--').decode('utf-8').split('\0')) if parent else set()
    metadata_only = False
    sfx_changes = None
    if granular and GAME_INDEX in changed_paths:
        try:
            old_html = git('show', f'{parent}:{GAME_INDEX}').decode('utf-8')
            new_html = git('show', f'{commit}:{GAME_INDEX}').decode('utf-8')
            metadata_only = metadata_only_change(old_html, new_html)
            sfx_changes = sfx_method_changes(old_html, new_html)
        except (subprocess.CalledProcessError, UnicodeDecodeError):
            pass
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
        touched = dependency_changes(dependencies(item) | dependencies(old),
                                     directory_dependencies(item) | directory_dependencies(old), changed_paths)
        if granular:
            # 这些条目使用局前渲染；漏跟踪共享 JS/CSS 会误判为未变化。
            touched.update(changed_paths & (fine_code_dependencies(item) | fine_code_dependencies(old)))
            # 已核实的题目信息栏元数据样式不影响其他资源；题目呈现条目仍需复核。
            if metadata_only and item_id not in {'ANIM-QUESTION-REVEAL', 'Q-STEM-PNG-RUNTIME-V119', 'Q-ANSWER-IMAGE-V119'}:
                touched.discard(GAME_INDEX)
            # 单个合成音效方法变化不波及其他资源；共享函数或调用点变更则保持保守。
            if sfx_changes is not None and item_id not in sfx_changes:
                touched.discard(GAME_INDEX)
        touched = sorted(touched)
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
    # 如果基线不在第一父链上，始终沿用旧规则，不猜测历史起点。
    baseline_index = next((i for i, commit in enumerate(commits) if commit.startswith(GRANULAR_BASELINE)), None)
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
        changes, updates = node_changes(commit, parent, old_nodes, nodes, effective,
                                        granular=baseline_index is not None and index > baseline_index)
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
