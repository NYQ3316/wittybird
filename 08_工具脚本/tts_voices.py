"""只读迁移哈希版到独立候选目录。参数：追溯JSON、转译CSV、外部输出目录。"""
import csv, hashlib, json, re, sys
from collections import defaultdict, Counter
from pathlib import Path
from tts_rules import check, norm
from tts_review import fingerprint, load, LOG, status

ROOT = Path(__file__).resolve().parents[1]
REG = Path(__file__).with_name('tts_ids.json')


def allocate(old, keys):
    ids = list(old.values())
    if any(not re.fullmatch(r'V[0-9]{6}', v) or v == 'V000000' for v in ids):
        raise ValueError('非法编号')
    if len(ids) != len(set(ids)):
        raise ValueError('编号重复')
    result = dict(old)
    n = max((int(v[1:]) for v in ids), default=0)
    for key in sorted(set(keys) - old.keys()):
        n += 1
        if n > 999999:
            raise OverflowError('编号溢出')
        result[key] = f'V{n:06d}'
    return result


def plan(needed, existing):
    groups = {}
    for qid, config in needed.items():
        groups.setdefault(config, []).append(qid)
    result = []
    for config, ids in groups.items():
        candidates = sorted(existing.get(config, ()))
        result.append(dict(ids=sorted(ids), config=config, candidates=candidates,
                           action='review' if candidates else 'create'))
    return sorted(result, key=lambda item: item['ids'][0])


def save(path, data):
    if not path.exists():
        with path.open('xb') as f:
            f.write(data)
    if path.read_bytes() != data:
        raise ValueError('不同内容禁止覆盖：'+str(path))


def dump(obj):
    return (json.dumps(obj,ensure_ascii=False,indent=1,sort_keys=True)+'\n').encode()


def build(trace, source, out, *, export=True, report=None):
    if ROOT in out.resolve().parents or ROOT == out.resolve():
        raise ValueError('候选目录必须在仓库外')
    audio = ROOT/'03_代码/src/assets/shared/audio/questions'
    js = (audio/'voice-index.js').read_text('utf8')
    original = json.loads(js.split('freeze(')[1].split(');')[0])
    records = json.loads(trace.read_bytes())
    bank = json.loads((ROOT/'04_配置/游戏配置/question-bank.json').read_bytes())['questions']
    questions = {str(q['id']):q for q in bank}
    if len(questions)!=len(bank) or not original.keys() <= questions.keys():
        raise ValueError('题库与索引不一致')
    if original != {i:k for k,(_,ids) in records.items() for i in ids} or sum(len(v[1]) for v in records.values())!=len(original):
        raise ValueError('追溯索引冲突')
    old = json.loads(REG.read_bytes()) if REG.exists() else {}
    registry = allocate(old, records)
    groups = defaultdict(set)
    with source.open(encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            groups[r['线上id'].strip()].add((norm(r['原题目']),r['朗读转译文本'].strip(),r['语气配置'].strip()))
    history = load(LOG)
    target = out/'questions'
    if export:
        target.mkdir(parents=True,exist_ok=True)
    findings = {x['id']:x['hits'] for x in report['issues']} if report else {}
    mapping = {i:registry[k] for i,k in original.items()}
    existing = defaultdict(set)
    for k,(config,ids) in records.items():
        if not re.fullmatch('V[0-9a-f]{24}',k):
            raise ValueError(k)
        if export:
            data = (audio/(k+'.ogg')).read_bytes()
            if hashlib.sha256(data).hexdigest()!=config[4]:
                raise ValueError('音频变化：'+k)
            save(target/(registry[k]+'.ogg'),data)
        if config[1]:
            existing[tuple(config[:4])].add(registry[k])
    if export:
        save(target/'fallback-answer.ogg',(audio/'fallback-answer.ogg').read_bytes())
    if export and {p.stem for p in target.glob('*.ogg')} != set(mapping.values())|{'fallback-answer'}:
        raise ValueError('候选集存在额外文件或缺失')
    # 仅产出候选索引；规则告警与旧录音分离，禁止静默换音。
    newjs = js.split('freeze(')[0]+'freeze('+json.dumps(mapping,sort_keys=True)+');'+js.split(');',1)[1].replace('[0-9a-f]{24}','[0-9]{6}')
    if '[0-9]{6}' not in newjs:
        raise ValueError('游戏索引接口变化')
    needed, blocked = {}, {}
    for i,q in questions.items():
        entries = sorted(groups[i])
        state = status(history.get(i),fingerprint(q,entries))
        if len(entries)!=1 or entries[0][0]!=norm(q['stem']) or not all(entries[0]):
            blocked[i] = '待补转译' if not entries else '题干或转译冲突'
            continue
        _,text,tone = entries[0]
        hits = findings.get(i, {}) if report else check(q['stem'],text)
        if state in ('hold','stale') or 'R01' in hits or (hits and state!='lock'):
            blocked[i] = [state,hits]
            continue
        clean = re.sub(r'</?strong>|\[breath\]','',text)
        cfg = (text,tone,* (('Ava',0.78) if clean and clean.isascii() else ('Z5',0.85)))
        if i in original:
            previous = records[original[i]][0]
            if tuple(previous[:4]) != cfg:
                blocked[i] = '旧录音参数缺失或变化，待核验'
            continue
        needed[i] = cfg
    queue = plan(needed,existing)
    save(out/'queue.json',dump(queue))
    save(out/'review.json',dump(blocked))
    if export:
        save(out/'resources.json',dump({registry[k]:v for k,v in records.items()}))
        save(target/'voice-index.js',newjs.encode())
    # 单一发号端提交台账；已有台账不原位覆盖，同步主线后再合并增量。
    if not REG.exists():
        save(REG,dump(registry))
    elif registry!=old:
        save(out/'pending-registry.json',dump(registry))
        raise ValueError('新编号待主线登记，禁止发布')
    print(len(mapping),len(records),len(blocked),len(needed),Counter(x['action'] for x in queue),Counter(x['action'] for x in queue for i in x['ids']))


if __name__ == '__main__':
    build(*map(Path,sys.argv[1:]))
