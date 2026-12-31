// 升学挑战从年级选择进入共用单人准备与选角。各阶段共享同一局数据。
function schoolFrame(url){
  Lobby.resetReady();
  Lobby.page='school';
  Lobby.screen.dataset.phase='school';
  const frame=document.createElement('iframe');
  frame.title='升学挑战';
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;background:#162944';
  frame.onload=()=>frame.contentWindow?.focus();
  frame.src='./ui/'+url;
  Lobby.screen.replaceChildren(frame);
  frame.focus();
}
function enterSchool(){
  const grade=Lobby.config().grade;
  window.schoolSession={grade,role:null,step:grade,
    voice:CFG.QUESTION_VOICE && Lobby.config().voice!==false,records:[],ticket:String(grade).padStart(2,'0')+String(Math.floor(Math.random()*1e6)).padStart(6,'0')};
  schoolFrame('review-enroll.html?school=1&v=1.230');
}
window.schoolHome=()=>{
  if(Lobby.page!=='school')return;
  window.schoolSession=null;
  Lobby.home();
};
window.schoolBack=()=>{
  window.schoolSession=null;
  Lobby.page='setup';
  Lobby.back();
};
window.schoolBegin=role=>{
  const current=window.schoolSession;
  current.role=role;
  schoolFrame(current.grade===1?'school/升学.html':'school/学习.html');
};
const schoolWindow=()=>Lobby.page==='school'?Lobby.screen.querySelector('iframe')?.contentWindow:null;
window.schoolInput=event=>schoolWindow()?.schoolInput?.(event);
window.schoolPortraitFrame=frame=>schoolWindow()?.setPortraitFrame?.(frame);
window.schoolCameraPhoto=src=>{
  if(!window.schoolSession)return;
  window.schoolSession.photo=src;
  schoolWindow()?.setCameraPhoto?.(src);
};
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
  const win=schoolWindow();
  if(!win)return;
  e.preventDefault();e.stopImmediatePropagation();
  win.document.dispatchEvent(new win.KeyboardEvent(type,{key:e.key,code:e.code,repeat:e.repeat,bubbles:true,cancelable:true}));
},true);
