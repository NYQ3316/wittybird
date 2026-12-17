// 正式角色序列按角色和动作加载，缓存可供对应席位复用。
const BirdSequences = (() => {
  const definitions = {
    idle: [12, 0, 4], 'sad-idle': [12, 0, 4], entrance: [36, 1, 3],
    'success-up': [6, 0, 4], 'fail-up': [6, 0, 4],
    'success-down': [12, 0, 4], 'fail-down': [12, 0, 4], 'fail-down-quiz': [12, 0, 4]
  };
  // 四色胜负下落均使用各自的正式 12 帧动作。
  const roleNames = ['naonao', 'pipi', 'congcong', 'lele'];
  const roleActions = [{}, ...['pipi', 'congcong', 'lele'].map((role, index) => {
    const directory = `${role}-sequences`;
    const counts = {idle:12, 'sad-idle':index === 2 ? 13 : 12, entrance:36, 'success-up':15, 'fail-up':6};
    return Object.fromEntries(Object.entries(counts).map(([name, count]) => [name, {directory, action:name, count}]));
  })];
  const fallbackDirectory = 'naonao-sequences';
  function spec(name, playerIndex) {
    if (['success-down', 'fail-down', 'fail-down-quiz'].includes(name)) {
      return {directory:`${roleNames[playerIndex] || roleNames[0]}-sequences`, action:name === 'success-down' ? 'success-down-v187' : 'fail-down-v187', count:12, first:0, digits:4};
    }
    const role = roleActions[playerIndex];
    if (role && playerIndex > 0) {
      if (role[name]) return {...role[name], first:0, digits:4};
    }
    const [count, first, digits] = definitions[name];
    const action = name === 'idle' ? 'idle-12' : name === 'sad-idle' ? 'sad-idle-12' : name === 'fail-down-quiz' ? 'fail-down-12' : name.endsWith('-up') || name.endsWith('-down') ? name + '-6' : name;
    return {directory:fallbackDirectory, action, count, first, digits};
  }
  const cache = new Map();
  let pending = null;
  const pendingGroups = new Map();
  // 为某个玩家和动作生成资源路径，缺省动作回退闹闹。
  function path(name, index, playerIndex = 0) {
    const {directory, action, first, digits} = spec(name, playerIndex);
    return `assets/characters/${directory}/${action}/frame_${String(first + index).padStart(digits, '0')}.png`;
  }
  function loadGroup(count, actions) {
    const key = `${count}:${actions.join(',')}`;
    if (pendingGroups.has(key)) return pendingGroups.get(key);
    const urls = [...new Set(roleActions.slice(0,count).flatMap((_, playerIndex) =>
      actions.flatMap(name => Array.from({length: spec(name, playerIndex).count}, (_, index) => path(name, index, playerIndex)))))];
    const promise = (async () => {
      let next = 0;
      const errors = [];
      async function worker() {
        while (next < urls.length) {
          const url = urls[next++];
          if (cache.has(url)) continue;
          try {
            const image = await new Promise((resolve, reject) => {
              const img = new Image();
              const timer = setTimeout(() => { img.onload = img.onerror = null; reject(new Error(`${url}（超时）`)); }, 20000);
              img.onload = () => { clearTimeout(timer); resolve(img); };
              img.onerror = () => { clearTimeout(timer); reject(new Error(url)); };
              img.src = url;
            });
            cache.set(url, image);
          } catch (error) { errors.push(error.message); }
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
  // 12 帧每秒选择帧，非循环动作在末帧保持。
  function frame(name, elapsed, loop = false, playerIndex = 0) {
    if (!definitions[name]) throw new Error(`未知角色动作：${name}`);
    const count = spec(name, playerIndex).count;
    let index = Math.floor(Math.max(0, elapsed) * 12 / 1000);
    index = loop ? index % count : Math.min(index, count - 1);
    const image = cache.get(path(name, index, playerIndex));
    if (!image) throw new Error(`角色序列未加载：${name} ${index}`);
    return image;
  }
  function opening(count) {
    if (!Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('人数须为1至4');
    const rollStart = 350, rollEnd = rollStart + 2000;
    const entranceStarts = Array.from({length: count}, (_, index) => rollEnd + index * 200);
    const jumpStart = entranceStarts[count - 1] + 3000;
    const jumpEnd = jumpStart + 200;
    return {rollStart, rollEnd, entranceStarts, jumpStart, jumpEnd, revealAt: jumpEnd + 1200};
  }
  // 结果阅读和起跳表演并行，所有表演完成后统一下落。
  function settleAt(end, jumpEnds) {
    return Math.max(end + 3000, ...jumpEnds);
  }
  // 每个角色动作只使用一个最终缩放系数，不再叠乘动作修正系数。
  const roleScale = [1, 0.97, 1.0, 0.94];
  const actionScale = [
    {'fail-up':1.26, 'fail-down-quiz':0.96},
    {'success-up':1.09},
    {'entrance':1.033, 'success-up':1.25, 'fail-up':1.26},
    {'entrance':1.14, 'success-up':0.99, 'fail-up':0.98}
  ];
  function scale(playerIndex = 0, action = 'idle') { return actionScale[playerIndex]?.[action] ?? roleScale[playerIndex] ?? 1; }
  return {load, loadOpening, loadPlayers, frame, opening, settleAt, scale};
})();
