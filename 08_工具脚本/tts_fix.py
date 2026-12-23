"""本地转译修正：snapshot / diff / preview / apply / undo。默认只预览。"""
import argparse, csv, hashlib, io, json, os, re, subprocess, tempfile
from collections import Counter, defaultdict
from pathlib import Path
from tts_bank import ROOT, BANK, git
from tts_rules import norm, check
from tts_review import LOG, load, status, fingerprint
from tts_voices import save, dump

BASE = ROOT.parent/'output/tts-edits'
SOURCE = ROOT.parent/'wittybird/tools/tts-samples/题库朗读转译对照表_v6.csv'
PY = Path.home()/'.workbuddy/binaries/python/envs/default/Scripts/python.exe'
TEXT = '朗读转译文本'
RULES = ('笔画','分数比较','纯图计数','诗句续问')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(raw):
    rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'),newline='')))
    if not rows or any(None in r or None in r.values() for r in rows):
        raise ValueError('表结构异常')
    return rows


def grouped(raw):
    groups = defaultdict(list)
    for row in read(raw):
        groups[row['线上id'].strip()].append(row[TEXT])
    return groups


def diff(old,new):
    result = {}
    for i in sorted(old.keys() | new.keys()):
        before,after = old.get(i,[]),new.get(i,[])
        if Counter(before)!=Counter(after):
            result[i] = [before,after]
    return result


def propose(stem,text):
    # 只收窄到已讨论的句式；不推断混合图形、位置题或复杂语义。
    s = norm(stem)
    m = re.fullmatch(r'[「“]?([一-鿿])[」”]?字?有几画\?',s)
    if m:
        c = m[1]
        if re.sub(r'</?strong>|\[breath\]','',text).rstrip('？?') in (c+'有几画',c+'字有几画'):
            return '笔画',f'<strong>{c}</strong>[breath]<strong>有几画</strong>？'
        return '笔画',None
    f = r'[零一二三四五六七八九十百千万]+分之[零一二三四五六七八九十百千万]+'
    m = re.fullmatch(f'({f})(?:\\[breath\\])?([和与]{f}相比，<strong>较[大小]的分数是</strong>？)',text)
    if m and '相比' in s and '分数' in s:
        return '分数比较',m[1]+'[breath]'+m[2]
    m = re.fullmatch(r'([□○])\1+[、,]?(?:一共|共有|一共有|有)?几个\1\?',s)
    if m:
        return '纯图计数','一共<strong>几个'+{'□':'方形','○':'圆形'}[m[1]]+'</strong>？'
    m = re.fullmatch(r'([一-鿿]{5,7})的下一句是什么[？?]?',text)
    if m and s.strip('?').replace('「','').replace('」','')==m[1]+'的下一句是什么':
        return '诗句续问',m[1]+'，<strong>下一句是什么</strong>？'
    return None


def preview(raw,rule):
    rows = read(raw)
    bank = {str(q['id']):q for q in json.loads(git('show','HEAD:'+BANK))['questions']}
    history = load(LOG)
    groups = defaultdict(list)
    for r in rows:
        groups[r['线上id'].strip()].append(r)
    changes,skipped,impact = {},{},{}
    for i,group in groups.items():
        if i not in bank:
            continue
        q = bank[i]
        choices = [propose(q['stem'],r[TEXT]) for r in group]
        if not any(x and x[0]==rule for x in choices):
            continue
        entries = sorted({(norm(r['原题目']),r[TEXT].strip(),r['语气配置'].strip()) for r in group})
        state = status(history.get(i),fingerprint(q,entries))
        r = group[0]
        if len(entries)!=1 or entries[0][0]!=norm(q['stem']) or len(set(choices))!=1:
            skipped[i]='冲突或变题'
        elif state!='open' or any(re.search('人工|用户|暂不改',x['命中规则']) for x in group):
            skipped[i]='保护或待复核'
        elif choices[0][1] is None:
            skipped[i]='非标准问法'
        elif choices[0][1]==r[TEXT]:
            skipped[i]='已符合'
        else:
            new = choices[0][1]
            if check(q['stem'],new):
                skipped[i]='新文本仍有风险'
                continue
            changes[i]=[q['stem'],r[TEXT],new]
            impact[i]=len(group)
            for x in group:
                x[TEXT]=new
                x['命中规则']='本地修正:'+rule
                if x['语音状态']!='待制作':
                    x['语音状态']='待重录'
    out = io.StringIO(newline='')
    writer = csv.DictWriter(out,fieldnames=list(rows[0]),lineterminator='\r\n' if b'\r\n' in raw else '\n')
    writer.writeheader()
    writer.writerows(rows)
    after = out.getvalue().encode('utf-8-sig' if raw.startswith(b'\xef\xbb\xbf') else 'utf8') if changes else raw
    return dict(rule=rule,before=sha(raw),after=sha(after),changes=changes,skipped=skipped,rows=impact,log=sha(LOG.read_bytes()),bank=sha(git('show','HEAD:'+BANK))),after


def replace_if(path,expected,new):
    fd,name = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd,'wb') as f:
            f.write(new)
        if path.read_bytes()!=expected:
            raise ValueError('文件已变化，禁止覆盖')
        os.replace(name,path)
    finally:
        Path(name).unlink(missing_ok=True)


def commit(source,old,new,base):
    if source.name!=SOURCE.name or old==new:
        raise ValueError('目标名称不符或无变更')
    folder = source.parent
    backup = source.with_name(source.stem+'.bak_'+sha(old)[:16]+'.csv')
    save(backup,old)
    save(base/(sha(new)+'.csv'),new)
    # 在隔离目录生成并检查样表，全部通过后才回写。
    with tempfile.TemporaryDirectory() as d:
        temp = Path(d)
        files = [source,folder/'sample_check.json',folder/'题库转译抽检样表_v6.xlsx']
        original = [old]+[p.read_bytes() for p in files[1:]]
        for p,b in zip(files,original):
            save(temp/p.name,new if p==source else b)
        for script in ('refresh_sample.py','make_sample_xlsx.py','check_sample_stale.py'):
            subprocess.run([str(PY),str(SOURCE.parent/script)],cwd=temp,check=True)
        written=[]
        try:
            for p,b in zip(files,original):
                data=(temp/p.name).read_bytes()
                replace_if(p,b,data)
                written.append((p,data,b))
            subprocess.run([str(PY),str(SOURCE.parent/'check_sample_stale.py')],cwd=folder,check=True)
        except Exception:
            for p,data,b in reversed(written):
                replace_if(p,data,b)
            raise


def execute(source,base,action,rule,token):
    base.mkdir(parents=True,exist_ok=True)
    raw=source.read_bytes()
    save(base/(sha(raw)+'.csv'),raw)
    if action=='snapshot':
        print(sha(raw));return
    if action in ('diff','apply','undo') and not re.fullmatch('[a-f0-9]{64}',token):
        raise ValueError('需要完整快照或预览标识')
    if action=='diff':
        changes=diff(grouped((base/(token+'.csv')).read_bytes()),grouped(raw))
        save(base/(token+'-'+sha(raw)+'.json'),dump(changes))
        print('人工变化题号数',len(changes));return
    if action=='preview':
        plan,_=preview(raw,rule)
        key=sha(dump(plan))
        save(base/(key+'.json'),dump(plan))
        print(rule,key,len(plan['changes']),Counter(plan['skipped'].values()));return key
    plan=json.loads((base/(token+'.json')).read_bytes())
    if sha(dump(plan))!=token or sha(raw)!=plan['before' if action=='apply' else 'after']:
        raise ValueError('预览失效或有后续编辑')
    if action=='apply':
        fresh,new=preview(raw,plan['rule'])
        if fresh!=plan:
            raise ValueError('审核意见、规则或题库变化，请重新预览')
    else:
        new=(base/(plan['before']+'.csv')).read_bytes()
        if sha(new)!=plan['before']:
            raise ValueError('快照损坏')
    commit(source,raw,new,base)
    with (base/'history.jsonl').open('a',encoding='utf8') as f:
        from datetime import datetime
        print(json.dumps([datetime.now().isoformat(),action,token,sha(raw),sha(new)]),file=f)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['snapshot','diff','preview','apply','undo'])
    p.add_argument('--rule',choices=RULES,default=RULES[0])
    p.add_argument('--token',default='')
    a=p.parse_args()
    execute(SOURCE,BASE,a.action,a.rule,a.token)
