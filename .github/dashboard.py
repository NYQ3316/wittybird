import hashlib, re, sys, html
from PIL import Image
from pathlib import Path
from urllib.parse import quote
from collections import defaultdict
import json
from urllib.parse import unquote


def md(s):
    return html.escape(str(s)).replace('|','&#124;').replace('[','&#91;').replace(']','&#93;').replace('\n',' ')

def pages(out,slug,title,rows):
    links=[]
    for i in range(0,len(rows),100):
        file=f'{slug}-{i//100+1}.md'
        links.append(f'[{i+1}–{min(i+100,len(rows))}](./{file})')
        write(out/file,['# '+title,'','[返回工作台](../README.md)','']+['- '+x for x in rows[i:i+100]])
    return ' · '.join(links) or '无'

def requirements(desk,out):
    root=desk/'01_需求/策划案'
    p=root/'status.json'
    status=json.loads(p.read_text(encoding='utf-8-sig')) if p.exists() else {}
    groups={s:[] for s in ['待开发','开发中','已实现','待确认','历史']}
    docs=sorted(root.rglob('*.md'))
    if not docs: raise ValueError('空需求目录')
    for doc in docs:
        key=doc.relative_to(root).as_posix()
        info=status.get(key,{})
        state=info.get('status','待确认')
        release=info.get('release','—')
        groups[state].append(f'| [{md(doc.stem)}](../{quote(doc.relative_to(desk).as_posix())}) | {md(release)} |')
    rows=['# 需求进度','','[工作台](../README.md) · [策划案目录](../01_需求/策划案/)','',
          '在策划案目录的 status.json 按相对文件名维护进度。未标注的需求归入待确认。文件名中的版本为需求版本。','',
          '`{"示例.md":{"status":"开发中","release":"待定"}}`','']
    for s,items in groups.items():
        rows += [f'## {s} · {len(items)}','']+(['| 需求文档 | 关联版本或说明 |','|---|---|',*items,''] if items else [])
    write(out/'requirements.md',rows)
    return len(docs)

def motions(src,out,sha):
    code=(src/WEB/'ui/bird-sequences.js').read_text(encoding='utf8')
    aliases=json.loads(re.search(r'const aliases\s*=\s*(\{.*?\})\s*;',code,re.S)[1])
    roles=['naonao','pipi','congcong','lele']
    rows=['# 角色动作','','[工作台](../README.md) · [帧映射]('+BASE+'/blob/'+sha+'/'+quote(WEB+'ui/bird-sequences.js')+')','',
          '按 24 FPS 源帧预览，含复用帧。游戏内变速和位移由玩法控制。点击预览查看源目录。','',
          '| 动作 | 闹闹 | 皮皮 | 聪聪 | 乐乐 |','|---|---|---|---|---|']
    for action,title in zip('entrance idle sad-idle success-up success-down-v187 fail-up fail-down-v187 victory applause'.split(),
                            '入场 待机 低落 答对起跳 答对下落 答错起跳 答错下落 胜利 鼓掌'.split()):
        cells=[title]
        for role in roles:
            folder=src/WEB/'assets/characters'/(role+'-sequences')/action
            mapping=aliases.get(role+'/'+action,{})
            n=len(list(folder.glob('frame_*.png')))+len(mapping)
            frames=[]
            for i in range(n):
                with Image.open(folder/f'frame_{mapping.get(str(i),i):04d}.png') as im:
                    im.thumbnail((128,128),Image.Resampling.LANCZOS)
                    bg=Image.new('RGB',im.size,'#e9f3fa')
                    bg.paste(im.convert('RGBA'),mask=im.convert('RGBA').getchannel('A'))
                    frames.append(bg)
            file=f'{role}-{action}.gif'
            frames[0].save(out/file,save_all=True,append_images=frames[1:],loop=0,
                duration=[10*(round((i+1)*100/24)-round(i*100/24)) for i in range(n)])
            cells.append(f'[![{title}](./{file})]({BASE}/tree/{sha}/{quote(folder.relative_to(src).as_posix())})<br>{n} 帧')
        rows.append('| '+' | '.join(cells)+' |')
    write(out/'motions.md',rows)

def inventory(src,out,sha):
    files=sorted(p for root in [src/WEB,src/'04_配置'] for p in root.rglob('*') if p.is_file())
    media={'.png','.jpg','.jpeg','.webp','.svg','.ttf','.woff','.woff2'}
    sounds={'.ogg':(b'OggS',),'.mp3':(b'ID3',b'\xff'),'.wav':(b'RIFF',),'.m4a':()}
    groups=[defaultdict(list),defaultdict(list)]
    dirs=defaultdict(list)
    bad,missing,refs,svg=[],[],set(),[]
    items={}
    def path(p):return p.relative_to(src).as_posix()
    def link(k):return f'[{md(k)}]({BASE}/blob/{sha}/{quote(k)})'
    for p in files:
        ext=p.suffix.lower()
        if ext in {'.js','.mjs','.css','.html','.json'}:
            raw=unquote(p.read_text(encoding='utf-8-sig'))
            refs.update(re.findall(r'(?<![\w.@+-])[\w.@+-]+\.(?:png|webp|jpe?g|svg|woff2?|ttf)\b',raw,re.I))
            for rel in re.findall(r"""["'(]((?:\.{1,2}/|assets/)[^"'()`$?<>\n]+?\.(?:png|webp|jpe?g|svg|woff2?|ttf))["')?]""",raw,re.I):
                if not any((root/rel).is_file() for root in (p.parent,src/WEB,src/WEB/'ui')):
                    missing.append(link(path(p))+' → '+md(rel))
        if ext not in media and ext not in sounds:continue
        k=path(p)
        if k in OMIT:continue
        data=p.read_bytes()
        audio=ext in sounds
        digest=hashlib.sha256(data).hexdigest()
        items[k]=[digest,len(data)]
        groups[audio][digest].append(k)
        if audio:
            dirs[str(Path(k).parent.as_posix())].append(k)
            if not (data[4:8]==b'ftyp' if ext=='.m4a' else data.startswith(sounds[ext])): bad.append(link(k))
        elif ext=='.svg':svg.append(link(k))
    def report(index):
        duplic=[g for g in groups[index].values() if len(g)>1]
        size=sum((len(g)-1)*items[g[0]][1] for g in duplic)
        count=sum(len(g)-1 for g in duplic)
        rows=[f'{len(g)} 份 · {items[g[0]][1]} B/份 · '+' · '.join(map(link,g)) for g in duplic]
        return [f'按文件字节比对，{len(rows)} 组重复，{count} 份额外副本，合计 {size/1048576:.2f} MiB。','',pages(out,'duplicates'+str(index),'相同文件',rows),'']
    unused=[link(k) for g in groups[0].values() for k in g if Path(k).name not in refs and '/characters/' not in k]
    write(out/'audit.md',['# 图片与字体检查','','[工作台](../README.md)','',*report(0),
        f'## 疑似缺失 · {len(set(missing))}','','检查静态相对路径，按源码目录、网页根目录及 UI 页面目录解析。','',pages(out,'missing','疑似缺失',sorted(set(missing))),'',
        f'## 未发现文件名引用 · {len(unused)}','','仅检索 JS、HTML、CSS 和 JSON，排除角色序列。动态路径、构建产物及同名文件可能影响结果，不能据此直接删除。','',pages(out,'unused','待复核',unused),'',
        f'## SVG · {len(svg)}','',pages(out,'svg','矢量图标',svg)])
    total=sum(map(len,dirs.values()))
    rows=['# 音频索引','','[工作台](../README.md)','',f'正式提交中的 {total:,} 个源文件。发布流程排除 questions/Q*.ogg，收录不代表已随网页部署。只检查文件头与内容重复，未试听或转码。','',*report(1),
          f'## 空文件或文件头异常 · {len(bad)}','',pages(out,'bad','音频异常',bad),'']
    for i,(folder,names) in enumerate(sorted(dirs.items())):
        rows.extend([f'### {folder}','',f'{len(names)} 个 · {sum(items[k][1] for k in names)/1048576:.2f} MiB','',
                     pages(out,'audio'+str(i),'音频文件',[link(k)+f' · {items[k][1]} B' for k in names]),''])
    write(out/'audio.md',rows)
    return items,total
def history(out,sha,version,date,subject,count,items):
    def load(file):
        p=out/file
        return json.loads(p.read_text(encoding='utf8')) if p.exists() else {}
    def save(file,data):
        (out/file).write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
    log=load('history.json')
    log.pop(sha,None)
    log={sha:[version,date,subject,count],**log}
    save('history.json',log)
    old=load('inventory.json')
    if old.get('sha')!=sha:
        for file in out.glob('delta*.md'):file.unlink()
        before=old.get('items',{})
        changes=['# 资源变化','','[返回工作台](../README.md)','']
        if before:
            changes.append(f"对照上一次同步 [{old['sha'][:8]}]({BASE}/commit/{old['sha']})，按图片、字体与音频路径及文件内容比较。")
            for tag,keys in [('新增',items.keys()-before.keys()),('移除',before.keys()-items.keys()),('修改',{k for k in items.keys()&before.keys() if items[k]!=before[k]})]:
                changes+=['',f'## {tag} · {len(keys)}','',pages(out,'delta'+tag,tag,[md(k) for k in sorted(keys)])]
        else:changes.append('已建立首次清单，下一次版本同步时显示逐文件变化。')
        write(out/'changes.md',changes)
        save('inventory.json',dict(sha=sha,items=items))
    rows=['# 已同步的正式版本','','[工作台](../README.md) · [最近资源变化](./changes.md)','','| 版本 | 北京时间 | 图册数量 | 较上次 | 发布提交摘要 |','|---|---|---:|---:|---|']
    values=list(log.values())
    for i,(commit,(v,d,msg,n)) in enumerate(log.items()):
        diff=f'{n-values[i+1][3]:+}' if i+1<len(values) else '—'
        rows.append(f'| [{v}]({BASE}/commit/{commit}) | {d.removesuffix(" 北京时间")} | {n} | {diff} | {md(msg)} |')
    write(out/'history.md',rows)

def board(src,desk,sha,version,date,subject,count,tail):
    out=desk/'board'
    out.mkdir(exist_ok=True)
    if out.is_symlink() or any(f.is_symlink() for f in out.iterdir()):raise ValueError('board symlink')
    stale=set(out.glob('*.md'))
    for file in stale:
        if file.name!='changes.md' and not file.name.startswith('delta'):file.unlink()
    docs=requirements(desk,out)
    motions(src,out,sha)
    items,total=inventory(src,out,sha)
    history(out,sha,version,date,subject,count,items)
    config=['# 正式配置与题库','',f'[工作台](../README.md) · [正式提交]({BASE}/commit/{sha})','','下列链接锁定发布提交。工作台首页下方是可独立修改的草稿区。','']
    for k in dict.fromkeys(re.findall(r'/blob/cms-trial/([^)]+)',tail)):
        if k.endswith(('.json','.js')) and (src/unquote(k)).is_file():
            config.append(f'- [{md(unquote(k))}]({BASE}/blob/{sha}/{k})')
    if len(config)<13:raise ValueError('正式配置链接异常')
    write(out/'config.md',config)
    return docs,total


BASE = 'https://github.com/NYQ3316/wittybird'
GAME = 'https://nyq3316.github.io/wittybird/'
WEB = '03_代码/src/'
ROOTS = [WEB+'assets', WEB+'ui', '04_配置/游戏配置/question-images']
OMIT = set(Path(__file__).with_name('retired.txt').read_text(encoding='utf8').splitlines())

def write(path, lines):
    path.write_text('\n'.join(lines).rstrip()+'\n', encoding='utf8', newline='\n')

def gallery(src,out,sha):
    groups = defaultdict(list)
    labels = {'characters':'角色动作','team':'组队竞答','ui':'页面美术','shared':'共用素材'}
    for root in ROOTS:
        assert (src/root).is_dir(), root
        for p in sorted((src/root).rglob('*')):
            path = p.relative_to(src).as_posix()
            if path in OMIT or p.suffix.lower() not in {'.png','.webp','.jpg','.jpeg'}:
                continue
            parts=p.relative_to(src/root).parts
            if root==ROOTS[0]:
                cat=labels.get(parts[0],'其他')
                if len(parts)>2: cat+=' / '+{'congcong-sequences':'聪聪','lele-sequences':'乐乐','pipi-sequences':'皮皮','naonao-sequences':'闹闹'}.get(parts[1],parts[1])
            else:
                cat=('界面插图' if root==ROOTS[1] else '选项与题图')+' / '+parts[0]
            groups[cat].append((path,p))
    total=sum(map(len,groups.values()))
    index=['# 美术图册','',f'[返回工作台](../README.md) · [正式源码]({BASE}/tree/{sha}) · {total:,} 张','',
           '收录 Web 美术目录及题图中的 PNG、JPEG 和 WebP，排除已归档素材。目录归属不代表游戏实际引用。点击缩略图查看原文件。','',
           '| 分类 | 图片数 | 分页 |','|:---|---:|:---|']
    live=set()
    for cat,items in sorted(groups.items()):
        slug=hashlib.sha256(cat.encode()).hexdigest()[:10]
        pages=[f'{slug}-{i+1}.md' for i in range((len(items)+47)//48)]
        nav=' · '.join(f'[{i+1}](./{page})' for i,page in enumerate(pages))
        index.append(f'| {cat} | {len(items)} | {nav} |')
        for i,page in enumerate(pages):
            back=f'[全部分类](./README.md)　 {nav}'
            rows=[f'# {cat}　{i+1} / {len(pages)}','',back,'','| 预览 | 文件与目录 | 像素 |','|:---:|:---|---:|']
            for path,p in items[i*48:i*48+48]:
                digest=hashlib.sha256(p.read_bytes()).hexdigest()[:24]
                thumb=out/'thumb'/digest[:2]/(digest+'.webp')
                live.add(thumb)
                with Image.open(p) as im:
                    w,h=im.size
                    if not thumb.exists():
                        thumb.parent.mkdir(parents=True,exist_ok=True)
                        im.thumbnail((160,108),Image.Resampling.LANCZOS)
                        im.convert('RGBA').save(thumb,quality=82)
                url=f'{BASE}/blob/{sha}/{quote(path)}'
                folder=Path(path).parent.relative_to('03_代码/src' if path.startswith(WEB) else '04_配置').as_posix()
                rows.append(f'| [![预览](./{thumb.relative_to(out).as_posix()})]({url}) | [{p.name}]({url})<br><sub>{folder}</sub> | {w} × {h} |')
            write(out/page,rows+['',back])
            live.add(out/page)
    if not total: raise ValueError('空图册')
    for old in [*out.glob('??????????-*.md'),*out.glob('thumb/*/*.webp')]:
        if old not in live: old.unlink()
    write(out/'README.md',index)
    return total

def home(version,sha,date,subject,count,screens,base,docs,total):
    commit_url=f'{base}/commit/{sha}'
    lines=[
        f'# 《年级答题秀》Web {version} 工作台','',
        f'**[▶ 打开正式游戏 · {version}]({GAME})**　｜　[美术图册 · {count:,} 张](./gallery/)　｜　[游戏配置](#游戏配置)　｜　[题库](#题库)　｜　[策划案](./01_需求/策划案/)','',
        f'[需求进度 · {docs} 份](./board/requirements.md)　｜　[正式配置与题库](./board/config.md)　｜　[版本记录](./board/history.md)　｜　[资源变化](./board/changes.md)','',
        f'[角色动作预览](./board/motions.md)　｜　[图片与字体检查](./board/audit.md)　｜　[音频索引 · {total:,} 个](./board/audio.md)','',
        f'上次核实的正式发布　{date}　·　[`{sha[:8]}`]({commit_url})　·　[发布记录]({base}/actions/workflows/deploy-pages.yml)　·　[同步状态]({base}/actions/workflows/dashboard.yml)','',
        f'> {subject}','','## 界面总览','',
        f'截图采自 Web {version}，点击放大。需求来自工作台，素材与代码指向上方正式发布。','',
        '| 启动与设置 | 大厅与准备 |','|:---:|:---:|']
    def cell(screen):
        name,img,doc,art,code=screen
        links=f'[需求]({doc}) · [素材]({art}) · [代码]({code})'
        return f'[![{name}]({img})]({img})<br>**{name}**　{links}'
    for index in range(0,len(screens),2):
        pair=screens[index:index+2]
        cells=[cell(screen) for screen in pair]
        if len(cells)==1: cells.append('')
        lines.append(f'| {cells[0]} | {cells[1]} |')
    return '\n'.join(lines)+'\n'

def generate(src,desk,sha,date,subject):
    assert re.fullmatch('[a-f0-9]{40}',sha)
    code=(src/WEB/'index.html').read_text(encoding='utf8')
    version='v'+re.search(r"""\bVERSION:\s*['"]([0-9.]+)['"]""",code)[1]
    if (desk/'screens/release.txt').read_text().strip()!=sha or version!='v'+(src/'.github/pages-version.txt').read_text().strip():
        raise ValueError('截图、发布标记与入口不一致')
    if any(f.is_symlink() for f in desk.rglob('*')):
        raise ValueError('不接受工作台符号链接')
    screens=[]
    for i,(name,doc) in enumerate([
        ('启动页','笨鸟先飞_项目需求总览'),('游戏大厅','笨鸟先飞_项目需求总览'),
        ('题目数量','题库与规则说明'),('起始年级','年级与月份匹配'),
        ('玩家人数','笨鸟先飞_项目需求总览'),('准备入场','笨鸟先飞_项目需求总览')]):
        docpath=next(iter(sorted((desk/'01_需求/策划案').glob(doc+'*.md'))),desk/'board/requirements.md')
        art=WEB+'assets/ui/'+['page-01/login','lobby-v11','page-02','page-03','page-04','page-05'][i]
        js=WEB+'ui/'+('page-05-ready.js' if i==5 else 'lake-lobby.js')
        img=f'screens/{i}.jpg'
        if not all(p.exists() for p in [desk/img,src/art,src/js]): raise ValueError(name)
        with Image.open(desk/img) as shot:
            if shot.size!=(1280,720):raise ValueError(name)
            shot.verify()
        screens.append((name,'./'+img,'./'+quote(docpath.relative_to(desk).as_posix()),
                        f'{BASE}/tree/{sha}/'+quote(art),f'{BASE}/blob/{sha}/'+quote(js)))
    readme=desk/'README.md'
    _,marker,tail=readme.read_text(encoding='utf8').partition('## 游戏配置\n')
    if not marker: raise ValueError('缺少编辑区')
    count=gallery(src,desk/'gallery',sha)
    docs,total=board(src,desk,sha,version,date,subject,count,tail)
    subject=re.sub(r'([\[\]*_`~])',r'\\\1',html.escape(subject.strip()))
    head=home(version,sha,date,subject,count,screens,BASE,docs,total)
    notice=f'## 草稿编辑区\n\n下方为 `cms-trial` 编辑区，修改不会直接发布。请[核对分支差异]({BASE}/compare/main...cms-trial)，仅提交需要发布的文件。'
    for page in (desk/'board').glob('*.md'):
        for target in re.findall(r'\]\((\.{1,2}/[^)]+)\)',page.read_text(encoding='utf8')):
            if not (page.parent/unquote(target)).exists():
                raise ValueError(f'{page.name} 链接失效 {target}')
    write(readme,[head,notice,'',marker+tail.rstrip()])

if __name__=='__main__':
    generate(Path(sys.argv[1]),Path(sys.argv[2]),*sys.argv[3:])
