module.exports = async function checkWing36(page) {
  return page.evaluate(() => {
    const ids = ['chinese', 'math', 'science', 'morals', 'extra', 'english', 'computer'];
    const assert = (condition, message) => {
      if (!condition) throw new Error(message);
    };
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;left:-10000px;top:0;width:1920px;height:1080px;overflow:hidden';
    document.body.appendChild(root);

    try {
      const supplied='assets/ui/page-05/congcong-a2.png';
      const probe=new window.Page06Selection(root,ids,3,()=>{},[null,null,supplied]);
      const faces=[...root.querySelectorAll('.p06-avatar')];
      assert(faces[2].src.endsWith(supplied) && faces[0].src.includes('quiz-avatar-1'),'同席照片与缺省头像');
      faces[2].dispatchEvent(new Event('error'));
      assert(faces[2].src.includes('quiz-avatar-3'),'损坏照片应回退同席');
      const tick = (instance, at) => {
        instance.tick(at);
      };
      const make = (count, done) => {
        root.replaceChildren();
        return new window.Page06Selection(root, ids, count, done);
      };
      const wings = () => [...root.querySelectorAll('img.p06-wing')];

      for (const count of [2, 3, 4]) {
        let calls = 0;
        const instance = make(count, () => { calls++; });
        const start = instance.startAt;
        tick(instance, start);

        const imgs = wings();
        assert(imgs.length === ids.length, `应渲染 ${ids.length} 个翅膀，实际 ${imgs.length}`);
        imgs.forEach((img, i) => {
          assert(img.dataset.state === 'normal' || img.dataset.state === 'lit', `翅膀 ${i} 初始状态异常`);
          assert(img.offsetWidth === 272 && img.offsetHeight === 159, `翅膀 ${i} 尺寸应为 272×159`);
        });

        const seat = 0;
        instance.jump(seat);
        const actualJumpAt = instance.jumps[seat]?.at;
        assert(Number.isFinite(actualJumpAt), 'jump 应登记起跳时间');
        const actualHit = instance.target(seat, actualJumpAt + 174);
        assert(actualHit, 'jump.at + 174 应命中真实轨道');
        tick(instance,actualJumpAt+173);
        assert(!instance.picks[seat] && !imgs.some(img=>['hit','press'].includes(img.dataset.state)),'未撞击不可压入');
        tick(instance, actualJumpAt + 174 + 44);
        assert(wings()[actualHit.index].dataset.state === 'press', '命中后44ms应显示 press');
        tick(instance, actualJumpAt + 174 + 45);
        assert(wings()[actualHit.index].dataset.state === 'hit', '命中 45ms 后应显示 hit');

        assert(instance.picks[seat]?.subject === actualHit.id, '应选中命中科目');

        tick(instance, actualJumpAt + 174 + 220);
        assert(wings()[actualHit.index].hidden, '命中后 220ms 应结束 hit 状态');
        tick(instance, actualJumpAt + 174 + 470);
        const bird = instance.groups?.[0]?.bird;
        assert(bird, '应存在坐姿鸟');
        assert((bird.src || '').includes('sit/0.png'), '坐姿鸟 src 应包含 sit/0.png');
        assert(bird.offsetHeight === 181, '坐姿鸟高度应为 181');
        assert(root.querySelector('.p06-avatar'), '应渲染 .p06-avatar');
        assert(instance.groups[seat].icon.src.endsWith('/'+actualHit.id+'.png') && !instance.groups[seat].icon.hidden, '应渲染 .p06-icon');

        tick(instance, actualJumpAt + 174 + 800);
        const center = el => {
          const rect = el.getBoundingClientRect();
          return rect.left + rect.width / 2;
        };
        const aligned = (a,b) => Math.abs(a-b) <= 1;
        const caught = instance.groups[seat];
        const rect = caught.plate.getBoundingClientRect();
        const scale = rect.width / 169;
        assert(rect.width > 0 && rect.height > 0, '选中后底板可见');
        assert(aligned(center(bird),center(caught.plate)), '选科底板应与角色水平居中');
        assert(aligned(center(caught.avatar),center(bird)-35.5*scale), '头像应在底板左侧');
        assert(aligned(center(caught.icon),center(bird)+36.5*scale), '科目应在底板右侧');
        for (const group of instance.groups.slice(1)) {
          assert(aligned(center(group.avatar),center(group.bird)), '未选科头像应与角色水平居中');
          assert(group.plate.hidden,'未选科不显示底板');
        }

        instance.confirm();
        tick(instance, actualJumpAt + 174 + 800);
        assert(instance.completedPicks && instance.picks.every(Boolean), 'confirm 后应补齐选择');
        assert(instance.phase === 'result', '补齐后应进入结果阶段');
        const endingAt = instance.ending?.at;
        assert(Number.isFinite(endingAt), '应记录 ending 时间');
        tick(instance,endingAt+900);
        assert(wings().every(el=>el.hidden),'结果不能展示整箱');
        instance.groups.forEach((g,i)=>{
          assert(g.icon.src.endsWith('/'+instance.picks[i].subject+'.png') && !g.name.hidden,'科目应按玩家列展示');
          assert(g.bird.src.endsWith('sit/'+i+'.png'),'坐姿须对应本席角色');
        });
        tick(instance,endingAt+3630);
        assert([...root.querySelectorAll('.p06-clouds img')].every(el=>!el.hidden),'穿云三层必须可见');
        tick(instance, endingAt + 3849);
        assert(calls === 0, '交接前不应调用回调');
        tick(instance, endingAt + 3850);
        assert(calls === 1, '交接时应恰好调用一次回调');
        tick(instance, endingAt + 4000);
        assert(calls === 1, '交接后不得重复调用回调');
      }

      for (const count of [2, 3, 4]) {
        let calls = 0;
        const instance = make(count, () => { calls++; });
        const start = instance.startAt;
        instance.confirm();
        tick(instance, start + 800);
        assert(instance.completedPicks, '全自动分支应完成抽取');
        assert(instance.picks.length === count && instance.picks.every(p => p?.source === 'auto'), '全自动分支应全部来自自动抽取');
        assert(instance.phase === 'result', '全自动补齐后应进入结果阶段');
        const endingAt = instance.ending?.at;
        assert(Number.isFinite(endingAt), '全自动结果应记录 ending 时间');
        tick(instance, endingAt + 3849);
        assert(calls === 0, '全自动交接前不应调用回调');
        tick(instance, endingAt + 3850);
        assert(calls === 1, '全自动交接时应恰好调用一次回调');
        tick(instance, endingAt + 4000);
        assert(calls === 1, '全自动交接后不得重复调用回调');
      }
    } finally {
      root.remove();
    }
  });
};
