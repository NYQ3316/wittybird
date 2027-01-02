// 正式角色序列按角色和动作加载，缓存可供对应席位复用。
// 24fps 资源库：四色目录命名统一（entrance/idle/sad-idle/success-up/fail-up/…-v187），仅帧数不同。
const BirdSequences = (() => {
  // 每秒帧数：由 12fps 切换为 24fps，动作时长（秒）保持不变。
  const FPS = 24;
  const definitions = {
    idle: [26, 0, 4], 'sad-idle': [26, 0, 4], entrance: [72, 0, 4],
    'success-up': [12, 0, 4], 'fail-up': [12, 0, 4],
    'success-down': [24, 0, 4], 'fail-down': [24, 0, 4], 'fail-down-quiz': [24, 0, 4]
  };
  // 各角色实际帧数（24帧资源库实测；success-down/fail-down 四色均为 24 帧）。
  const roleNames = ['naonao', 'pipi', 'congcong', 'lele'];
  const roleCounts = [
    {idle:26, 'sad-idle':26, entrance:72, 'success-up':12, 'fail-up':12},
    {idle:24, 'sad-idle':25, entrance:72, 'success-up':12, 'fail-up':12},
    {idle:34, 'sad-idle':26, entrance:72, 'success-up':24, 'fail-up':12},
    {idle:26, 'sad-idle':26, entrance:72, 'success-up':24, 'fail-up':12}
  ];
  function spec(name, playerIndex) {
    const role = roleNames[playerIndex] || roleNames[0];
    if (['success-down', 'fail-down', 'fail-down-quiz'].includes(name)) {
      return {directory:`${role}-sequences`, action:name === 'success-down' ? 'success-down-v187' : 'fail-down-v187', count:24, first:0, digits:4};
    }
    const counts = roleCounts[playerIndex] || roleCounts[0];
    if(name==='victory'||name==='applause') return {directory:role+'-sequences',action:name,count:72,first:0,digits:4};
    const [count, first, digits] = definitions[name];
    return {directory:`${role}-sequences`, action:name, count:counts[name] ?? count, first, digits};
  }
  const cache = new Map();
  let pending = null;
  const pendingGroups = new Map();
  // 重复帧只复用图片，24 fps 逻辑帧号、动作时长和循环点保持不变。
  const aliases = {
  "naonao/applause": {
    "7": 6,
    "23": 22,
    "36": 35,
    "41": 40,
    "49": 48
  },
  "naonao/entrance": {
    "12": 11,
    "36": 35,
    "60": 59
  },
  "naonao/idle": {
    "25": 0
  },
  "naonao/victory": {
    "36": 35
  },
  "pipi/applause": {
    "3": 2,
    "7": 6,
    "13": 12,
    "17": 16,
    "23": 22,
    "29": 28,
    "33": 32,
    "36": 35,
    "41": 40,
    "45": 44,
    "49": 48
  },
  "congcong/applause": {
    "36": 35
  },
  "congcong/entrance": {
    "3": 2,
    "9": 8,
    "15": 14,
    "21": 20,
    "27": 26,
    "33": 32,
    "39": 38,
    "45": 44,
    "51": 50,
    "57": 56,
    "63": 62,
    "69": 68
  },
  "congcong/idle": {
    "17": 16
  },
  "lele/applause": {
    "36": 35
  },
  "lele/entrance": {
    "12": 11,
    "36": 35,
    "60": 59
  },
  "lele/victory": {
    "36": 35
  }
};
  function urls(name,i) {
    return Array.from({length:spec(name,i).count},(_,n)=>path(name,n,i));
  }
  // 为某个玩家和动作生成资源路径，缺省动作回退闹闹。
  function path(name, index, playerIndex = 0) {
    const {directory, action, first, digits} = spec(name, playerIndex);
    index=aliases[roleNames[playerIndex]+'/'+action]?.[index] ?? index;
    return `assets/characters/${directory}/${action}/frame_${String(first + index).padStart(digits, '0')}.png`;
  }
  function loadGroup(count, actions, firstRole=0) {
    const key = `${firstRole}:${count}:${actions.join(',')}`;
    if (pendingGroups.has(key)) return pendingGroups.get(key);
    const urls = [...new Set(roleNames.slice(firstRole,firstRole+count).flatMap((_, offset) => {
      const playerIndex=firstRole+offset;
      return actions.flatMap(name => Array.from({length: spec(name, playerIndex).count}, (_, index) => path(name, index, playerIndex)));
    }))];
    const promise = (async () => {
      let next = 0, retries = 0;
      const errors = [];
      async function worker() {
        while (next < urls.length) {
          const url = urls[next++];
          if (cache.has(url)) continue;
          // 只补失败帧，复用原有并发上限；整组断网时限制补发总量。
          for (let attempt = 0; attempt <= 2; attempt++) {
            try {
              const image = await new Promise((resolve, reject) => {
                const img = new Image();
                const timer = setTimeout(() => { img.onload = img.onerror = null; reject(new Error(`${url}（超时）`)); }, attempt ? 6000 : 20000);
                img.onload = () => { clearTimeout(timer); resolve(img); };
                img.onerror = () => { clearTimeout(timer); reject(new Error(url)); };
                img.src = url;
              });
              cache.set(url, image);
              break;
            } catch (error) {
              if (attempt === 2 || retries >= 32) { errors.push(error.message); break; }
              retries++;
              await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
            }
          }
        }
      }
      await Promise.all(Array.from({length: 8}, () => worker()));
      if (errors.length) throw new Error(`角色序列加载失败：${errors.join(', ')}`);
    })().catch(error => { pendingGroups.delete(key); throw error; });
    pendingGroups.set(key,promise);
    return promise;
  }
  function loadOpening(count) {return loadGroup(count,['entrance','idle']);}
  function loadPlayers(count) {return loadGroup(count,Object.keys(definitions));}
  function load() {
    if (!pending) pending=loadGroup(4,Object.keys(definitions)).catch(error=>{pending=null;throw error;});
    return pending;
  }
  // 按当前 FPS 选择帧，非循环动作在末帧保持。
  function frame(name, elapsed, loop = false, playerIndex = 0) {
    if (!definitions[name]) throw new Error(`未知角色动作：${name}`);
    const count = spec(name, playerIndex).count;
    let index = Math.floor(Math.max(0, elapsed) * FPS / 1000);
    index = loop ? index % count : Math.min(index, count - 1);
    const image = cache.get(path(name, index, playerIndex));
    if (!image) throw new Error(`角色序列未加载：${name} ${index}`);
    return image;
  }
  function opening(count) {
    if (!Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('人数须为1至4');
    const rollStart = 350, rollEnd = rollStart;
    const entranceStarts = Array.from({length: count}, (_, index) => rollEnd + index * 200);
    // 末位角色登场播完后定格尾帧 800ms（frame 非循环自动钳制末帧），再统一跳入待机。
    const jumpStart = entranceStarts[count - 1] + 3000 + 800;
    const jumpEnd = jumpStart + 200;
    return {rollStart, rollEnd, entranceStarts, jumpStart, jumpEnd, revealAt: jumpEnd + 1200};
  }
  // 结果阅读和起跳表演并行，所有表演完成后统一下落。
  function settleAt(end, jumpEnds) {
    return Math.max(end + 3000, ...jumpEnds);
  }
  // 每个角色动作只使用一个最终缩放系数，不再叠乘动作修正系数。
  // 按正面标准图与首尾脸缘复校，四列对应闹闹、皮皮、聪聪、乐乐。
  const actionScale = {
    'idle': [1.0, 0.93, 0.937, 0.782],
    'sad-idle': [1.014, 0.96, 0.898, 0.777],
    'entrance': [1.171, 1.021, 1.11, 1.036],
    'success-up': [0.947, 1.043, 1.237, 1.12],
    'success-down': [1.2, 1.149, 1.227, 1.071],
    'fail-up': [1.22, 1.28, 1.152, 1.09],
    'fail-down': [1.116, 1.14, 1.312, 0.777],
  };
  function scale(playerIndex = 0, action = 'idle') {
    const key = action === 'fail-down-quiz' ? 'fail-down' : action;
    return actionScale[key]?.[playerIndex] ?? actionScale.idle[playerIndex] ?? 1;
  }
  // 站立帧脚底所在画布行（256 画布）：登场取末帧实测，待机取循环帧实测。
  const groundRows = {
    entrance:[235,246,237,227], idle:[247,254,253,254], 'sad-idle':[247,253,254,254],
    'success-up':[256,255,253,254], 'fail-up':[241,217,253,253],
    'success-down':[255,255,255,255], 'fail-down':[252,252,252,251]
  };
  function footRow(i=0, action='idle') {
    return groundRows[action==='fail-down-quiz'?'fail-down':action]?.[i] ?? 255;
  }
  function groundLift(i=0, action='entrance') { return (256-footRow(i,action))/256; }
  function grounded(i, action, line=661.6) { return line + 162.4*scale(i,action)*groundLift(i,action); }
  // 256 原帧上两瞳中心的平均行：胜起末帧、胜落首帧分别测量。
  function eyeLift(i, action) {
    const row=(action==='success-up'?[88.6,85.7,74.1,62.5]:[93.3,90.1,75.9,61.5])[i];
    return (256-row)*162.4*scale(i,action)/256;
  }
  // 其他玩法保留原有脸心换算。
  function fallOrigin(i, correct, upBottom) {
    const up=correct?'success-up':'fail-up', down=correct?'success-down':'fail-down';
    const from=(correct?[95,89,76,70]:[130,111,92,79])[i];
    const to=(correct?[96,98,80,68]:[105,96,71,92])[i];
    return upBottom+162.4/256*((256-to)*scale(i,down)-(256-from)*scale(i,up));
  }
  // 交界横移只补偿两套画布的中心差；落地时回到席位轴。
  function fallShift(i, correct) {
    const from=(correct?[119,134,125,128]:[128,128,127,128])[i];
    const to=(correct?[124,129,128,122]:[128,128,127,128])[i];
    return 162.4/256*((from-128)*scale(i,correct?'success-up':'fail-up')-(to-128)*scale(i,correct?'success-down':'fail-down'));
  }
  // 下落时保留短暂滞空，再平滑加速；落地后保留尾帧至 1 秒，衔接待机。
  const successFallTiming = [
    {hold:80, land:880},  // 闹闹：挥手后收势
    {hold:120, land:900}, // 皮皮：舒展姿态略多停留
    {hold:55, land:850},  // 聪聪：更轻快
    {hold:100, land:920} // 乐乐：张臂动作略从容
  ];
  function successFallProgress(playerIndex, elapsed) {
    const {hold, land} = successFallTiming[playerIndex] ?? successFallTiming[0];
    const t = Math.max(0, Math.min(1, (elapsed - hold) / (land - hold)));
    return t * t * (2 - t);
  }
  return {path, urls, fps:FPS, loadGuide:()=>loadGroup(1,["success-up","success-down"]), loadReview: i=>loadGroup(1,['idle','sad-idle','success-up','fail-up','success-down','fail-down-quiz'],i), loadJump: count=>loadGroup(count,['success-up']), loadIdle: count=>loadGroup(count,["idle"]), idleStart: i=>path("idle",0,i), load, loadOpening, loadPlayers, frame, opening, settleAt, scale, groundLift, footRow, grounded, eyeLift, fallOrigin, fallShift, successFallProgress};
})();
