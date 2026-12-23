"""统一题音入口。默认同步远端基线并生成离线队列；--export 另建候选资源。"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile
from tts_bank import git, sync, BANK, ROOT
from tts_rules import scan
from tts_review import LOG
from tts_voices import build, dump, REG, save


def validate(ids, mapped, queue, blocked):
    def check(ok, msg):
        if not ok:
            raise ValueError(msg)
    ids, mapped, blocked = set(ids), set(mapped), set(blocked)
    check(mapped <= ids and blocked <= ids, '映射或阻断题号越界')
    seen = set()
    for item in queue:
        qs, cs = item['ids'], item['candidates']
        check(item['action'] in ('create','review'), '无效动作')
        check(qs and len(qs)==len(set(qs)), '队列项为空或重复')
        check(not set(qs) & seen, '跨组重复')
        check(set(qs) <= ids - mapped - blocked, '已映射或阻断题目入队')
        check(len(cs)==len(set(cs)), '候选编号重复')
        check((item['action']=='review') == bool(cs), '动作与候选不一致')
        seen.update(qs)
    check(seen == ids - mapped - blocked, '缺音未完整覆盖')
    return {'题数':len(ids),'已映射':len(mapped),'已有音频需核验':len(mapped & blocked),
            '缺音暂缓':len(blocked-mapped),'入队':len(seen),
            '待制作':sum(len(x['ids']) for x in queue if x['action']=='create'),
            '复用待核':sum(len(x['ids']) for x in queue if x['action']=='review')}


def run(folder, source, trace, export=False, offline=False):
    folder = folder.resolve()
    if ROOT == folder or ROOT in folder.parents:
        raise ValueError('仅允许仓库外输出')
    if not offline:
        git('fetch','origin','main')
    sha = git('rev-parse','HEAD').decode().strip()
    if not offline and sha != git('rev-parse','origin/main').decode().strip():
        raise ValueError('本地与远端不同步，不自动覆盖本地修改')
    index = ROOT/'03_代码/src/assets/shared/audio/questions/voice-index.js'
    inputs = [source,trace,LOG,REG,ROOT/BANK,index]
    def snapshot():
        return {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}
    before = snapshot()
    bank = json.loads(git('show',sha+':'+BANK))
    if bank != json.loads((ROOT/BANK).read_bytes()):
        raise ValueError('题库存在未提交修改')
    ids = {str(q['id']) for q in bank['questions']}
    mapping = json.loads(index.read_text('utf8').split('freeze(')[1].split(');')[0])
    folder.mkdir(parents=True,exist_ok=True)
    lock = folder/'pipeline.lock'
    with lock.open('x'):
        pass
    try:
        sync(folder,sha)
        # 全表查缓存，不能只看题库差异，否则会漏掉单独变更的转译和人工意见。
        path,runs = scan(folder/'questions.db',source)
        report = json.loads(path.read_bytes())
        if report['count']!=len(ids):
            raise ValueError('复核范围不完整')
        out = Path(tempfile.mkdtemp(prefix='run-',dir=folder))
        build(trace,source,out,export=export,report=report)
        queue = json.loads((out/'queue.json').read_bytes())
        blocked = json.loads((out/'review.json').read_bytes())
        stats = validate(ids,mapping,queue,blocked)
        if snapshot()!=before or sha!=git('rev-parse','HEAD').decode().strip():
            raise ValueError('运行期间输入变化，保留上次结果')
        summary = dict(commit=sha,bank=bank['bankVersion'],inputs=before,report=path.name,
                       folder=out.name,export=export,recomputed=runs,issues=len(report['issues']),stats=stats)
        save(out/'summary.json',dump(summary))
        # 成功才切换指针，失败不影响上一批。
        temp = folder/(out.name+'.tmp')
        save(temp,dump(summary))
        os.replace(temp,folder/'latest.json')
        print(out,stats)
        return summary
    finally:
        lock.unlink()


if __name__ == '__main__':
    base = ROOT.parent/'output'
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--folder',type=Path,default=base/'tts-bank')
    p.add_argument('--source',type=Path,default=ROOT.parent/'wittybird/tools/tts-samples/题库朗读转译对照表_v6.csv')
    p.add_argument('--trace',type=Path,default=base/'题音对齐_飞书r4214_20261222/语音追溯.json')
    p.add_argument('--offline',action='store_true',help='使用当前已提交版本，不取远端')
    p.add_argument('--export',action='store_true',help='额外导出六位编号候选副本，不替换游戏')
    run(**vars(p.parse_args()))
