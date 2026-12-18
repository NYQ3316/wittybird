/* PAGE-11 V1.8.1 冠军锦旗与并列斜切分屏。 */
const AwardFinale = (() => {
  const base = '../assets/ui/page-11/';
  const keys = ['cheer18_1','cheer18_2','cheer18_3','arena','tieTitle','stripBlue','ink','pennant','digits2','portrait1','portrait2','portrait3','portrait4','win','clap','winPipi','clapPipi','win3','clap3','win4','clap4'];
  let ready;
  const load = () => ready ||= Promise.all([
    fetch(base+'award-motion-v1.8.1.json').then(r => {if(!r.ok)throw Error('冠军动作参数加载失败');return r.json();}),
    Promise.all(keys.map(k => new Promise((resolve,reject) => {const image=new Image();image.onload=()=>resolve([k,image]);image.onerror=()=>reject(Error('颁奖素材加载失败: '+k));image.src=base+'award-'+k+(/^(arena|win|clap)/.test(k)?'.webp':'.png');})))
  ]).then(([pack,images]) => ({params:pack.params,images:Object.fromEntries(images)})).catch(error=>{ready=null;throw error;});
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = x => {x=clamp(x);return x*x*(3-2*x);};
  function track(keys,f){if(!keys.length)return 0;const i=keys.findIndex(k=>k[0]>=f);if(i<0)return keys.at(-1)[1];if(!i)return keys[0][1];const [a,x]=keys[i-1],[b,y]=keys[i];return x+(y-x)*(f-a)/(b-a);}
  function pose(c,t){const f=Math.max(0,Math.min(c.count-1,Math.floor(t*c.fps/1000+1e-7))), progress=Math.min(c.count-1,Math.max(0,t*c.fps/1000)),span=c.air.find(([a,b])=>a<f&&b>f), ground=span?track(span.map(i=>[i,c.y[i]]),f):c.y[f],lift=Math.max(0,ground-c.y[f])*c.jump;return {f,land:c.air.reduce((v,[,end])=>Math.max(v,progress>=end?1-(progress-end)/2.7:0),0),dx:(track(c.shift,progress)-c.x[f]*c.lock)/c.h,ground:(lift+c.y[f]+1)/c.h,angle:track(c.turn,progress)*Math.PI/180};}
  function start(canvas,state,reels,cache,done,onError){
    let stopped=false,raf=0,last=null,elapsed=0,started=false;const g=canvas.getContext('2d');g.imageSmoothingQuality='high';
    const winners=[...state.winners].sort((a,b)=>a.id-b.id),clappers=state.clappers, winKey=id=>id===2?'winPipi':id>=3?'win'+id:'win',clapKey=id=>id===2?'clapPipi':id>=3?'clap'+id:'clap';
    const required=[...winners.map(p=>winKey(p.id)),...clappers.map(p=>clapKey(p.id))];
    const avatars=new Map();for(const p of winners){if(typeof p.cameraAvatar==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.cameraAvatar)){const im=new Image();im.src=p.cameraAvatar;avatars.set(p.id,im);}}
    const visibility=()=>{cancelAnimationFrame(raf);last=null;if(!document.hidden&&!stopped)raf=requestAnimationFrame(tick);};
    function stop(){stopped=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);}
    let data;
    function actor(k,t,x,y,h){const c=data.params[k],q=pose(c,t),height=h*c.size,width=height*c.w/c.h,xx=x+c.offsetX*h/700+q.dx*height,yy=y+c.offsetY*h/700;g.drawImage(data.images[k],q.f%c.cols*c.w,Math.floor(q.f/c.cols)*c.h,c.w,c.h,xx-width/2,yy-height*q.ground,width,height);}
    function role(p,t,x,y,z,h){const q=pose(data.params[winKey(p.id)],t);g.save();g.translate(x,y);g.scale(z,z);g.translate(-960,-681);g.drawImage(data.images.arena,0,0);g.save();g.translate(960,681);g.scale(1,.098);g.rotate(-q.angle);g.beginPath();g.arc(0,0,292,1.18,1.96);g.lineWidth=26;g.strokeStyle='#efa127';g.stroke();for(const [r,c,w] of [[311,'#ba701741',15],[309,'#fff8d2',6],[280,'#ce8d215c',3]]){g.beginPath();g.arc(0,0,r,Math.PI*2,0,true);g.strokeStyle=c;g.lineWidth=w;g.stroke();}for(let i=0;i<12;i++){g.rotate(Math.PI/6);const n=i%3===0?1:.55;g.fillStyle=i===11?'#e48919':'#fffbe0';g.beginPath();g.moveTo(0,258);g.lineTo(-19*n,292);g.lineTo(0,326);g.lineTo(19*n,292);g.closePath();g.fill();}g.restore();g.restore();g.save();g.translate(x,y-h*.55);g.scale(h*.68,h*.56);const gr=g.createRadialGradient(0,0,0,0,0,1);gr.addColorStop(0,'rgba(255,251,203,.63)');gr.addColorStop(1,'rgba(255,240,184,0)');g.fillStyle=gr;g.fillRect(-1,-1,2,2);g.restore();
      if(q.land>0){
        g.save();g.globalAlpha*=q.land*.72;g.strokeStyle='#fff3ae';g.lineWidth=4*z;
        g.beginPath();g.ellipse(x,y,(166+136*(1-q.land))*z,(18+14*(1-q.land))*z,0,0,Math.PI*2);g.stroke();g.restore();
      }
      actor(winKey(p.id),t,x,y,h);
    }
    function badge(p,x,y,z,dt){
      const avatar=ease((dt-130)/200),score=ease((dt-280)/220);
      if(!avatar)return;
      g.save();g.globalAlpha=avatar;g.translate(x,y+15*(1-avatar));g.scale(z,z);
      g.drawImage(data.images.stripBlue,-244,-86,488,172);
      const photo=avatars.get(p.id),im=photo&&photo.complete&&photo.naturalWidth?photo:data.images['portrait'+p.id];
      g.drawImage(im,-224,-67,132,132);
      if(score){
        g.globalAlpha=score;
        const s=String(p.score).replace('-','−'),w=46*s.length,k=Math.min(1.45,245/(w+38)),scale=Math.min(1,224/w);
        g.translate(46,0);g.scale(k*scale,k*scale);const atlas=data.images.digits2;
        [...s].forEach((v,j)=>{const n='0123456789−'.indexOf(v);if(n>=0)g.drawImage(atlas,90*n,0,90,92,j*46-w/2-22,-46,90,92);});
        g.drawImage(atlas,990,0,90,92,w/2-18,-46,90,92);
      }
      g.restore();
    }
    function flag(p,t,at){
      const a=ease((t-at)/180);if(!a)return;
      g.save();g.globalAlpha=a;g.translate(502,-605*(1-a));
      g.drawImage(data.images.pennant,-258,0,516,625);g.drawImage(data.images.ink,-222,153,444,119);
      badge(p,0,387,.89,t-at);g.restore();
    }
    function applause(t,at,x,bottom,H){const n=clappers.length;if(!n||t<at-280)return;const u=ease((t-at+280)/280),w=(.73*(n-1)+.84)*H,h=.47*H;g.save();g.globalAlpha=u;g.translate(0,18*(1-u));g.save();g.globalAlpha*=data.params.plate;g.drawImage(data.images['cheer18_'+n],x-w/2,bottom-h,w,h);g.restore();g.beginPath();g.rect(0,0,1920,bottom);g.clip();clappers.forEach((p,i)=>{const k=clapKey(p.id),c=data.params[k];actor(k,Math.max(0,t-at),x+(i-(n-1)*.5)*.73*H,bottom+H*c.size*c.trim/c.h,H);});g.restore();}
    function paper(t,seed){
      const inks=['#ffb325','#ff6468','#fefbe7','#39acf4','#ffd945','#44c8ac'];
      for(let i=0;i<85;i++){
        const a=i*141.34+seed*51,d=(t-2020-(i%8)*63)/1000;if(d<0)continue;
        const x=(i%2?1920:0)+(i%2?-1:1)*(70+(i*147)%820)*(1-Math.exp(-d*1.6))+Math.sin(a+3*d)*40;
        let y=800-d*(790+(i*137)%530)+d*d*357;if(d>2.55)y=-100+(d-2.55)*360-(i*321%650);
        if(y<0||y>1080)continue;
        g.save();if(d<=2.55)g.globalAlpha*=clamp((2.55-d)*3);
        g.translate(x,y);g.rotate(d*3+a);g.fillStyle=inks[i%6];g.fillRect(-6,-9,12,Math.cos(a+5*d)*26);g.restore();
      }
    }
    function draw(t){const count=winners.length,has=clappers.length>0,winDuration=Math.max(...winners.map(p=>1000*data.params[winKey(p.id)].count/data.params[winKey(p.id)].fps)),at=Math.max(0,winDuration-416.66666667),clapAt=at+980,clapDuration=Math.max(0,...clappers.map(p=>1000*data.params[clapKey(p.id)].count/data.params[clapKey(p.id)].fps)),end=clapDuration?clapAt+clapDuration:Math.max(winDuration+800,at+1200);g.clearRect(0,0,1920,1080);
      if(count===1){role(winners[0],t,1245,791,1.33,694);flag(winners[0],t,at);applause(t,clapAt,502,985,366);}
      else {const w=1920/count,lean=Math.min(94,w*.14),feet=has?(count===3?666:708):807,h=has?(count===3?484:521):605,cheerH=count===2?300:248,boundary=(i,y)=>i===0||i===count?w*i:w*i+lean*(1-y/540);winners.forEach((p,i)=>{g.save();g.beginPath();g.moveTo(boundary(i,0),0);g.lineTo(boundary(i+1,0),0);g.lineTo(boundary(i+1,1080),1080);g.lineTo(boundary(i,1080),1080);g.closePath();g.clip();const x=w*(i+.5);role(p,t,x,feet,has?1.065:1.195,h);badge(p,x+(boundary(i,feet+100)-i*w)*.48,feet+105,Math.min(.77,w/645),t-at);g.restore();});for(let i=1;i<count;i++){g.save();g.lineWidth=10;g.strokeStyle='#fff9e3';g.beginPath();g.moveTo(boundary(i,0),0);const arrival=has&&count===2?ease((t-clapAt+280)/280):0,stop=1080-(1080-(1052-.47*cheerH))*arrival;g.lineTo(boundary(i,stop),stop);g.stroke();g.restore();}const a=ease((t-at)/180);if(a){g.save();g.globalAlpha=a;g.drawImage(data.images.tieTitle,620,-22+32*a,680,159);g.restore();}applause(t,clapAt,960,1052,cheerH);}
      if(t>at-500 && t<at+3150){
        g.save();g.globalAlpha=.63*(1-ease((t-at-2000)/1150));
        paper(t-at+2520,1);g.restore();
      }
      return end;
    }
    function tick(now){if(stopped||document.hidden)return;if(last!==null)elapsed+=Math.min(66,Math.max(0,now-last));last=now;const end=draw(elapsed);if(elapsed>=end){stop();done();}else raf=requestAnimationFrame(tick);}
    Promise.all([load(),...Array.from(avatars.values(),im=>im.decode().catch(()=>{}))]).then(([v])=>{if(stopped)return;data=v;document.addEventListener('visibilitychange',visibility);if(!started){started=true;window.parent.GameAudio?.effect('champion');}if(!document.hidden)raf=requestAnimationFrame(tick);}).catch(e=>{if(!stopped){stop();onError(e);}});
    return stop;
  }
  return {start};
})();
