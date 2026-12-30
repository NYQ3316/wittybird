const CloseCue = (() => {
  const glints=[[-1,-42,33,0],[1,-42,33,0],[-1,2,22,46],[1,2,22,46],[-1,33,15,100],[1,33,15,100],[-1,-14,13,132],[1,-14,13,132]];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const easy=x=>1-(1-clamp(x))**3;
  const track=(t,points)=>{ for(let i=1;i<points.length;i++){const [a,u]=points[i-1],[b,v]=points[i];if(t<=b)return u+(v-u)*smooth((t-a)/(b-a));} return points[points.length-1][1]; };
  function judge(correctPos,accepted){
    if(!correctPos.length)return 'none';
    if(!correctPos.every(i=>accepted[i]===true))return 'timeout';
    return accepted.some((hit,i)=>hit&&!correctPos.includes(i))?'complete':'perfect';
  }
  function show(host,kind,rng=Math.random){
    host.replaceChildren(); host.hidden=false; host.setAttribute('aria-label',({complete:'仍需努力',perfect:'成功消除',timeout:'仍需努力',none:'本题没有正确答案'})[kind]);
    const parts={};
    function part(id,key,w,h,x=0,y=0){const el=document.createElement('img');el.src='../assets/shared/ui/question/page07-v16-'+key+'.png';el.alt='';el.draggable=false;el.style.width=(w/7.4)+'%';el.style.left=((370+x-w/2)/7.4)+'%';el.style.top=((46+y-h/2)/.92)+'%';host.appendChild(el);parts[id]=el;}
    if(kind==='perfect'){part('base','perfectSign',740,92);part('star','star',76,74,-107,-2);glints.forEach(([side,y,w],i)=>part('s'+i,'spark',w,w,side*165,0));part('gleam','spark',15,15,-137,-24);part('twinkle','spark',11,11,-76,15);}
    else if(kind==='complete'){part('base','timeoutSign',740,92);}
    else if(kind==='timeout'){part('base','timeoutSign',740,92);part('clock','clock',66,66,-103,-2);part('hand','hand',66,66,-103,-2);}
    else {part('base','none',740,92);part('face','face'+Math.floor(rng()*4),72,80,-194,-8);}
    const spec={complete:['仍需','努力','#FFF5C7','rgba(57,42,99,.65)',370,200],perfect:['成功','消除','#FFED82','rgba(0,62,46,.75)',400,200],timeout:['仍需','努力','#FFF5C7','rgba(57,42,99,.65)',400,200],none:['本题','没有','#FFDC72','rgba(15,52,106,.70)',408,392]}[kind];
    const caption=document.createElement('div'); caption.className='cue-caption';
    Object.assign(caption.style,{left:(spec[4]/7.4)+'%',top:(44/.92)+'%',width:(spec[5]/7.4)+'%',textShadow:'0 1.1px 0 '+spec[3]});
    const accent=document.createElement('span'); accent.style.color=spec[2]; accent.textContent=kind==='perfect'?spec[0]:spec[1];
    if(kind==='perfect'){caption.append(accent,document.createTextNode(spec[1]));}
    else if(kind==='timeout'||kind==='complete'){caption.append(document.createTextNode(spec[0]),accent);}
    else {caption.append(document.createTextNode(spec[0]),accent,document.createTextNode('正确答案'));}
    host.appendChild(caption);
    return {host,kind,parts};
  }
  function render(cue,t){
    if(!cue || cue.host.hidden)return; const {host,kind,parts:a}=cue; t=Math.max(0,t);
    host.style.opacity=kind==='perfect'?easy(t/160):smooth(t/(kind==='timeout'?225:180));
    if(kind==='perfect'){
      const lift=track(t,[[0,8],[160,-14],[320,2],[408,0]]),pop=track(t,[[0,.52],[160,1.16],[310,.95],[408,1]]),star=track(t,[[0,-17],[160,8],[340,0]]);
      a.star.style.transform=`translateY(${lift/.74}%) rotate(${star}deg) scale(${pop})`;
      glints.forEach(([side,y,w,delay],i)=>{const n=clamp((t-105-delay)/360),v=n===1?0:Math.sin(Math.PI*n)**1.35,r=easy(n);a['s'+i].style.opacity=v;a['s'+i].style.transform=`translate(${side*r*(i<2?43:i<4?75:52)*100/w}%,${y*r*100/w}%) scale(${v}) rotate(${side*(1-r)*36}deg)`;});
    } else if(kind==='timeout'){a.hand.style.transformOrigin='50% 52.32558%';a.hand.style.transform=`rotate(${-50*(1-easy((t-85)/395))}deg)`;}
  }
  return {judge,show,render};
})();
