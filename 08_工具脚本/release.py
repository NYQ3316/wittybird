"""正式 Web 发布：默认只预检；审核清单后 --apply；--verify SHA 仅复核。"""
import argparse, datetime, hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parents[1]
ENTRY = '03_代码/src/index.html'
SITE = 'https://nyq3316.github.io/wittybird/'
API = 'https://api.github.com/repos/NYQ3316/wittybird/actions/workflows/deploy-pages.yml/runs'


def git(*args):
    return subprocess.check_output(['git', '--literal-pathspecs', *args])


def scope(actual, allowed):
    if not allowed or actual != allowed:
        raise ValueError(f'清单不一致，额外 {sorted(actual-allowed)[:8]}，缺少 {sorted(allowed-actual)[:8]}')


def version(text):
    return re.search(r'''\bVERSION:\s*['"]([0-9]+\.[0-9]+)['"]''', text)[1]


def check_version(old, new, changed):
    v = version(new)
    if changed and tuple(map(int,v.split('.'))) <= tuple(map(int,version(old).split('.'))):
        raise ValueError('入口改动须递增版本')
    frames = re.findall(r'''team-competition\.html\?v=([^"'&\s]+)''',new)
    if not frames or set(frames) != {v}:
        raise ValueError('组队 iframe 缓存版本缺失或不一致')
    return v


def snapshot(allowed):
    if git('diff','--cached','--name-only','-z'):
        raise ValueError('暂存区非空，保留现场')
    changes = git('status','--porcelain=v1','-z','--no-renames','-uall').decode().split('\0')
    scope({item[3:] for item in changes if item},allowed)
    result = {}
    for key in allowed:
        f = Path(key)
        if f.is_absolute() or '..' in f.parts or f.resolve() != ROOT/f or f.is_symlink():
            raise ValueError('路径不合法：'+key)
        result[key] = hashlib.sha256(f.read_bytes()).digest() if f.exists() else None
    return result


def tests():
    npm = shutil.which('npm.cmd' if os.name=='nt' else 'npm')
    commands = [[sys.executable,'-B','08_工具脚本/test_release.py']]
    commands += [[npm,'run',name+':test'] for name in ('assets','bird','audio','team','review','bank')]
    commands += [[sys.executable,'-B','06_测试/验收脚本/inventory-test.py'],[npm,'run','bank:validate'],
                 [sys.executable,'-B','08_工具脚本/feishu-bank-sync.py','--check']]
    for cmd in commands:
        run = subprocess.run(cmd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        if run.returncode:
            print(run.stdout.decode('utf8','replace')[-3200:]);run.check_returncode()
        print('通过',cmd[-1],flush=True)


def get(url):
    with urlopen(Request(url,headers={'Cache-Control':'no-cache'}),timeout=25) as r:
        return r.read().decode()


def verify(sha,v):
    deadline = time.monotonic()+900
    state = '等待 main 发布任务'
    while time.monotonic()<deadline:
        nonce = str(time.time_ns())
        try:
            runs = json.loads(get(f'{API}?head_sha={sha}&branch=main&event=push&_={nonce}'))['workflow_runs']
            run = next((r for r in runs if r['head_sha']==sha and r['head_branch']=='main' and r['event']=='push'),None)
            if run:
                state = run['status']
                if state=='completed':
                    if run['conclusion']!='success':
                        raise RuntimeError('发布失败：'+str(run['conclusion'])+' '+run['html_url'])
                    state = '等待站点更新'
                    if get(SITE+'release-sha.txt?v='+nonce).strip()==sha and version(get(SITE+'?v='+nonce))==v:
                        print('已上线',sha,v,SITE);return
        except HTTPError as exc:
            if exc.code not in (404,429,500,502,503,504): raise
            state=str(exc)
        except (URLError,TimeoutError) as exc:
            state=str(exc)
        time.sleep(20)
    raise TimeoutError('未确认上线：'+state)


def main():
    os.chdir(ROOT)
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--apply',action='store_true');mode.add_argument('--verify')
    parser.add_argument('--name');parser.add_argument('--message')
    report=parser.add_mutually_exclusive_group()
    report.add_argument('--luna',help='调用次数:返工次数:采用模块');report.add_argument('--exception',help='未调用原因')
    parser.add_argument('paths',nargs='*');args=parser.parse_args()
    if args.verify:
        if not re.fullmatch('[a-f0-9]{40}',args.verify): parser.error('请传完整提交 SHA')
        return verify(args.verify,version(git('show',args.verify+':'+ENTRY).decode()))
    if not re.fullmatch(r'[\w-]{1,60}',args.name or '') or not (args.message or '').strip(): parser.error('需简述和提交说明')
    if not (re.fullmatch(r'[1-9]\d*:\d+:\S.*',args.luna or '') or (args.exception or '').strip()): parser.error('缺 Luna 记录或例外原因')
    if git('branch','--show-current').strip() not in (b'',b'main'): raise ValueError('只允许 main 或隔离 HEAD')
    if git('remote','get-url','--push','--all','origin').decode().splitlines()!=['https://github.com/NYQ3316/wittybird.git']: raise ValueError('非指定发布地址')
    base=git('rev-parse','HEAD').decode().strip()
    if git('ls-remote','origin','refs/heads/main').decode().split()[0]!=base: raise ValueError('请先同步主线')
    allowed=set(args.paths);before=snapshot(allowed)
    v=check_version(git('show','HEAD:'+ENTRY).decode(),Path(ENTRY).read_text('utf8'),ENTRY in allowed)
    marker='.github/pages-version.txt'
    if marker not in allowed or Path(marker).read_text('utf8').strip()!=v:
        raise ValueError('发布前须确认发布并同步 .github/pages-version.txt 与入口版本，普通提交请直接推送 main')
    record=Path('10_项目管理/提交差异记录')/f'{datetime.date.today():%Y%m%d}_WorkBuddy_{args.name}.diff'
    if record.exists() or record.resolve()!=ROOT/record: raise ValueError('归档冲突')
    tests()
    if before!=snapshot(allowed) or git('rev-parse','HEAD').decode().strip()!=base: raise ValueError('测试期间变更，请重新审核')
    print('预检通过',v,sorted(allowed),flush=True)
    if not args.apply: return
    # 严格按文件暂存，基于索引生成差异，包含新增文件，不包含归档自身。
    git('add','--',*sorted(allowed));git('diff','--cached','--check')
    scope(set(git('diff','--cached','--name-only','--no-renames','-z').decode().split('\0'))-{''},allowed)
    if git('diff','--name-only','-z') or before != {k: hashlib.sha256(Path(k).read_bytes()).digest() if Path(k).exists() else None for k in allowed}:
        raise ValueError('暂存期间文件发生变化，保留现场')
    delta=git('diff','--cached','--no-renames','--full-index')
    with record.open('xb') as f: f.write(delta)
    git('add','--',record.as_posix())
    scope(set(git('diff','--cached','--name-only','--no-renames','-z').decode().split('\0'))-{''},allowed|{record.as_posix()})
    tree=git('write-tree').strip()
    note='Luna: '+args.luna if args.luna else 'Luna-Exception: '+args.exception
    git('commit','-m',args.message,'-m',note)
    sha=git('rev-parse','HEAD').decode().strip()
    if git('rev-parse','HEAD^{tree}').strip()!=tree or git('rev-parse','HEAD^').decode().strip()!=base: raise ValueError('提交内容变化，停止推送')
    print('已提交',sha,flush=True)
    git('push','origin',sha+':refs/heads/main')
    print('已推送，核验 Actions 与站点',flush=True);verify(sha,v)


if __name__=='__main__':
    main()
