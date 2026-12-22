"""题音人工审核事件：只追加，不改原题或转译。"""
import argparse
import hashlib
import json
import os
import re
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path

LOG = Path(__file__).with_name('tts_reviews.jsonl')


def fingerprint(q, entries):
    data = {k:v for k,v in q.items() if k not in ('difficulty','legacy')}
    data['id'] = str(q['id'])  # JSON 数字题号与 SQLite 字符串题号采用同一指纹
    return hashlib.sha256(json.dumps([data, entries], sort_keys=True).encode()).hexdigest()


def load(path):
    grouped = {}
    p = Path(path)
    if p.exists():
        for line in p.read_text('utf8').splitlines():
            event = json.loads(line)
            group = grouped.setdefault(event['qid'], [])
            if event['parent'] != (group[-1]['id'] if group else None):
                raise ValueError('审核历史分叉：'+event['qid'])
            group.append(event)
    return grouped


def status(events, fp):
    if not events or events[-1]['state'] == 'open':
        return 'open'
    return events[-1]['state'] if events[-1]['fp'] == fp else 'stale'


def append(path, qid, fingerprint, action, reason):
    if action not in ('lock','hold','revoke','undo') or not reason.strip():
        raise ValueError('操作或原因错误')
    if not re.fullmatch('[0-9]{9}',qid) or not re.fullmatch('[0-9a-f]{64}',fingerprint):
        raise ValueError('题号或指纹错误')
    p = Path(path)
    lock = Path(str(p)+'.lock')
    fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    tmp = None
    try:
        events = load(p).get(qid, [])
        state = 'open' if action == 'revoke' else action
        if action == 'undo':
            # 重放有效操作栈，连续撤销不会来回切换或把旧确认套到新内容。
            stack = []
            for e in events:
                if e['action'] == 'undo':
                    stack.pop()
                else:
                    stack.append(e)
            if not stack:
                raise ValueError('没有可撤销记录')
            stack.pop()
            state = stack[-1]['state'] if stack else 'open'
            if stack:
                fingerprint = stack[-1]['fp']
        event = dict(id=uuid.uuid4().hex,qid=qid,fp=fingerprint,action=action,state=state,
                     parent=events[-1]['id'] if events else None,reason=reason,
                     time=datetime.now(timezone.utc).isoformat())
        old = p.read_bytes() if p.exists() else b''
        with tempfile.NamedTemporaryFile('wb',dir=p.parent,delete=False) as f:
            tmp = Path(f.name)
            f.write(old + (b'\n' if old and not old.endswith(b'\n') else b''))
            f.write((json.dumps(event,ensure_ascii=False)+'\n').encode())
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp,p)
        return event
    finally:
        if tmp:
            tmp.unlink(missing_ok=True)
        os.close(fd)
        lock.unlink()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('qid')
    p.add_argument('fp',help='复核报告中的内容指纹')
    p.add_argument('action',choices=['lock','hold','revoke','undo'])
    p.add_argument('reason')
    a = p.parse_args()
    print(append(LOG,a.qid,a.fp,a.action,a.reason))
