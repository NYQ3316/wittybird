// 正式角色序列按需加载，四位玩家共用同一份资源。
const BirdSequences = (() => {
  const definitions = {
    idle: [12, 0, 4], 'sad-idle': [12, 0, 4], entrance: [36, 1, 3],
    'success-up': [6, 0, 4], 'fail-up': [6, 0, 4],
    'success-down': [6, 0, 4], 'fail-down': [6, 0, 4], 'fail-down-quiz': [12, 0, 4]
  };
  // 各角色按动作配置；未交付的动作使用闹闹，未来可逐项替换。
  const roleActions = [{}, {}, {}, {}];
  const fallbackDirectory = 'naonao-sequences';
  const cache = new Map();
  let pending = null;
  // 为某个玩家和动作生成资源路径，缺省动作回退闹闹。
  function path(name, index, playerIndex = 0) {
    const [, first, digits] = definitions[name];
    const directory = roleActions[playerIndex]?.[name] || fallbackDirectory;
    const actionDirectory = name === 'idle' ? 'idle-12' : name === 'sad-idle' ? 'sad-idle-12' : name === 'fail-down-quiz' ? 'fail-down-12' : name.endsWith('-up') || name.endsWith('-down') ? name + '-6' : name;
    return `assets/characters/${directory}/${actionDirectory}/frame_${String(first + index).padStart(digits, '0')}.png`;
  }
  function load() {
    if (pending) return pending;
    const urls = [...new Set(roleActions.flatMap((_, playerIndex) =>
      Object.entries(definitions).flatMap(([name, [count]]) =>
        Array.from({length: count}, (_, index) => path(name, index, playerIndex)))))];
    pending = (async () => {
      let next = 0;
      const errors = [];
      async function worker() {
        while (next < urls.length) {
          const url = urls[next++];
          if (cache.has(url)) continue;
          try {
            const image = await new Promise((resolve, reject) => {
              const img = new Image();
              // 超时视为加载失败，允许用户返回后重新尝试。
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
    })().catch(error => { pending = null; throw error; });
    return pending;
  }
  // 12 帧每秒选择帧，非循环动作在末帧保持。
  function frame(name, elapsed, loop = false, playerIndex = 0) {
    if (!definitions[name]) throw new Error(`未知角色动作：${name}`);
    const count = definitions[name][0];
    let index = Math.floor(Math.max(0, elapsed) * 12 / 1000);
    index = loop ? index % count : Math.min(index, count - 1);
    const image = cache.get(path(name, index, playerIndex));
    if (!image) throw new Error(`角色序列未加载：${name} ${index}`);
    return image;
  }
  function opening(count) {
    if (!Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('人数须为1至4');
    const entranceStarts = Array.from({length: count}, (_, index) => 3350 + index * 350);
    const jumpStart = entranceStarts[count - 1] + 3000;
    const jumpEnd = jumpStart + 450;
    return {rollStart: 350, rollEnd: 3350, entranceStarts, jumpStart, jumpEnd, revealAt: jumpEnd + 1200};
  }
  // 结果阅读和起跳表演并行，所有表演完成后统一下落。
  function settleAt(end, jumpEnds) {
    return Math.max(end + 3000, ...jumpEnds);
  }
  return {load, frame, opening, settleAt};
})();
