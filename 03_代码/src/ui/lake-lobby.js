/* 游戏资源路径以入口页面为基准，兼容站点子路径及离线目录。 */
const GameAssets = Object.freeze({
  lobby: file => `./assets/ui/page-01/${file}.png`,
  character: id => `./assets/shared/characters/character-${id}.png`,
  question: file => `./assets/shared/ui/question/${file}.png`,
  audio: file => `./assets/shared/audio/${file}`
});

/* 湖畔局前绘制层：流程、配置和题库继续由游戏入口管理。 */
const LakeLobby = (() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const seatArt = [
    ['summit','step','0.5 -0.5 64 64',270,41.6,[[1,273.92,399.872,-103.79,4.438,0,0]]],
    ['quiz','bolt','0 -0.5 64 64',730,39.04,[[3,273.92,399.872,-103.255,5.219,.535,.781]]],
    ['school','cap','0 0 64 64',1190,37.44,[[2,267.776,399.872,-97.801,5.219,.2615,.3905]]],
    ['teams','team','0 3 64 64',1650,35.52,[[4,249.856,312.32,-93.208,5.39,-70.756,-88.695],[2,222.208,312.32,-81.158,5.39,71.717,89.305]]]
  ];
  // 正式素材按组件和状态装配；保留真实按钮与原有流程接口。
  const image = (file, cls = '') => `<img class="${cls}" src="${GameAssets.lobby(file)}" alt="" draggable="false">`;
  const characterImage = (id, cls = '') => `<img class="${cls}" src="${GameAssets.character(id)}" alt="" draggable="false">`;
  const pair = (file, cls) => `<span class="lake-pair ${cls}" aria-hidden="true">${image(file+'-idle','lake-idle')}${image(file+'-focus','lake-focused')}</span>`;
  const subjectFiles = {chinese:'chinese',math:'math',science:'science',morals:'ethics',english:'english',computer:'computing',extra:'extras'};
  const setupLabels = {target:['选择目标台阶数','级'], rounds:['选择题目数量','题'], players:['选择玩家人数','人'], grade:['选择起始年级','年级']};

  // 四席的位置与角色构图沿用正式素材原型。
  function birdImage([id,size,full,crop,feet,dx,fx]) {
    return `<img class="lake-bird" src="${GameAssets.character(id)}" alt="" draggable="false" style="--size:${size}px;--full:${full}px;--crop:${crop}px;--feet:${feet}px;--dx:${dx}px;--fx:${fx}px">`;
  }
  // 显示顺序按原型，data-index 保持业务模式索引，避免入口跳错。
  function home(modes) {
    const art = [
      {index:3, arch:'team', x:270, idle:334, focus:422},
      {index:1, arch:'quiz', x:730, idle:326, focus:422},
      {index:2, arch:'school', x:1190, idle:326, focus:416},
      {index:0, arch:'review', x:1650, idle:326, focus:388}
    ];
    const src = file => `./assets/ui/page-01/campus-stage/${file}`;
    const pic = (file, cls) => `<img class="${cls}" src="${src(file)}" alt="" draggable="false">`;
    const layer = (file, cls) => pic(`舞台/${file}.png`, cls);
    return `<div class="lake-stage campus-home"><img class="campus-bg" src="./assets/ui/page-01/login/campus-background.png?v=1.192" alt="" draggable="false">${layer('track','campus-track')}
      <div class="lake-seats" role="radiogroup" aria-label="玩法">${art.map(({index,arch,x,idle,focus}) => {
        const mode = modes[index], review = arch === 'review';
        const bird = (state, cls) => pic(`${state}/${mode.name}.png`,cls);
        const mark = cls => `<span class="campus-review-mark ${cls}"></span>`;
        return `<button type="button" class="lake-seat campus-seat" role="radio" aria-checked="false" tabindex="-1" data-action="mode" data-index="${index}" data-mode="${arch}" style="--x:${x}px;--iw:${idle}px;--fw:${focus}px">
          <span class="campus-body">${layer('arch-'+arch,'campus-back rest')}${layer('arch-gold','campus-back on')}
          ${review ? `<span class="campus-bird rest campus-review-art">${bird('待机','') }<span class="campus-review-paper idle">${mark('idle')}</span></span><span class="campus-bird on campus-review-art">${bird('选中','')}<span class="campus-review-paper focused"><span class="campus-review-number"><span>—</span></span>${mark('focused')}</span></span>` : bird('待机','campus-bird rest')+bird('选中','campus-bird on')}
          ${layer('lip-idle','campus-lip rest')}${layer('lip-focus','campus-lip on')}
          <span class="campus-people">${mode.fixedPlayers===1?'1人':mode.theme==='team'?'2人 / 4人':`${mode.minPlayers ?? 2}～4人`}</span><span class="campus-label">${mode.name}</span>
          ${review ? `<span class="lake-review-count campus-tag" aria-label="待回顾错题数量读取中">${layer('bookmark','')}<span class="campus-tag-line"><b>—</b><small>题</small></span></span>` : ''}
          ${layer('spark-left','campus-flash')}${layer('spark-right','campus-flash right')}</span></button>`;
      }).join('')}</div></div>`;
  }

  function setReviewCount(screen, count) {
    if (!Number.isSafeInteger(count) || count < 0) return false;
    const seat = screen.querySelector('[data-mode="review"]');
    if (!seat) return false;
    const text = count ? `-${count}` : '0';
    seat.dataset.reviewState = count ? 'pending' : 'clear';
    seat.querySelector('.lake-review-count b').textContent = text;
    const number = seat.querySelector('.campus-review-number span');
    number.textContent = text;
    const fit = (node, width, height) => {
      node.style.transform = '';
      if (node.offsetWidth && node.offsetHeight) node.style.transform = `scale(${Math.min(1,width/node.offsetWidth,height/node.offsetHeight)})`;
    };
    const align = () => {
      if (!seat.isConnected) return;
      fit(seat.querySelector('.campus-tag-line'),96,48);
      const slot = number.parentElement;
      fit(number,slot.clientWidth,slot.clientHeight);
    };
    requestAnimationFrame(align);
    if (document.fonts?.ready) document.fonts.ready.then(align);
    seat.querySelector('.lake-review-count').setAttribute('aria-label',`待回顾错题 ${count} 题`);
    seat.setAttribute('aria-label',`错题回顾，${count}题，1人`);
    seat.querySelectorAll('.campus-review-mark').forEach(el => {
      const file = count ? (el.classList.contains('idle') ? 'review-cross-idle' : 'review-cross') : 'review-check';
      el.replaceChildren();
      const img = document.createElement('img'); img.alt = ''; img.draggable = false;
      img.src = `./assets/ui/page-01/campus-stage/舞台/${file}.png`;
      el.append(img);
    });
    return true;
  }

  // 学科从真实题库传入，仅切换显示资源，不改变新增判定。
  const prototypeSubjects = {
    1:['chinese','extra','math','morals','science'], 2:['chinese','extra','math','morals','science'],
    3:['chinese','english','extra','math','morals','science'],
    4:['chinese','computer','english','extra','math','morals','science'],
    5:['chinese','computer','english','extra','math','morals','science'],
    6:['chinese','computer','english','extra','math','morals','science']
  };
  // 4～6 年级整图内嵌旧芯片；改为空白底板 + 独立图标，中心沿用 V1.9 原图实测坐标（211×422 面板）。
  const layeredOrder = ['chinese','english','math','extra','science','morals','computer'];
  // 此处是透明画布中心；独立图标透明边界不完全居中，已按原整图可见中心反补偏移。
  const layeredCenters = [[61,73],[155,74],[60,165],[155,166],[60,260],[155,261],[105,355]];
  // 画布按独立图标原尺寸摆放，可见图形才能与原整图一致；芯片按规格 57×59 可见尺寸反推画布。
  const layeredSize = {chinese:[90,78],english:[90,78],math:[90,80],extra:[90,80],science:[90,85],morals:[90,85],computer:[106,101]};
  function gradeCard(number, grade, meta) {
    const ids = meta.map(({id}) => id).sort();
    const matches = ids.join(',') === [...prototypeSubjects[grade]].sort().join(',');
    const layered = meta.some(({id}) => id === 'computer');
    const subjects = meta.map(({id,isNew}) => {
      const rank = layered ? layeredOrder.indexOf(id) : -1;
      const size = layered ? (layeredSize[id] || [90,78]) : null;
      const pos = rank >= 0 ? ` style="--sx:${layeredCenters[rank][0]}px;--sy:${layeredCenters[rank][1]}px;--iw:${size[0]}px;--ih:${size[1]}px"` : '';
      return `<span class="lake-subject" data-subject="${id}"${pos}><img class="lake-subject-icon" src="./assets/ui/page-03/subject-${id}.png" alt="" draggable="false">${isNew ? image('setup/subject-new','lake-new') : ''}</span>`;
    }).join('');
    const cardArt = `<span class="lake-grade-art" aria-hidden="true"><img class="lake-grade-idle" src="./assets/ui/page-03/grade-${grade}-idle.png" alt="" draggable="false"><img class="lake-grade-focus" src="./assets/ui/page-03/grade-${grade}-focus.png" alt="" draggable="false"></span>`;
    const blankPanel = `<span class="lake-subjects lake-subjects-dynamic${layered ? ' lake-subjects-layered' : ''}" aria-hidden="true"><img class="lake-panel-img" src="./assets/ui/page-03/subjects-blank.png" alt="" draggable="false">${subjects}</span>`;
    const panel = layered ? blankPanel : matches ? `<span class="lake-subjects lake-subjects-v19" aria-hidden="true"><img src="./assets/ui/page-03/subjects-${grade}.png" alt="" draggable="false"></span>` : blankPanel;
    return `<span class="lake-grade-face">${cardArt}</span>
      ${meta.length ? `${panel}<span hidden id="lake-subjects-${grade}">答题科目：${meta.map(({label,isNew}) => `${isNew ? '新增' : ''}${label}`).join('、')}</span>` : ''}`;
  }
  // 数字卡的左右端固定，仅中段横向伸缩。
  function numberCard() {
    return `<span class="lake-number-card" aria-hidden="true">${['idle','focus'].map(state => `<span class="lake-number-state lake-number-${state}">${['left','middle','right'].map(part => image(`setup/config-number-${state}-${part}`,`lake-number-piece lake-piece-${part}`)).join('')}</span>`).join('')}</span>`;
  }
  // 定版装配只负责画面，选项按钮继续使用原有流程与输入接口。
  function layeredSetup(phase,mode,options,gradeMeta) {
    const page = {rounds:'02',grade:'03',players:'04'}[phase];
    return `<div class="lake-stage lobby-v11" data-v11-page="${page}" data-mode-name="${mode}"><div class="v11-art" aria-hidden="true"></div><div class="v11-options" role="radiogroup" aria-label="${setupLabels[phase][0]}">${options.map(([value],i)=>{ const meta=phase==='grade' ? gradeMeta(value) : []; const desc=meta.length ? `，答题科目：${meta.map(({label,isNew})=>`${isNew?'新增':''}${label}`).join('、')}` : ''; return `<button type="button" role="radio" class="v11-option" aria-checked="false" tabindex="-1" data-action="option" data-index="${i}" data-value="${value}" aria-label="${value}${setupLabels[phase][1]}${desc}"></button>`; }).join('')}</div></div>`;
  }
  function layeredPaint(screen,next,voiceOn=false) {
    const stage=screen.querySelector('.lobby-v11'); if(!stage) return;
    const page=stage.dataset.v11Page, buttons=[...stage.querySelectorAll('.v11-option')], selected=buttons[next]; if(!selected) return;
    const value=selected.dataset.value, key=page==='03' ? value+(voiceOn?'开':'关') : value;
    // 题册按槽位复用原三号焦点布局，题量由实际选项提供。
    const layoutKey=page==='02' ? ['12','24','36'][next] : key;
    const base=LobbyAssemblyV11.layout[page][layoutKey], layer=stage.querySelector('.v11-art'); if(!base) return;
    // V2.0 对照只给出三个示例状态，其他状态暂保留原装配。
    const spec=JSON.parse(JSON.stringify(base));
    const teamCenters=[705,1215];
    const roundCenters=buttons.map((_,i)=>960+(i-(buttons.length-1)/2)*408);
    if(page==='02') {
      // 从原四档装配中只取可选题册，文字、装饰和热区共用新中心。
      const centers=[348,756,1164,1572];
      let card=0;
      spec.images=spec.images.filter(img=>{
        if(!['book0','book1'].includes(img[0]))return true;
        const i=card++;if(i>=buttons.length)return false;
        img[1]+=roundCenters[i]-centers[i];return true;
      });
      spec.text=spec.text.filter(t=>{
        const i=centers.indexOf(t.x);if(i<0)return true;
        if(i>=buttons.length)return false;
        if(/^\d+$/.test(t.v))t.v=buttons[i].dataset.value;
        t.x=roundCenters[i];if(value==='24')t.color=i===next?'#124FB0':'#152E4C';return true;
      });
    } else if(page==='04' && buttons.length===2) {
      // PAGE-04 组队对战选择 V1.0，图标已合成双方头像、阵营和闪电。
      spec.images=spec.images.filter(([key])=>key==='campus');
      spec.text=spec.text.filter(t=>t.left);
      const title=spec.text.find(t=>t.owner==='页标题');
      title.v='选择对战方式';
      stage.querySelector('.v11-options').setAttribute('aria-label',title.v);
      buttons.forEach((button,i)=>{
        const focus=i===next, per=Number(button.dataset.value)/2;
        const x=teamCenters[i]-(focus?214:176), y=771-(focus?446:366);
        const label=per+'对'+per;
        button.setAttribute('aria-label',label);
        spec.images.push([focus?'plate1':'plate0',x,y,false],
          ['team-'+per+'-'+(focus?'focus':'idle'),x,y+(focus?226:186),false]);
        const centers=focus?[115,214,313]:[95,176,257];
        centers.forEach((cx,j)=>{
          const size=j===1?(focus?64:53):(focus?148:122);
          spec.text.push({v:label[j],x:x+cx,y:y+(focus?144:118),w:size,h:size*1.3,size,
            color:focus?'#215db0':'#42678a',shadow:'none'});
        });
      });
    } else if(page==='04' && value==='2') {
      const shifts=[18,37,18]; for(const img of spec.images) if(img[0]!=='campus') {const i=img[1]<700?0:img[1]<1200?1:2;img[1]+=shifts[i];}
      for(const t of spec.text) if(t.owner!=='玩法' && t.owner!=='页标题'){const i=t.x<700?0:t.x<1200?1:2;t.x+=shifts[i];t.color=i===0?'#124FB0':'#152E4C';}
    } else if(page==='03') {
      // 常态图左侧透明 6px，可见宽 249；聚焦卡连侧页宽 527。沿用三年级的可见间隔。
      const row=gradeRows[next], focus=next-gradeStart(next);
      const idle=row.filter((_,i)=>i!==focus);
      const dx=row[focus]-spec.images.find(img=>img[0]==='arch')[1];
      const offsets=new Map();
      for(const img of spec.images){
        if(['campus','left','right'].includes(img[0]))continue;
        if(img[0]==='idle'){
          const x=idle[offsets.size];
          offsets.set(img[1]+131,x-img[1]);
          img[1]=x;
        }
        else img[1]+=dx;
      }
      for(const t of spec.text){
        if(t.owner==='玩法'||t.owner==='页标题')continue;
        const regular=t.owner.includes('常态');
        t.x+=regular?offsets.get(t.x):dx;
        if(value==='3'){
          if(regular)t.color='#152E4C';
          else if(t.owner.includes('拱窗'))t.color='#124FB0';
          else if(t.v==='语音辅读')t.color='#123458';
        }
      }
    }
    // 人数牌使用独立双态头像：同一状态下跨人数保持统一画布和原始角度。
    if(page==='04' && buttons.length!==2) {
      const images=[]; let cardIndex=0;
      for(const img of spec.images) {
        if(/^face[234]_[01]_[1-4]$/.test(img[0])) continue;
        images.push(img);
        if(img[0]==='plate0'||img[0]==='plate1') {
          const count=Number(buttons[cardIndex++].dataset.value); const focus=img[0]==='plate1', size=focus?90:72;
          const width=focus?428:352, start=(width-count*size)/2;
          for(let i=0;i<count;i++) images.push([`player-${focus?'focus':'idle'}-${i+1}`,img[1]+start+i*size,img[2]+(focus?261:216),false]);
        }
      }
      spec.images=images;
    }
    layer.replaceChildren();
    for(const [name,x,y,flip] of spec.images){ const el=document.createElement('img'); el.src=`./assets/ui/lobby-v11/${name}.png?v=1.153`; el.alt=''; el.draggable=false; el.style.cssText=`position:absolute;left:${x}px;top:${y}px;${page==='03'&&value==='3'&&name==='arch'?'filter:drop-shadow(0 10px 9px #29588352);':page==='03'&&value==='3'&&name==='side3'?'filter:drop-shadow(0 6px 6px #29588330);':''}${flip?'transform:scaleX(-1);':''}`; layer.append(el); }
    for(const t of spec.text){ const el=document.createElement('span'); el.className='v11-text'; el.textContent=t.v==='{mode.name}' ? stage.dataset.modeName : t.v; el.style.cssText=`left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;font-size:${t.size}px;color:${t.color};text-shadow:${t.shadow};transform:translate(${t.left?'0':'-50%'},-50%);`; layer.append(el); }
    if(page==='02') { roundCenters.forEach((cx,i)=>{const focus=i===next,w=focus?376:304,y=focus?637.63:659.592; for(const sign of [-1,1]) {const dash=document.createElement('i'); dash.style.cssText=`position:absolute;left:${cx+sign*w*.193-w*.064}px;top:${y-1.5}px;width:${w*.128}px;height:3px;border-radius:3px;background:${focus?'#DDA543':'#94BADA'}`; layer.append(dash);}}); }
    const xs=page==='02'?roundCenters:page==='04'?(buttons.length===2?teamCenters:[454,960,1466]):null;
    const start=gradeStart(next);

    buttons.forEach((b,i)=>{b.hidden=page==='03'&&(i<start||i>=start+4); if(b.hidden)return; const idle=page==='03'&&i!==next; const x=page==='03'?gradeRows[next][i-start]:(xs[i]-200); b.style.cssText=`left:${x}px;top:${page==='03'?(idle?414:230):290}px;width:${page==='03'?(idle?260:334):400}px;height:${page==='03'?(idle?362:536):550}px`;});
  }
  function setup(phase, mode, options, gradeMeta) {
    if (['rounds','grade','players'].includes(phase)) return layeredSetup(phase,mode,options,gradeMeta);
    // PAGE-04 玩家人数：A 案湖蓝圆角牌整屏图 + 透明热区（仅知识抢答 2/3/4 人三态；焦点切换整屏换图，交互键位不变）。V1.4 主角特征小鸟版卡图。
    if (phase === 'players' && options.length === 3 && options[0][0] === 2) {
      const rects = [[200, 285, 508, 526], [706, 285, 508, 526], [1212, 285, 508, 526]];
      return `<div class="lake-stage lake-page04" data-kind="players">${[2, 3, 4].map((n, i) =>
        `<img class="lake-page04-bg" data-count="${n}" src="./assets/ui/page-04/players-${n}-focus.webp" alt="" draggable="false"${i === 0 ? '' : ' hidden'}>`).join('')}<div class="lake-options" role="radiogroup" aria-label="选择玩家人数">${options.map(([value], i) => {
        const [x, y, w, h] = rects[i];
        return `<button class="lake-option lake-page04-hotspot" type="button" role="radio" aria-checked="false" tabindex="-1" aria-label="${value}人" data-action="option" data-index="${i}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></button>`;
      }).join('')}</div></div>`;
    }
    // PAGE-02 翻页题册：V1.2 整屏图 + 透明热区（12/24/36/60 四态；焦点切换整屏换图）。
    if (phase === 'rounds' && options.length === 4 && options[0][0] === 12) {
      const rects = [[160, 338, 376, 415], [568, 338, 376, 415], [976, 338, 376, 415], [1384, 338, 376, 415]];
      return `<div class="lake-stage lake-page04" data-kind="rounds">${[12, 24, 36, 60].map((n, i) =>
        `<img class="lake-page04-bg" data-count="${n}" src="./assets/ui/page-02/rounds-${n}-focus.webp" alt="" draggable="false"${i === 0 ? '' : ' hidden'}>`).join('')}<div class="lake-options" role="radiogroup" aria-label="选择题目数量">${options.map(([value], i) => {
        const [x, y, w, h] = rects[i];
        return `<button class="lake-option lake-page04-hotspot" type="button" role="radio" aria-checked="false" tabindex="-1" aria-label="${value}题" data-action="option" data-index="${i}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></button>`;
      }).join('')}</div></div>`;
    }
    const [title,unit] = setupLabels[phase];
    const count = phase === 'rounds' || phase === 'players';
    // 年级页附加翻页箭头与语音辅读开关；位置和显隐由 gradeChrome 按焦点窗口同步。
    const gradeExtras = phase === 'grade' ? `<img class="lake-page-arrow lake-arrow-left" src="./assets/ui/page-03/arrow-left.png" alt="" draggable="false" hidden><img class="lake-page-arrow lake-arrow-right" src="./assets/ui/page-03/arrow-right.png" alt="" draggable="false" hidden><img class="lake-voice" src="./assets/ui/page-03/voice-off.png" alt="" aria-hidden="true" draggable="false" hidden>` : '';
    return `<div class="lake-stage lake-setup${count ? ' lake-count' : ''}" data-kind="${phase}"><header class="lake-head"><p class="lake-mode">${mode}</p><h1 id="lobbyTitle">${title}</h1></header>
      <div class="lake-options" role="radiogroup" aria-labelledby="lobbyTitle">${options.map(([value,label],i) => {
        const number = `<span class="lake-number">${value}<small>${unit}</small></span>`;
        const detail = phase === 'target' ? `<span class="lake-sub">${label}</span>` : '';
        const meta = phase === 'grade' ? gradeMeta(value) : [];
        const description = meta.length ? ` aria-describedby="lake-subjects-${value}"` : '';
        return `<button class="lake-option" type="button" role="radio" aria-checked="false" tabindex="-1" aria-label="${value}${unit}${phase === 'target' ? ` · ${label}` : ''}"${description} data-action="option" data-index="${i}">${phase === 'grade' ? gradeCard(number,value,meta) : (count ? pair('setup/count-card','lake-count-card') : numberCard())+number+detail}</button>`;
      }).join('')}</div>${gradeExtras}</div>`;
  }


  // 准备页按原型组装；识别状态由游戏流程更新。
  function ready(teams, count) {
    if (teams) {
      const root='./assets/ui/lobby-v11/';
      const picture=(key,x,y,cls='')=>`<img class="${cls}" alt="" src="${root}${key}.png?v=1.153" style="position:absolute;left:${x}px;top:${y}px">`;
      const txt=(v,x,y,w,h,size,color,shadow='none',left=false)=>`<span class="v11-text" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${size}px;color:${color};text-shadow:${shadow};transform:translate(${left?'0':'-50%'},-50%)">${v}</span>`;
      const slots=[322,668,1252,1598].map((x,i)=>`<button type="button" class="v11-team-slot" style="left:${x-144}px" data-action="ready" data-index="${i}" data-state="waiting" aria-label="${i+1}P 请入场">${picture('av'+i,86,0)}${picture('empty',0,128,'v11-team-feed')}${picture('blue',51.5,441,'v11-team-blue')}${picture('green',51.5,441,'v11-team-green')}${picture('ready'+i,[92,90,90,79][i],[413,417,420,443][i],'v11-team-actor')}${picture('check',0,646,'v11-team-check')}<span class="v11-team-status" data-ready-state>请入场</span></button>`).join('');
      return `<div class="lake-stage lobby-v11 v11-team">${picture('campus',0,0)}${picture('team-red',117,172)}${picture('team-blue',1047,172)}${txt('组队竞答',101,102,245,58,48,'#122670','none',true)}${txt('体感准备',101,176,500,90,72,'#102959','none',true)}${txt('红队',495,264,180,60,48,'#8b3340')}${txt('蓝队',1425,264,180,60,48,'#24518a')}${slots}${picture('guide-remote-up',117,995,'v11-guide')}${picture('guide-reject',1559,995,'v11-guide')}${txt('按上键可更换角色',289,1018,244,52,30,'#fff','0 2px 5px #12374af2,0 0 4px #12374af2')}${txt('抱臂取消准备',1695,1018,184,52,30,'#fff','0 2px 5px #12374af2,0 0 4px #12374af2')}</div>`;
    }
    const slots = indexes => `<div class="lake-ready-slots">${indexes.map(i => `<button type="button" class="lake-ready-player" data-action="ready" data-index="${i}" data-state="waiting" aria-label="${i+1}P 等待入场">${image('ready/ready-panel','lake-ready-player-skin')}<span class="lake-ready-view">${image('ready/ready-window-waiting','lake-ready-base')}<span class="lake-ready-simulated">${characterImage(i+1,'lake-ready-simulated-person')}</span><span class="lake-ready-meter" style="--pose-image:url('${new URL(GameAssets.lobby('ready/ready-gesture-bird-'+(i+1)),document.baseURI).href}')"></span>${characterImage(i+1,'lake-ready-character')}<span class="lake-ready-hint">请站在画面中</span></span>${image('ready/ready-avatar-'+(i+1),'lake-ready-avatar')}<span class="lake-ready-footer" data-ready-state></span></button>`).join('')}</div>`;
    const team = (id, label, indexes) => `<section class="lake-ready-team" data-team="${id}" aria-label="${label}">${image('ready/ready-team-'+id,'lake-ready-team-skin')}<h2 class="lake-ready-team-heading">${label}</h2>${slots(indexes)}</section>`;
    return `<div class="lake-stage lake-ready" data-layout="${teams ? 'teams' : 'normal'}"><h1 id="lobbyTitle" class="lake-ready-title">${teams ? '组队竞答<span class="lake-ready-title-subtitle">体感准备</span>' : '体感准备'}</h1>${teams ? team('red','红队',[0,1])+team('blue','蓝队',[2,3])+image('ready/ready-versus','lake-ready-vs')+'<span class="lake-ready-vs-text">VS</span>' : slots(Array.from({length:count},(_,i)=>i))}</div>`;
  }

  // 四张卡的可见总宽 1526，在 1920 画布居中，图片和热区共用坐标。
  const gradeStart=next=>Math.max(0,Math.min(next-1,2));
  const gradeRows=Array.from({length:6},(_,next)=>{
    const focus=next-gradeStart(next);
    let left=197;
    return Array.from({length:4},(_,i)=>{
      const x=left-(i===focus?0:6);
      left+=(i===focus?527:249)+84;
      return x;
    });
  });
  function placeGrades(nodes,next) {
    const start = Math.max(0,Math.min(next-1,nodes.length-4));
    const row = gradeRows[next];
    nodes.forEach((node,i) => {
      node.hidden = i < start || i >= start+4;
      if (!node.hidden) node.style.setProperty('--grade-x',`${row[i-start]}px`);
    });
    return start;
  }

  // 年级页附加层：翻页箭头按窗口显隐，语音辅读开关跟随焦点卡中心（1920 坐标）。
  function gradeChrome(screen,next,voiceOn) {
    if(screen.querySelector('.lobby-v11')) { layeredPaint(screen,next,voiceOn); return; }
    const nodes = [...screen.querySelectorAll('button[role="radio"]')];
    if (!nodes[next]) return;
    const start = Math.max(0,Math.min(next-1,nodes.length-4));
    const left = screen.querySelector('.lake-arrow-left');
    const right = screen.querySelector('.lake-arrow-right');
    if (left) left.hidden = start === 0;
    if (right) right.hidden = start+4 >= nodes.length;
    const voice = screen.querySelector('.lake-voice');
    if (voice) {
      voice.hidden = false;
      // 开关跟随焦点卡中心：焦点卡 x 为 row[next-start]，卡宽 334，开关 272 宽居中其下。
      const focusX = gradeRows[next][next-start];
      voice.style.setProperty('--voice-x',`${focusX+31}px`);
      voice.src = `./assets/ui/page-03/voice-${voiceOn ? 'on' : 'off'}.png`;
    }
  }

  // 交接焦点时从当前帧接续回弹，连按不会排队。
  function bounce(card, from, entering) {
    for (const motion of card.getAnimations()) motion.cancel();
    // 数字配置页焦点回弹结束后统一回到原位。
    const count = card.closest('.lake-count, .lake-setup[data-kind="target"]');
    const to = entering && !count ? 'translateY(-11px) scale(1.018)' : 'translateY(0) scale(1)';
    card.animate(entering ? [
      {transform:from,offset:0}, {transform:'translateY(3px) scale(1.022,.93)',offset:.16},
      {transform:'translateY(-18px) scale(.99,1.045)',offset:.4}, {transform:'translateY(-8px) scale(1.02,.98)',offset:.64},
      {transform:count ? 'translateY(2px) scale(1.014,.99)' : 'translateY(-13px) scale(1.014,1.023)',offset:.82}, {transform:to,offset:1}
    ] : [{transform:from},{transform:'translateY(1px) scale(1.01,.983)',offset:.62},{transform:to}],
    {duration:entering ? 350 : 195,easing:'ease-out'});
  }

  // 通过实际按钮承接焦点；隐藏的年级卡和学科图标不进入 Tab 顺序。
  function focus(screen, phase, next, moveFocus = true) {
    const nodes = [...screen.querySelectorAll('button[role="radio"]')];
    if (!nodes[next]) return;
    if(screen.querySelector?.('.lobby-v11')) { nodes.forEach((node,i)=>{node.setAttribute('aria-checked',String(i===next));node.tabIndex=i===next?0:-1;}); layeredPaint(screen,next); if(moveFocus) nodes[next].focus({preventScroll:true}); return; }
    const previous = nodes.findIndex(node => node.getAttribute('aria-checked') === 'true');
    const grade = phase === 'grade';
    if (grade) placeGrades(nodes,next);
    // PAGE-04/PAGE-02 人数与题数页：焦点切换整屏换图，不做卡位弹跳动画。
    if (phase === 'players' || phase === 'rounds') screen.querySelectorAll('.lake-page04-bg').forEach((img,i) => img.toggleAttribute('hidden', i !== next));
    const animate = !grade && phase !== 'home' && phase !== 'players' && phase !== 'rounds' && next !== previous && previous >= 0 && !reduced.matches && typeof nodes[next].animate === 'function';
    const poses = animate ? [nodes[previous],nodes[next]].map(node => getComputedStyle(node).transform) : [];
    nodes.forEach((node,i) => {
      node.setAttribute('aria-checked',String(i === next));
      node.tabIndex = Number(i === next) - 1;
    });
    if (animate) {
      bounce(nodes[previous],poses[0],false);
      bounce(nodes[next],poses[1],true);
    }
    if (moveFocus) nodes[next].focus({preventScroll:true});
  }

  // 新页面的遥控器映射不改变原人数、准备、跳跃选科的键位。
  function action(event) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return null;
    switch (event.key) {
      case 'ArrowLeft': return 'left';
      case 'ArrowRight': return 'right';
      case 'ArrowUp': return 'up';
      case 'ArrowDown': return 'down';
      case 'Enter': case 'OK': case 'Accept': case 'Select': case ' ': case 'Space': case 'Spacebar': return 'confirm';
      case 'Escape': case 'Backspace': case 'BrowserBack': case 'GoBack': case 'Back': case 'Return': return 'back';
      default: return ({37:'left',39:'right',13:'confirm',32:'confirm',8:'back',27:'back',461:'back',10009:'back'})[event.keyCode] || null;
    }
  }

  // 封面独占输入；持续按住用于开场的键，不会在主界面再次生效。
  function cover(screen, coverNode, button, onFinish, onStart, onCover = () => {}) {
    const held = new Set();
    const video = document.getElementById('startupVideo');
    let phase = video ? 'video' : 'cover';
    let leaveTimer = null;
    if (video) {
      button.inert = true;
      let startupTimer = window.setTimeout(endVideo, 12000);
      function endVideo() {
        if (phase !== 'video') return;
        window.clearTimeout(startupTimer);
        video.pause();
        video.hidden = true;
        button.inert = false;
        phase = 'cover';
        button.focus({preventScroll:true});
        onCover();
      }
      function blocked(error) {
        if (phase !== 'video') return;
        if (error?.name !== 'NotAllowedError') { endVideo(); return; }
        window.clearTimeout(startupTimer);
        phase = 'await-video';
        video.hidden = true;
        button.inert = false;
        button.focus({preventScroll:true});
      }
      function startVideo() {
        if (phase !== 'await-video') return;
        phase = 'video'; video.hidden = false; button.inert = true;
        startupTimer = window.setTimeout(endVideo, 12000);
        try { const playing = video.play(); if (playing?.catch) playing.catch(blocked); }
        catch (error) { blocked(error); }
      }
      button.addEventListener('click', startVideo);
      window.addEventListener('keydown', event => {
        if (phase !== 'await-video' || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
        event.preventDefault(); event.stopImmediatePropagation(); startVideo();
      }, true);
      video.addEventListener('stalled', () => { if (phase === 'video') { window.clearTimeout(startupTimer); startupTimer = window.setTimeout(endVideo, 12000); } });
      video.addEventListener('playing', () => window.clearTimeout(startupTimer));
      video.addEventListener('ended', endVideo, {once:true});
      video.addEventListener('error', endVideo, {once:true});
      try { const playing = video.play(); if (playing?.catch) playing.catch(blocked); }
      catch (error) { blocked(error); }
    } else onCover();
    let generation = 0;
    const keyId = event => event.code && event.code !== 'Unidentified' ? event.code : (event.keyCode || event.key);
    const finish = () => {
      leaveTimer = null;
      phase = 'done';
      coverNode.hidden = true;
      screen.inert = false;
      onFinish();
    };
    const dismiss = async () => {
      if (phase !== 'cover') return;
      phase = 'preparing';
      const request = ++generation;
      // 等主界面图片就绪后再离开封面，避免弱网切页出现空白。
      await onStart();
      if (request !== generation || phase !== 'preparing') return;
      phase = 'leaving';
      coverNode.dataset.leaving = '';
      if (reduced.matches) finish();
      else leaveTimer = window.setTimeout(finish,250);
    };
    // 仅恢复封面，不重建局前状态或清除已确认配置。
    const show = () => {
      generation++;
      if (leaveTimer !== null) window.clearTimeout(leaveTimer);
      leaveTimer = null;
      phase = 'cover';
      delete coverNode.dataset.leaving;
      coverNode.hidden = false;
      screen.inert = true;
      button.focus({preventScroll:true});
    };
    button.addEventListener('click',dismiss);
    window.addEventListener('keyup',event => held.delete(keyId(event)));
    window.addEventListener('blur',() => held.clear());
    button.focus({preventScroll:true});
    return {
      show,
      active: () => phase !== 'done',
      handle(event) {
        const id = keyId(event);
        if (held.has(id)) { event.preventDefault(); return true; }
        if (phase === 'done') return false;
        if (phase === 'video') { event.preventDefault(); return true; }
        if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return true;
        event.preventDefault();
        const remote = action(event);
        if (event.shiftKey || remote === 'back') return true;
        const wake = remote || ['ArrowUp','ArrowDown'].includes(event.key) || [38,40].includes(event.keyCode) || Array.from(event.key || '').length === 1;
        if (wake && id != null) held.add(id);
        if (wake && !event.repeat) dismiss();
        return true;
      }
    };
  }

  // 新增从题库首个包含该科目的年级推出，不依赖原型的固定门槛。
  function firstCoveredGrade(subject,grades,available) {
    for (const grade of grades) if (available(grade).includes(subject)) return grade;
    return null;
  }
  return {home,setReviewCount,setup,ready,focus,gradeChrome,cover,action,firstCoveredGrade};
})();
