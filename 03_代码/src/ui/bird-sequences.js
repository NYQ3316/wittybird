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
    const [count, first, digits] = definitions[name];
    return {directory:`${role}-sequences`, action:name, count:counts[name] ?? count, first, digits};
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
    const urls = [...new Set(roleNames.slice(0,count).flatMap((_, playerIndex) =>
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
  // 跨角色等尺寸：按「角色资源2048」正面标准图的头饰顶→脚底身体高比例重算（闹闹锚定 1.0），2026-12-19。
  const roleScale = [1, 0.935, 0.91, 0.891];
  // 入场倍率按新「统一放大」素材重推导：登场尾帧体高×入场倍率 = 待机体高×待机倍率（尾帧→待机零跳变）。
  // 体高口径：头饰顶→脚底（登场尾帧 naonao204/pipi223/congcong214/lele183，待机 181/203/225/218）。
  // 关系链传导（2026-12-19）：登场→待机→胜利起跳→胜利落下→待机→失败起跳→失败落下，
  // 每个衔接用头壳宽比值传导（首尾帧等大），待机锚定正面标准图系数。
  // 胜利下落倍率按衔接整体内容宽传导（胜跳尾帧与下落首帧同姿态等大）：
  // sd = su × (胜跳尾内容宽 161/141/101/129 ÷ 下落首内容宽 119/117/117/137)。
  const actionScale = [
    {'entrance':1.173, 'success-up':0.958, 'success-down':1.296, 'fail-up':1.223, 'fail-down-quiz':1.163},
    {'entrance':1.024, 'success-up':1.06, 'success-down':1.278, 'fail-up':1.263, 'fail-down-quiz':1.153},
    {'entrance':0.971, 'success-up':1.073, 'success-down':0.926, 'fail-up':1.019, 'fail-down-quiz':1.17},
    {'entrance':0.862, 'success-up':0.869, 'success-down':0.818, 'fail-up':0.81, 'fail-down-quiz':0.785}
  ];
  function scale(playerIndex = 0, action = 'idle') { return actionScale[playerIndex]?.[action] ?? roleScale[playerIndex] ?? 1; }
  // 站立帧脚底所在画布行（256 画布）：登场取末帧实测，待机取循环帧实测。
  const groundRows = {entrance: [235, 246, 236, 227], idle: [247, 254, 253, 254], 'fail-down-quiz': [252, 251, 252, 251], 'success-down': [255, 255, 255, 255]};
  // 开场底部锚点补偿量（占画布高的比例）：画布底边贴地时脚会悬空，需把画布再下移这么多才让脚踩到地线。
  function footRow(playerIndex = 0, action = 'idle') { return (groundRows[action] ?? [255, 255, 255, 255])[playerIndex] ?? 255; }
  function groundLift(playerIndex = 0, action = 'entrance') {
    const row = (groundRows[action] ?? [255, 255, 255, 255])[playerIndex] ?? 255;
    return Math.max(0, (256 - row) / 256);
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
  return {load, loadOpening, loadPlayers, frame, opening, settleAt, scale, groundLift, footRow, successFallProgress};
})();
