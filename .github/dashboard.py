from pathlib import Path
from urllib.parse import quote
from collections import defaultdict
import hashlib, re, sys, html
from PIL import Image

BASE = 'https://github.com/NYQ3316/wittybird'
GAME = 'https://nyq3316.github.io/wittybird/'
WEB = '03_代码/src/'
ROOTS = [WEB+'assets', WEB+'ui', '04_配置/游戏配置/question-images']
OMIT = set(Path(__file__).with_name('retired.txt').read_text(encoding='utf8').splitlines())

def write(path, lines):
    path.write_text('\n'.join(lines)+'\n', encoding='utf8', newline='\n')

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

def home(version,sha,date,subject,count,screens,base):
    commit_url=f'{base}/commit/{sha}'
    lines=[
        '# 笨鸟先飞　/　Web 工作台','',
        f'**[▶ 打开正式游戏 · {version}]({GAME})**　｜　[美术图册 · {count:,} 张](./gallery/)　｜　[游戏配置](#游戏配置)　｜　[题库](#题库)　｜　[策划案](./01_需求/策划案/)','',
        f'上次核实的正式发布　{date}　·　[`{sha[:8]}`]({commit_url})　·　[发布记录]({base}/actions/workflows/deploy-pages.yml)　·　[同步状态]({base}/actions/workflows/dashboard.yml)','',
        f'> {subject}','','## 界面总览','',
        '截图采自 Web v1.222，点击放大。需求来自工作台，素材与代码指向上方正式发布。','',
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
    screens=[]
    for i,(name,doc) in enumerate([
        ('启动页','笨鸟先飞_项目需求总览'),('游戏大厅','笨鸟先飞_项目需求总览'),
        ('题目数量','题库与规则说明'),('起始年级','年级与月份匹配'),
        ('玩家人数','笨鸟先飞_项目需求总览'),('准备入场','笨鸟先飞_项目需求总览')]):
        docpath,=(desk/'01_需求/策划案').glob(doc+'*.md')
        art=WEB+'assets/ui/'+['page-01/login','lobby-v11','page-02','page-03','page-04','page-05'][i]
        js=WEB+'ui/'+('page-05-ready.js' if i==5 else 'lake-lobby.js')
        img=f'screens/{i}.jpg'
        if not all(p.exists() for p in [desk/img,src/art,src/js]): raise ValueError(name)
        screens.append((name,'./'+img,'./'+quote(docpath.relative_to(desk).as_posix()),
                        f'{BASE}/tree/{sha}/'+quote(art),f'{BASE}/blob/{sha}/'+quote(js)))
    readme=desk/'README.md'
    _,marker,tail=readme.read_text(encoding='utf8').partition('## 游戏配置\n')
    if not marker: raise ValueError('缺少编辑区')
    count=gallery(src,desk/'gallery',sha)
    subject=re.sub(r'([\[\]*_`~])',r'\\\1',html.escape(subject.strip()))
    head=home(version,sha,date,subject,count,screens,BASE)
    notice=f'下方为 `cms-trial` 编辑区，修改不会直接发布。请[核对分支差异]({BASE}/compare/main...cms-trial)，仅提交需要发布的文件。'
    write(readme,[head,notice,'',marker+tail.rstrip()])

if __name__=='__main__':
    generate(Path(sys.argv[1]),Path(sys.argv[2]),*sys.argv[3:])
