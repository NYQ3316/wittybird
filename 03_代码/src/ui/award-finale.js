/* PAGE-11 V1.8.1 冠军锦旗与并列斜切分屏。 */
const AwardFinale = (() => {
  const base = '../assets/ui/page-11/';
  const keys = ['cheer18_1','cheer18_2','cheer18_3','arena','tieTitle','stripBlue','ink','pennant','digits2','portrait1','portrait2','portrait3','portrait4','win','clap','winPipi','clapPipi','win3','clap3','win4','clap4'];
  let ready;
  const load = () => ready ||= Promise.all([
    fetch(base+'award-motion-v1.8.1.json?v=b1').then(r => {if(!r.ok)throw Error('冠军动作参数加载失败');return r.json();}),
    Promise.all(keys.map(k => new Promise((resolve,reject) => {const image=new Image();image.onload=()=>resolve([k,image]);image.onerror=()=>reject(Error('颁奖素材加载失败: '+k));image.src=base+'award-'+k+(/^(arena|win|clap)/.test(k)?'.webp':'.png')+(k==='winPipi'?'?v=b1':'');})))
  ]).then(([pack,images]) => ({params:pack.params,images:Object.fromEntries(images)})).catch(error=>{ready=null;throw error;});
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = x => {x=clamp(x);return x*x*(3-2*x);};
  function track(keys,f){if(!keys.length)return 0;const i=keys.findIndex(k=>k[0]>=f);if(i<0)return keys.at(-1)[1];if(!i)return keys[0][1];const [a,x]=keys[i-1],[b,y]=keys[i];return x+(y-x)*(f-a)/(b-a);}
  function pose(c,t){const f=Math.max(0,Math.min(c.count-1,Math.floor(t*c.fps/1000+1e-7))), progress=Math.min(c.count-1,Math.max(0,t*c.fps/1000)),span=c.air.find(([a,b])=>a<f&&b>f), ground=span?track(span.map(i=>[i,c.y[i]]),f):c.y[f],lift=Math.max(0,ground-c.y[f])*c.jump;return {f,land:c.air.reduce((v,[,end])=>Math.max(v,progress>=end?1-(progress-end)/2.7:0),0),dx:(track(c.shift,progress)-c.x[f]*c.lock)/c.h,ground:(lift+c.y[f]+1)/c.h,angle:track(c.turn,progress)*Math.PI/180};}
  // The source sprites already grow during the finale. Only the arena follows
  // that scale curve. Applying it again to the winner would double the zoom.
  const spriteScale = [0, .633, .749, .76, .645];
  const spinZoom = [[60,0],[61,.015],[62,.045],[63,.084],[64,.11],[65,.16],
    [66,.24],[67,.33],[68,.45],[69,.56],[70,.8],[71,1]];
  function camera(id, f, sole) {
    switch (id) {
      case 1: return 1 + .70 * (.55*ease((f-15)/33) + .45*ease((f-39)/26));
      case 2: return (1+.095*ease((f-21)/31)) * (1+.716*clamp((sole-398)/93));
      case 3: return 1 + .845 * (.52*ease((f-15)/38) + .48*ease((f-51)/22));
      case 4: return (1+.095*ease(f/23)+.055*ease((f-26)/29)) * (1+.63*track(spinZoom,f));
    }
  }
  function effectLayer(g, id, f, x, y, z, front) {
    if (f >= 96) return;
    g.save();
    g.translate(x,y);
    g.scale(2*z,2*z);
    drawVictoryFx(g,id,f,front);
    g.restore();
  }
  function contact(g, x, y, scale, lift) {
    g.save();
    g.translate(x,y);
    g.scale(scale*(1-lift*.39),scale);
    const shade = g.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(92,40,8,.48)');
    shade.addColorStop(1,'rgba(92,40,8,0)');
    g.globalAlpha = 1-lift*.67;
    g.scale(114,19);
    g.fillStyle = shade;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  const impacts = [null, [6,16,33,44], [10,18,26], [11,18,25,32,50,55], [30,38,44,52,58,69]];
  const waves = [13,26,32,38,44,50,56,68];
  const bursts = [0,44,54,55,69];
  function drawVictoryFx(g, id, f, front) {
    g.save();
    try {
      if (f < 0 || f >= 96) return;

        const gold = "#ffce40";
      const pale = "#fff7ca";

      const star = (x, y, r, a) => {
        g.globalAlpha = clamp(a);
        g.fillStyle = gold;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = -Math.PI / 2 + i * Math.PI / 4;
          const radius = i % 2 === 0 ? r : r * 0.28;
          const px = x + Math.cos(angle) * radius;
          const py = y + Math.sin(angle) * radius;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
      };
      const ring = (x, y, rx, ry, a, width) => {
        g.globalAlpha = clamp(a);
        g.strokeStyle = pale;
        g.lineWidth = width;
        g.beginPath();
        g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
        g.stroke();
      };
      const landing = (times) => {
        for (const start of times) {
          const d = f - start;
          if (d < 0 || d >= 12) continue;
          const p = d / 12;
          ring(0, 0, 30 + 125 * p, Math.max(0.2, (30 + 125 * p) * 0.09),
            (1 - p) * 0.72, 1.6);
        }
      };
      const confetti = (start, span, a) => {
        const p = (f - start) / span;
        if (p < 0 || p >= 1) return;
        for (let i = 0; i < 8; i++) {
          const side = i < 4 ? -1 : 1;
          const k = i % 4;
          star(side * (48 + k * 23 + p * (18 + k * 8)),
            -110 + k * 28 + p * (95 + k * 12),
            2.5 + (i % 2), a * (1 - p));
        }
      };

      if (!front) {
        landing(impacts[id]);
        confetti(bursts[id], 27, .95);
      }
      if (id === 1 && !front && f >= 42 && f < 86) {
        // Light opens behind the smile, then fades before the score hold.
        g.translate(0, -104);
        const radius = 40 + 220 * ease((f - 42) / 10);
        const light = g.createRadialGradient(0, 0, 0, 0, 0, radius);
        light.addColorStop(0, pale);
        light.addColorStop(1, 'rgba(255,234,128,0)');
        g.globalAlpha = .78 * (1 - ease((f - 61) / 25));
        g.fillStyle = light;
        for (let i = 0; i < 16; i++) {
          g.rotate(Math.PI / 8);
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(radius, -radius * .08);
          g.lineTo(radius, radius * .08);
          g.fill();
        }
      } else if (id === 2) {
        if (!front && f >= 10 && f < 54) star(0, 66, 10 + 8 * ease((f-10)/16), .97);
        if (f < 27 || f > 54) return;
        // One continuous ribbon, partitioned by depth. Pass behind the face.
        let connected = false;
        g.globalAlpha = .94;
        g.strokeStyle = pale;
        g.lineWidth = 3.4;
        g.beginPath();
        for (let j = 0; j < 40; j++) {
          const q = Math.max(0, (f - 34 + 7*j/39) / 27);
          const angle = q * Math.PI * 4 - Math.PI / 2;
          const x = Math.cos(angle) * 130;
          const y = 66 - 170*q - 20*(1 + Math.sin(angle));
          if ((Math.sin(angle) < 0 && y > -70) !== front) {
            connected = false;
            continue;
          }
          if (connected) g.lineTo(x, y);
          else g.moveTo(x, y);
          connected = true;
          if (j === 39) {
            g.stroke();
            star(x, y, 9, .98);
            return;
          }
        }
        g.stroke();
      } else if (id === 3 && front) {
        if (f >= 37 && f <= 57) {
          for (let j = 6; j >= 0; j--) {
            const p = (f - 37 - j * .44) / 18;
            if (p < 0 || p > 1) continue;
            const x = -55 + 31 * p - 90 * Math.sin(Math.PI * p);
            const y = -30 - 125 * p - 60 * Math.sin(Math.PI * p);
            star(x, y, j ? 5-j*.5 : 13, 1 - j/8);
          }
        }
        if (f >= 53 && f < 60) star(-24, -155, 11, Math.sin(Math.PI*(f-53)/7));
      } else if (id === 4 && !front) {
        for (let i = 0; i < waves.length; i++) {
          const d = f - waves[i];
          if (d < 0 || d >= 16) continue;
          const p = d / 16;
          const spread = 17 * Math.PI / 180;
          g.globalAlpha = (1-p) * .94;
          g.strokeStyle = i === 7 ? pale : '#b6ffed';
          g.lineWidth = 3;
          for (const center of [0, Math.PI]) {
            if (i >= 2 && i < 7 && Boolean(i % 2) !== (center === 0)) continue;
            for (let edge = 0; edge < 2; edge++) {
              g.beginPath();
              g.arc(0, -120, 78 + 102*p + 12*edge, center-spread, center+spread);
              g.stroke();
            }
          }
        }
      }
    } finally {
      g.restore();
    }
  }
  function start(canvas,state,reels,cache,done,onError){
    let stopped=false,raf=0,last=null,elapsed=0,started=false;const g=canvas.getContext('2d');g.imageSmoothingQuality='high';
    const winners=[...state.winners].sort((a,b)=>a.id-b.id),clappers=state.clappers, winKey=id=>id===2?'winPipi':id>=3?'win'+id:'win',clapKey=id=>id===2?'clapPipi':id>=3?'clap'+id:'clap';
    const avatars=new Map();for(const p of winners){if(typeof p.cameraAvatar==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.cameraAvatar)){const im=new Image();im.src=p.cameraAvatar;avatars.set(p.id,im);}}
    const visibility=()=>{cancelAnimationFrame(raf);last=null;if(!document.hidden&&!stopped)raf=requestAnimationFrame(tick);};
    function stop(){stopped=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);}
    let data;
    function actor(k,t,x,y,h){const c=data.params[k],q=pose(c,t),height=h*c.size,width=height*c.w/c.h,xx=x+c.offsetX*h/700+q.dx*height,yy=y+c.offsetY*h/700;g.drawImage(data.images[k],q.f%c.cols*c.w,Math.floor(q.f/c.cols)*c.h,c.w,c.h,xx-width/2,yy-height*q.ground,width,height);}
    function role(p, t, center, feet, maxHeight) {
      const key = winKey(p.id), c = data.params[key], q = pose(c,t);
      const f = t*c.fps/1000;
      const zoom = camera(p.id, f, c.y[q.f]);
      const single = winners.length === 1;
      // Allow room for the live pennant on the left. In a tie the lane
      // bounds and score badges remain fixed while the stage advances.
      const pan = ease((zoom-1)/.88);
      const x = single ? 960 + (clappers.length === 3 ? 340 : 225)*pan : center;
      const y = single ? 681 + 198*pan : feet;
      const z = single ? zoom : (feet < 740 ? 1.07 : 1.20) + (zoom-1)*.55;
      g.drawImage(data.images.arena, x-960*z, y-681*z, 1920*z, 1080*z);

      const scale = Math.min(2*spriteScale[p.id], maxHeight/c.h);
      const lift = clamp((q.ground*c.h-c.y[q.f]-1)/80);
      const support = p.id===3 ? 40*ease((f-36)/3)*(1-ease((f-48)/3)) : 0;
      contact(g, x+support, y, z, lift);
      const fxScale = single ? z : Math.min(z,maxHeight/430);
      effectLayer(g,p.id,f,x,y,fxScale,false);
      g.drawImage(data.images[key], q.f%c.cols*c.w, Math.floor(q.f/c.cols)*c.h, c.w,c.h,
        x+(q.dx*c.h-c.w/2)*scale, y-q.ground*c.h*scale, c.w*scale,c.h*scale);
      effectLayer(g,p.id,f,x,y,fxScale,true);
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
      g.save();g.globalAlpha=a;g.translate(322,-510*(1-a));g.scale(.79,.79);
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
      if(count===1){
        role(winners[0],t,960,681,800);
        applause(t,clapAt,313,985,248);
      }
      else {const w=1920/count,lean=Math.min(94,w*.14),feet=has?(count===3?666:708):807,h=has?(count===3?484:521):605,cheerH=count===2?300:248,boundary=(i,y)=>i===0||i===count?w*i:w*i+lean*(1-y/540);winners.forEach((p,i)=>{g.save();g.beginPath();g.moveTo(boundary(i,0),0);g.lineTo(boundary(i+1,0),0);g.lineTo(boundary(i+1,1080),1080);g.lineTo(boundary(i,1080),1080);g.closePath();g.clip();const x=w*(i+.5);role(p,t,x,feet,h);badge(p,x+(boundary(i,feet+100)-i*w)*.48,feet+105,Math.min(.77,w/645),t-at);g.restore();});for(let i=1;i<count;i++){g.save();g.lineWidth=10;g.strokeStyle='#fff9e3';g.beginPath();g.moveTo(boundary(i,0),0);const arrival=has&&count===2?ease((t-clapAt+280)/280):0,stop=1080-(1080-(1052-.47*cheerH))*arrival;g.lineTo(boundary(i,stop),stop);g.stroke();g.restore();}const a=ease((t-at)/180);if(a){g.save();g.globalAlpha=a;g.drawImage(data.images.tieTitle,620,-22+32*a,680,159);g.restore();}applause(t,clapAt,960,1052,cheerH);}
      if(t>at-500 && t<at+3150){
        g.save();g.globalAlpha=.63*(1-ease((t-at-2000)/1150));
        paper(t-at+2520,1);g.restore();
      }
      if (count===1) flag(winners[0],t,at);
      return end;
    }
    function tick(now){if(stopped||document.hidden)return;if(last!==null)elapsed+=Math.min(66,Math.max(0,now-last));last=now;const end=draw(elapsed);if(elapsed>=end){stop();done();}else raf=requestAnimationFrame(tick);}
    Promise.all([load(),...Array.from(avatars.values(),im=>im.decode().catch(()=>{}))]).then(([v])=>{if(stopped)return;data=v;document.addEventListener('visibilitychange',visibility);if(!started){started=true;window.parent.GameAudio?.effect('champion');}if(!document.hidden)raf=requestAnimationFrame(tick);}).catch(e=>{if(!stopped){stop();onError(e);}});
    return stop;
  }
  return {start};
})();
