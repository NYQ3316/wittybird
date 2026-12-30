const schoolEnrollment=location.search.includes('school=1')&&!!parent.schoolSession;
const session=schoolEnrollment?parent.schoolSession:parent.reviewSession;
const bank=new Map(parent.reviewQuestionBank.map(q=>[String(q.id),q]));
const store=parent.reviewDB();
const audio=parent.GameAudio;
const names=['闹闹','皮皮','聪聪','乐乐'];
const profile=id=>parent.reviewProfile?.(id)||{};
function profileAvatar(i){return '../assets/ui/page-05/'+(i===2?'congcong-a2':'av'+i)+'.png'}
function listPlayers(){
  if(schoolEnrollment)return parent.schoolBack();
  audio?.track('lobby');
  location.replace('review-challenge.html?v=shared24');
}
function home(){parent.postMessage({type:'review-close'},location.origin)}
function failure(){
  document.body.innerHTML='<div role="alert" style="position:fixed;inset:30%;font-size:28px;z-index:500">错题存档读写失败</div>';
  window.onkeydown=home;
}
window.focus();
