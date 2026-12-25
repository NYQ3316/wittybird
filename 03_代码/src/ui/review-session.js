const session=parent.reviewSession;
const bank=new Map(parent.reviewQuestionBank.map(q=>[String(q.id),q]));
const store=parent.reviewDB();
const audio=parent.GameAudio;
const names=['闹闹','皮皮','聪聪','乐乐'];
const profile=id=>parent.reviewProfile?.(id)||{};
function listPlayers(){
  audio?.track('lobby');
  location.replace('review-challenge.html');
}
function home(){parent.postMessage({type:'review-close'},location.origin)}
function failure(){
  document.body.innerHTML='<button style="position:fixed;inset:30%;font-size:28px;z-index:500">错题存档读写失败，点此返回主界面重试</button>';
  document.querySelector('button').onclick=home;
  window.onkeydown=home;
}
window.focus();
