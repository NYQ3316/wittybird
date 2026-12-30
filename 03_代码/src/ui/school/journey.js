const Journey=(()=>{
  const session=parent.schoolSession;
  const {grade,role}=session;
  const school=SchoolRules.school(grade);
  const names=['闹闹','皮皮','聪聪','乐乐'];
  const label=['','一年级','二年级','三年级','四年级','五年级','六年级','初一','初二','初三','高一','高二','高三','大一','大二','大三','大四'][grade];
  const avatar='../../assets/ui/page-05/'+(role===2?'congcong-a2':'av'+role)+'.png';
  const go=url=>travelTo(url,true);
  function advance(){
    if(document.documentElement.dataset.leaving)return;
    session.step=grade+1;
    go('升学.html');
  }
  function arrive(){
    if(session.step===17)return parent.schoolHome();
    session.grade=session.step;
    go('学习.html');
  }
  function report(outcome,records){
    session.records=records;
    parent.GameAudio?.track('result');
    go('成绩单.html?case='+outcome);
  }
  function learn(win,records){
    if(!win)return report('learn',records);
    if(SchoolRules.after(grade)==='exam')go('毕业考试.html');
    else advance();
  }
  function retry(k){
    go(['学习.html','毕业考试.html','拍照.html?school='+school][k]);
  }
  function deck(){
    parent.GameAudio?.track('quiz');
    return SchoolRules.deck(parent.reviewQuestionBank,grade);
  }
  let clip;
  function stopVoice(){
    if(!clip)return;
    clip.pause();clip=null;parent.GameAudio?.voice?.(false);
  }
  function voice(q){
    stopVoice();
    if(!session.voice)return;
    const file=parent.questionVoiceFile?.(q.id);
    if(!file)return;
    const current=clip=new Audio('../../assets/shared/audio/questions/'+file);
    const done=()=>{if(current===clip)stopVoice()};
    current.onended=current.onerror=done;
    current.onplaying=()=>{if(clip===current)parent.GameAudio?.voice?.(true)};
    current.play().catch(done);
  }
  addEventListener('pagehide',stopVoice);
  function pauseVoice(paused){
    if(!clip)return;
    if(paused)clip.pause();else clip.play().catch(stopVoice);
  }
  let held={};
  window.schoolInput=event=>{
    for(const [action,key] of Object.entries({left:'ArrowLeft',right:'ArrowRight',jump:' ',confirm:'Enter',pause:'Escape'})){
      if(event[action]&&!held[action])document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
    }
    held={...event};
  };
  return {voice,stopVoice,pauseVoice,session,names,label,school,avatar,advance,arrive,report,learn,retry,deck};
})();
const capacity=SchoolRules.limit(Journey.session.grade);
