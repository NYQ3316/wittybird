/* 湖畔局前绘制层：流程、配置和题库继续由游戏入口管理。 */
const LakeLobby = (() => {
  'use strict';
  const birds = './assets/characters/official-turnarounds/';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const seatArt = [
    ['summit','step','0.5 -0.5 64 64',322.5,41.6,[[1,273.92,399.872,-103.79,4.438,0,0]]],
    ['quiz','bolt','0 -0.5 64 64',748.5,39.04,[[3,273.92,399.872,-103.255,5.219,.535,.781]]],
    ['school','cap','0 0 64 64',1174.5,37.44,[[2,267.776,399.872,-97.801,5.219,.2615,.3905]]],
    ['teams','team','0 3 64 64',1596.5,35.52,[[4,249.856,312.32,-93.208,5.39,-70.756,-88.695],[2,222.208,312.32,-81.158,5.39,71.717,89.305]]]
  ];
  const arcColors = {
    summit:['#fffae6','#f6e3a3','#dfcaa1'], quiz:['#f4fcfd','#c5e4f6','#92bbdb'],
    school:['#f1f8e6','#d5e8cc','#afcfb9'], teams:['#f7eff7','#e6d9ee','#cbbad6'],
    cream:['#fffeed','#f9f1dc','#f9f0d7','#ead7ad'], desk:['#fffceb','#fcf5e0','#f9f1dc','#e9d8b3'],
    deck:['#486c92','#2a527c','#193a6d'], foot:['#254b77','#173456'], top:['#ffffeb','#f9f1dc','#f5e8c7','#d9c397']
  };
  const modeIcons = {
    step:'<path fill="currentColor" d="M7 45h13V34h13V23h13V12h12v42H7z"/><path d="M12 31 34 9M23 9h11v11" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    bolt:'<path fill="currentColor" d="M34 4 13 34q-2 3 2 3h14l-4 20q-.5 4 3 1l26-31q2-3-2-3H38l4-17q1-5-8-3Z"/><path d="M11 13h8M15 9v8m35 28h10m-5-5v10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    cap:'<path fill="currentColor" d="m2 24 30-15 30 15-30 15Zm12 13 18 9 18-9v11q-18 12-36 0z"/><path d="M58 28v17m0-1-3 7h6z" stroke="currentColor" stroke-width="3" fill="currentColor" stroke-linecap="round"/>',
    team:'<path fill="currentColor" d="M4 17h20q4 0 4 4v13q0 4-4 4H13l-7 5v-5H4q-4 0-4-4V21q0-4 4-4Zm36 0h20q4 0 4 4v13q0 4-4 4h-2v5l-7-5H40q-4 0-4-4V21q0-4 4-4Z"/><path d="M26 50h12m-12 0 4-4m8 4-4 4" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>'
  };
  const subjectIcons = {
    chinese:'<path d="M16 8c-3-3-8-4-13-3v20c5-1 10 0 13 3 3-3 8-4 13-3V5c-5-1-10 0-13 3v20M7 11c2 0 4 .5 5.5 1.5M7 16c2 0 4 .5 5.5 1.5M19.5 12.5C21 11.5 23 11 25 11M19.5 17.5C21 16.5 23 16 25 16"/>',
    math:'<rect x="3" y="3" width="26" height="26" rx="5"/><path d="M7 10h7m-3.5-3.5v7m8-3.5h7M8 19l5 5m0-5-5 5m11-4h6m-6 4h6"/>',
    science:'<path d="M11 4h10m-8 0v8L5 25a2 2 0 0 0 2 3h18a2 2 0 0 0 2-3l-8-13V4M9 19c3 1.3 5.5 1.3 8 0s4.5-1.3 6 0m-11 5h.1m7-.5h.1"/>',
    morals:'<path d="M16 27S4 20.2 4 12a6.4 6.4 0 0 1 12-3 6.4 6.4 0 0 1 12 3c0 8.2-12 15-12 15Z"/>',
    english:'<path d="M9 4h14a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H12l-6 4v-5a5.5 5.5 0 0 1-3-5v-9a6 6 0 0 1 6-6Z"/><path d="m11 19 5-11 5 11m-8.5-3.5h7"/>',
    computer:'<rect x="3" y="4" width="26" height="19" rx="4"/><path d="M3 19h26m-13 4v5m-6 0h12"/>',
    extra:'<circle cx="16" cy="16" r="12"/><path d="m21.5 10.5-3 8-8 3 3-8 8-3Z"/>'
  };
  const setupLabels = {target:['选择目标台阶数','级'], rounds:['选择题目数量','题'], grade:['选择起始年级','年级']};

  // 从静态 SVG 定义生成共用的席位材质，避免在四个按钮中重复数据。
  function defs() {
    const stops = {cream:[0,.42,.78,1], desk:[0,.19,.7,1], deck:[0,.32,1], top:[0,.68,.81,1]};
    return `<svg class="lake-defs" aria-hidden="true"><defs>${Object.entries(arcColors).map(([id,colors]) =>
      `<linearGradient id="lake-${id}" x2="0" y2="1">${colors.map((color,i) => `<stop offset="${(stops[id] || (colors.length === 2 ? [0,1] : [0,.59,.87]))[i]}" stop-color="${color}"/>`).join('')}</linearGradient>`).join('')}
      <radialGradient id="lake-glow" cx=".46" cy=".43" r=".48"><stop stop-color="#fffff9" stop-opacity=".94"/><stop offset=".62" stop-color="#fffff9" stop-opacity=".38"/><stop offset="1" stop-color="#fffff9" stop-opacity="0"/></radialGradient>
      <filter id="lake-ground" x="-.1" y="-1" width="1.2" height="3"><feGaussianBlur stdDeviation="23"/></filter></defs></svg>`;
  }

  // 使用仓库现有的正式角色正面图；不同席位只调整构图，不修改图片。
  function birdImage([id,size,full,crop,feet,dx,fx]) {
    return `<img class="lake-bird" src="${birds}角色${id}_正面.png" alt="" draggable="false" style="--size:${size}px;--full:${full}px;--crop:${crop}px;--feet:${feet}px;--dx:${dx}px;--fx:${fx}px">`;
  }

  // 四席沿用原型的轮廓和图标，按钮动作交回 Lobby。
  function home(modes) {
    return `<div class="lake-stage">${defs()}
      <svg class="lake-deck" viewBox="0 0 1920 1080" aria-hidden="true">
        <ellipse cx="960" cy="952" rx="865" ry="40" fill="#26421e" opacity=".32" filter="url(#lake-ground)"/>
        <path d="M117 867H1803Q1816 875 1816 890L1808 929Q1804 951 1776 951H144Q116 951 112 929L104 890Q103 875 117 867Z" fill="url(#lake-deck)"/><path d="M109 910Q117 935 146 935H1774Q1803 935 1811 910L1808 929Q1804 951 1776 951H144Q116 951 112 929Z" fill="url(#lake-foot)"/>
        <path d="M105 883Q105 870 120 858L141 844Q151 839 169 839H1751Q1769 839 1779 844L1800 858Q1815 870 1815 883Q1815 904 1793 913L1781 916H139L127 913Q105 904 105 883Z" fill="url(#lake-top)"/><path d="M124 882Q116 895 143 903H1777Q1801 901 1798 884" fill="none" stroke="#fffdebbf" stroke-width="2.5"/><path d="M142 925H1778" stroke="#85aed485" stroke-width="2"/>
      </svg>
      <div class="lake-seats" role="radiogroup" aria-label="玩法">${seatArt.map(([id,icon,view,x,iconSize,characters],i) => `
        <button type="button" class="lake-seat" role="radio" aria-checked="false" tabindex="-1" data-action="mode" data-index="${i}" style="--x:${x}px;--icon:${iconSize}px">
          <svg class="lake-arc" viewBox="0 0 415 583" aria-hidden="true"><path class="p-shell lake-shadow"/><path class="p-shell lake-thick"/><path class="p-shell lake-hit" fill="url(#lake-cream)"/><path class="p-window" fill="url(#lake-${id})" stroke="#7468482b" stroke-width="2"/><path class="p-window" fill="url(#lake-glow)"/><path class="p-hill" fill="#fafefb38"/><path class="p-horizon" fill="none" stroke="#ffffff52" stroke-width="2"/></svg>
          <span class="lake-scene" aria-hidden="true">${characters.map(birdImage).join('')}</span>
          <svg class="lake-arc" viewBox="0 0 415 583" aria-hidden="true"><path class="p-board" fill="url(#lake-desk)"/><path class="p-lip" fill="none" stroke="#fffffbeb" stroke-width="3" stroke-linecap="round"/><path class="p-line" fill="none" stroke="#9b7d412e" stroke-width="2"/><path class="p-shell lake-outline"/><path class="p-rim"/></svg>
          <span class="lake-sign"><span class="lake-emblem" aria-hidden="true"><svg viewBox="${view}">${modeIcons[icon]}</svg></span>${modes[i].name}</span>
        </button>`).join('')}</div>
      <svg class="lake-deck lake-deck-cap" viewBox="0 0 1920 1080" aria-hidden="true"><path d="M155 907H1765" stroke="#fffde892" stroke-width="2"/></svg>
    </div>`;
  }

  // 从实际题库覆盖生成图标与无障碍描述；基础年级不标新增。
  function gradeCard(number, grade, meta) {
    const subjects = meta.map(({id,label,isNew}) => `<span class="lake-subject${isNew ? ' is-new' : ''}" data-subject="${id}"><svg viewBox="0 0 32 32">${subjectIcons[id]}</svg></span>`).join('');
    return `<span class="lake-grade-face"><svg class="lake-land" viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52Q150-22 300 52V300H0Z"/><path d="M0 246Q135 183 300 230V300H0Z"/><path d="M0 275Q153 208 300 264"/></svg><span class="lake-grade-foot" aria-hidden="true"></span>${number}<img class="lake-mascot" src="${birds}角色3_正面.png" alt="" draggable="false"></span>
      <span class="lake-ok" aria-hidden="true">OK</span>${subjects ? `<span class="lake-subjects" aria-hidden="true">${subjects}</span><span hidden id="lake-subjects-${grade}">答题科目：${meta.map(({label,isNew}) => `${isNew ? '新增' : ''}${label}`).join('、')}</span>` : ''}`;
  }

  // 同一套大卡接收既有档位，这里不保存配置或决定下一页。
  function setup(phase, mode, options, gradeMeta) {
    const [title,unit] = setupLabels[phase];
    return `<div class="lake-stage lake-setup" data-kind="${phase}"><header class="lake-head"><p class="lake-mode">${mode}</p><h1 id="lobbyTitle">${title}</h1></header>
      <div class="lake-options" role="radiogroup" aria-labelledby="lobbyTitle">${options.map(([value,label],i) => {
        const number = `<span class="lake-number">${value}<small>${unit}</small></span>`;
        const detail = phase === 'target' ? `<span class="lake-sub">${label}</span>` : '';
        const meta = phase === 'grade' ? gradeMeta(value) : [];
        const description = meta.length ? ` aria-describedby="lake-subjects-${value}"` : '';
        return `<button class="lake-option" type="button" role="radio" aria-checked="false" tabindex="-1" aria-label="${value}${unit}${phase === 'target' ? ` · ${label}` : ''}"${description} data-action="option" data-index="${i}">${phase === 'grade' ? gradeCard(number,value,meta) : number + detail}</button>`;
      }).join('')}</div></div>`;
  }

  // 四张完整年级卡共用底沿；只为当前焦点预留挂件宽度。
  function placeGrades(group, nodes, next, previous) {
    const count = Math.min(4,nodes.length), side = 244, main = 314, panel = 245, join = 31, gap = 72;
    const startFor = i => Math.max(0,Math.min(i-1,nodes.length-count));
    const start = startFor(next), changed = previous < 0 || start !== startFor(previous);
    if (changed) group.classList.add('lake-page-swap');
    let x = (1920 - main - side*(count-1) - join - panel - gap*(count-1))/2;
    nodes.forEach((node,i) => {
      node.hidden = i < start || i >= start + count;
      node.classList.toggle('lake-panel-swap', !changed && i === next);
      if (node.hidden) return;
      node.style.setProperty('--grade-x', `${x}px`);
      x += (i === next ? main+join+panel : side) + gap;
    });
    return changed ? (previous < 0 ? 0 : Math.sign(start-startFor(previous))) : 0;
  }

  // 交接焦点时从当前帧接续回弹，连按不会排队。
  function bounce(card, from, entering) {
    for (const motion of card.getAnimations()) motion.cancel();
    const to = entering ? 'translateY(-11px) scale(1.018)' : 'translateY(0) scale(1)';
    card.animate(entering ? [
      {transform:from,offset:0}, {transform:'translateY(3px) scale(1.022,.93)',offset:.16},
      {transform:'translateY(-18px) scale(.99,1.045)',offset:.4}, {transform:'translateY(-8px) scale(1.02,.98)',offset:.64},
      {transform:'translateY(-13px) scale(1.014,1.023)',offset:.82}, {transform:to,offset:1}
    ] : [{transform:from},{transform:'translateY(1px) scale(1.01,.983)',offset:.62},{transform:to}],
    {duration:entering ? 350 : 195,easing:'ease-out'});
  }

  // 通过实际按钮承接焦点；隐藏的年级卡和学科图标不进入 Tab 顺序。
  function focus(screen, phase, next, moveFocus = true) {
    const nodes = [...screen.querySelectorAll('button[role="radio"]')];
    if (!nodes[next]) return;
    const previous = nodes.findIndex(node => node.getAttribute('aria-checked') === 'true');
    const group = nodes[next].parentElement;
    const grade = phase === 'grade';
    const direction = grade && next !== previous ? placeGrades(group,nodes,next,previous) : 0;
    const animate = !grade && phase !== 'home' && next !== previous && previous >= 0 && !reduced.matches && typeof nodes[next].animate === 'function';
    const poses = animate ? [nodes[previous],nodes[next]].map(node => getComputedStyle(node).transform) : [];
    nodes.forEach((node,i) => {
      node.setAttribute('aria-checked',String(i === next));
      node.tabIndex = Number(i === next) - 1;
    });
    if (group.classList.contains('lake-page-swap')) {
      void group.offsetWidth;
      group.classList.remove('lake-page-swap');
      if (direction && !reduced.matches && typeof group.animate === 'function') {
        for (const motion of group.getAnimations()) motion.cancel();
        group.animate([{transform:`translateX(${direction*46}px)`},{transform:'translateX(0)'}],{duration:230,easing:'cubic-bezier(.2,.72,.26,1)'});
      }
    }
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
      case 'Enter': case 'OK': case 'Accept': case 'Select': case ' ': case 'Space': case 'Spacebar': return 'confirm';
      case 'Escape': case 'Backspace': case 'BrowserBack': case 'GoBack': case 'Back': case 'Return': return 'back';
      default: return ({37:'left',39:'right',13:'confirm',32:'confirm',8:'back',27:'back',461:'back',10009:'back'})[event.keyCode] || null;
    }
  }

  // 封面独占输入；持续按住用于开场的键，不会在主界面再次生效。
  function cover(screen, coverNode, button, onFinish) {
    const held = new Set();
    let phase = 'cover';
    const keyId = event => event.code && event.code !== 'Unidentified' ? event.code : (event.keyCode || event.key);
    const finish = () => {
      phase = 'done';
      coverNode.hidden = true;
      screen.inert = false;
      onFinish();
    };
    const dismiss = () => {
      if (phase !== 'cover') return;
      phase = 'leaving';
      coverNode.dataset.leaving = '';
      if (reduced.matches) finish();
      else window.setTimeout(finish,250);
    };
    button.addEventListener('click',dismiss);
    window.addEventListener('keyup',event => held.delete(keyId(event)));
    window.addEventListener('blur',() => held.clear());
    button.focus({preventScroll:true});
    return {
      active: () => phase !== 'done',
      handle(event) {
        const id = keyId(event);
        if (held.has(id)) { event.preventDefault(); return true; }
        if (phase === 'done') return false;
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
  return {home,setup,focus,cover,action,firstCoveredGrade};
})();
