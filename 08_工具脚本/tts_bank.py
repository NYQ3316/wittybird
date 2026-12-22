"""离线题库增量：先 fetch origin main，再运行本脚本，参数为仓库外的本地工作目录。"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import subprocess

ROOT = Path(__file__).resolve().parents[1]
BANK = '04_配置/游戏配置/question-bank.json'


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def delta(old, new):
    return (sorted(new.keys() - old.keys()), sorted(old.keys() - new.keys()),
            sorted(k for k in old.keys() & new.keys() if old[k] != new[k]))


def rows(bank):
    # 忽略题目排列和对象键顺序；保留选项顺序及配图引用。
    result = {}
    for q in bank['questions']:
        i = str(q['id'])
        if not re.fullmatch('[0-9]{9}', i) or i in result or not q['stem'].strip():
            raise ValueError('题号异常、重复或题干为空：' + i)
        if not all(isinstance(q[k], list) for k in ('correct', 'wrong')):
            raise ValueError('选项异常：' + i)
        text = json.dumps(dict(q, id=i), sort_keys=True, ensure_ascii=False, separators=(',', ':'))
        result[i] = (hashlib.sha256(text.encode()).hexdigest(), text)
    if not result:
        raise ValueError('空题库')
    return result


def sync(folder, ref):
    folder = folder.resolve()
    if ROOT == folder or ROOT in folder.parents:
        raise ValueError('工作目录必须在仓库外')
    sha = git('rev-parse', '--verify', '--end-of-options', ref+'^{commit}').decode().strip()
    raw = git('show', sha+':'+BANK)
    bank = json.loads(raw)
    new = rows(bank)
    folder.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(folder/'questions.db')
    try:
        with db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('CREATE TABLE IF NOT EXISTS batches(sha TEXT PRIMARY KEY, version TEXT, digest TEXT, changes TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)')
            db.execute('CREATE TABLE IF NOT EXISTS questions(id TEXT PRIMARY KEY, fingerprint TEXT, payload TEXT)')
            prev = db.execute('SELECT sha,digest FROM batches ORDER BY rowid DESC LIMIT 1').fetchone()
            if prev and prev[0] != sha:
                git('merge-base', '--is-ancestor', prev[0], sha)
            old = dict(db.execute('SELECT id,fingerprint FROM questions'))
            added, removed, changed = delta(old, {k:v[0] for k,v in new.items()})
            digest = hashlib.sha256(raw).hexdigest()
            if not prev or prev[1] != digest:
                # 先落盘原始快照，再在同一事务中更新题目与增量日志。
                backup = folder/(digest+'.json')
                if not backup.exists():
                    with backup.open('xb') as f:
                        f.write(raw)
                if backup.read_bytes() != raw:
                    raise ValueError('备份校验失败')
                # 仅难度或旧版标识变化时无需重新读题，未知字段保守复核。
                review = added.copy()
                for i in changed:
                    before = json.loads(db.execute('SELECT payload FROM questions WHERE id=?', (i,)).fetchone()[0])
                    after = json.loads(new[i][1])
                    for key in ('difficulty', 'legacy'):
                        before.pop(key, None)
                        after.pop(key, None)
                    if before != after:
                        review.append(i)
                details = dict(added=added, removed=removed, changed=changed, review=sorted(review))
                db.execute('INSERT INTO batches(sha,version,digest,changes) VALUES(?,?,?,?)',
                           (sha, bank['bankVersion'], digest, json.dumps(details)))
                db.executemany('DELETE FROM questions WHERE id=?', [(i,) for i in removed])
                db.executemany('INSERT OR REPLACE INTO questions VALUES(?,?,?)',
                               [(i,*new[i]) for i in added+changed])
            if {i:(h,t) for i,h,t in db.execute('SELECT * FROM questions')} != new:
                raise ValueError('回读不一致，请从 Git 重建')
        print(bank['bankVersion'], len(new), '新增',len(added),'移除',len(removed),'修改',len(changed),'未变',len(new)-len(added)-len(changed))
    finally:
        db.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--ref', default='origin/main')
    args = parser.parse_args()
    sync(args.folder, args.ref)
