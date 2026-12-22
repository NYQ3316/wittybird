"""本地只读筛查：tts_rules.py questions.db 转译表.csv [--batch] [--rule R01]。"""
import argparse
import csv
import hashlib
import json
import re
import sqlite3
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path


def check(stem, text):
    out = {}
    plain = re.sub(r'</?strong>', '', text)
    rest = re.sub(r'<strong>[^<>]+</strong>', '', text)
    if re.search(r'</?strong|<breath>', rest, re.I) or re.search(r'<strong>\s*</strong>', text.replace('[breath]', '')):
        out['R01'] = '强调标签空白、嵌套、未配对或错误气口标签'
    plain = re.sub(r'\s+', '', plain)
    if re.search(r'^\[breath\]|\[breath\]$|\[breath\]{1}\[breath\]|\d\[breath\]\d', plain):
        out['R02'] = '气口首尾、连续或切开数字'
    m = re.fullmatch(r'[「“]?([\u4e00-\u9fff])[」”]?字?有几画[？?]?', stem.strip())
    if m:
        target = f'<strong>{m[1]}</strong>[breath]<strong>有几画</strong>？'
        if text.replace('?', '？') != target:
            out['R03'] = '建议：' + target
    spoken = plain.replace('[breath]', '')
    if re.search(r'(?:[○●□■△▲▽▼◇◆☆★][、，,]?){3}', spoken):
        out['R04'] = '图形序列可能泄露答案'
    if '什么什么' in spoken:
        out['R05'] = '重复占位'
    if not re.search(r'关联词|连词|因为|所以|但是|如果|虽然|并且|或者', stem) and re.search(r'填(?:入)?什么(?:关联词|连词)', spoken):
        out['R06'] = '疑似错套关联词模板'
    if len(spoken) >= 40 and '[breath]' not in plain:
        out['R07'] = '长句无气口，建议复核'
    return out


def norm(s):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', s))


def scan(dbpath, source, batch=False, rule=None):
    groups = defaultdict(set)
    with source.open(encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            groups[r['线上id'].strip()].add((norm(r['原题目']), r['朗读转译文本'].strip(), r['语气配置'].strip()))
    db = sqlite3.connect(dbpath.resolve().as_uri()+'?mode=ro', uri=True)
    db.execute('BEGIN')
    sha, changes = db.execute('SELECT sha,changes FROM batches ORDER BY rowid DESC LIMIT 1').fetchone()
    scope = set(json.loads(changes)['review']) if batch else None
    # 缓存按转译、题目内容和程序版本失效，不把规则通过当作人工确认。
    root = dbpath.parent
    cache = sqlite3.connect(root/'rule-cache.db')
    cache.execute('CREATE TABLE IF NOT EXISTS results(k TEXT PRIMARY KEY, hits TEXT)')
    version = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    from tts_review import LOG, load, status, fingerprint
    history = load(LOG)
    decisions = {}
    report = []
    count = runs = 0
    with cache:
        for i, payload in db.execute('SELECT id,payload FROM questions ORDER BY id'):
            if scope is not None and i not in scope:
                continue
            count += 1
            q = json.loads(payload)
            stem = q['stem']
            entries = sorted(groups[i])
            if not entries:
                hits = {'D01':'缺转译记录'}
            elif len(entries) != 1:
                hits = {'D02':'同号冲突'}
            elif entries[0][0] != norm(stem):
                hits = {'D03':'题干变化'}
            elif not entries[0][1]:
                hits = {'D04':'转译为空'}
            else:
                data = {k:v for k,v in q.items() if k not in ('difficulty','legacy')}
                key = hashlib.sha256(json.dumps([version,data,entries],sort_keys=True).encode()).hexdigest()
                row = cache.execute('SELECT hits FROM results WHERE k=?',(key,)).fetchone()
                if row:
                    hits = json.loads(row[0])
                else:
                    hits = check(stem, entries[0][1])
                    cache.execute('INSERT OR IGNORE INTO results VALUES(?,?)',(key,json.dumps(hits)))
                    runs += 1
            fp = fingerprint(q, entries)
            state = status(history.get(i), fp)
            if state != 'open':
                decisions[i] = dict(state=state, fp=fp, hits=hits)
            if state == 'stale':
                hits['D05'] = '人工意见对应内容已变化'
            elif state in ('lock','hold'):
                hits = {k:v for k,v in hits.items() if k.startswith('D') or k=='R01'}
            if rule:
                hits = {k:v for k,v in hits.items() if k == rule}
            if hits:
                report.append(dict(id=i,stem=stem,translations=entries,hits=hits,fp=fp,state=state))
    cache.close()
    db.close()
    body = json.dumps(dict(commit=sha,version=version,count=count,decisions=decisions,issues=report),ensure_ascii=False,indent=2)
    name = ('batch' if batch else 'full')+'-'+(rule or 'all')+'-'+hashlib.sha256(body.encode()).hexdigest()[:16]+'.json'
    path = root/name
    if not path.exists():
        with path.open('x',encoding='utf8') as f:
            f.write(body)
    if path.read_text('utf8') != body:
        raise ValueError('报告校验失败')
    print(name,count,'重算',runs,'命中题数',len(report),Counter(k for x in report for k in x['hits']))
    return path, runs


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('db',type=Path)
    p.add_argument('source',type=Path)
    p.add_argument('--batch',action='store_true')
    p.add_argument('--rule',choices=['R0'+str(i) for i in range(1,8)]+['D0'+str(i) for i in range(1,6)])
    args = p.parse_args()
    scan(args.db, args.source, args.batch, args.rule)
