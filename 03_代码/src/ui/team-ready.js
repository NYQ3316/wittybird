// PAGE-05 V1.5. Lobby owns recognition and the all-ready recheck.
function mountTeamReady(host,count=4){
 const spec={"headings":[{"v":"组队竞答","owner":"玩法","x":101,"y":72,"w":245,"h":58,"size":48,"level":"H2","color":"#122670","max":4,"shadow":"none","left":true},{"v":"体感准备","owner":"页标题","x":101,"y":146,"w":500,"h":90,"size":72,"level":"H1","color":"#102959","max":6,"shadow":"none","left":true},{"v":"红队","x":495,"y":264,"w":180,"h":60,"size":48,"level":"H2","color":"#fffef7","shadow":"0 2px 4px #ae2e3f","left":false},{"v":"蓝队","x":1425,"y":264,"w":180,"h":60,"size":48,"level":"H2","color":"#fffef7","shadow":"0 2px 4px #16499a","left":false}],"frames":[["组队双人取景框｜红队",117,172],["组队双人取景框｜蓝队",1047,172]],"vs":{"center":[960,571],"glyphs":["V","S"],"classes":["red","blue"],"durationMs":440,"css":"\n#stage .duel{position:absolute;width:0;height:0;isolation:isolate;transform:rotate(-7deg) scale(1.74);transform-origin:0 0;filter:drop-shadow(0 2px 1.4px #1838534a)}\n#stage .duel span{position:absolute;display:block;font-size:72px;line-height:1;letter-spacing:0;paint-order:stroke fill;-webkit-text-stroke:1.2px currentColor}\n#stage .duel .red{left:-22px;top:0;color:#fa5144;transform:translate(-50%,-55%) skewX(-10deg) rotate(4deg)}\n#stage .duel .blue{left:21px;top:2px;color:#168ce6;transform:translate(-50%,-55%) skewX(-9deg) rotate(-4deg)}\n#stage .duel span::before,#stage .duel span::after{position:absolute;inset:0;content:attr(data-glyph);pointer-events:none}\n#stage .duel span::before{z-index:-2;-webkit-text-stroke:9px #fffdf3;color:#fffdf3;text-shadow:0 4px 0 #fffdf3}\n#stage .duel span::after{z-index:-1;transform:translateY(3.8px);-webkit-text-stroke:1.2px currentColor}\n#stage .duel .red::after{color:#b7253e}#stage .duel .blue::after{color:#174aab}\n#stage .duel .red{--from:-12px;--press:2px;--tilt:-12deg}\n#stage .duel .blue{--from:12px;--press:-2px;--tilt:12deg}\n@media(prefers-reduced-motion:no-preference){\n #stage .strike span{animation:collide 440ms cubic-bezier(.2,.7,.28,1) both}\n #stage .strike{animation:recoil 440ms ease-out both}\n}\n@keyframes collide{\n 0%{translate:var(--from) 0;rotate:var(--tilt);scale:.78;opacity:0}\n 14%{translate:var(--from) 0;rotate:var(--tilt);scale:.84;opacity:1}\n 42%{translate:var(--press) 0;rotate:0deg;scale:1}\n 66%{translate:calc(var(--from) * .2) 0;rotate:calc(var(--tilt) * .22);scale:1}\n 100%{translate:0 0;rotate:0deg;scale:1}\n}\n@keyframes recoil{0%,35%,100%{scale:1}43%{scale:.96 1.13}65%{scale:1.04 .97}}\n","trigger":"初次入场一次；不跟随席位重播。外层 .duel.strike，字层 span.red / span.blue，data-glyph 同字面。"},"centerX":[322,668,1252,1598],"statusStyles":[{"v":"请入场","y":928,"w":260,"h":70,"size":36,"level":"B","color":"#1D4986","max":5,"shadow":"0 1px 5px #FFFFFF","left":false},{"v":"站位识别中","y":928,"w":260,"h":70,"size":36,"level":"B","color":"#1D4986","max":5,"shadow":"0 1px 5px #FFFFFF","left":false},{"v":"请举手","y":928,"w":260,"h":70,"size":36,"level":"B","color":"#1D4986","max":5,"shadow":"0 1px 5px #FFFFFF","left":false},{"v":"保持举手","y":928,"w":260,"h":70,"size":36,"level":"B","color":"#1D4986","max":5,"shadow":"0 1px 5px #FFFFFF","left":false},{"v":"已准备","y":928,"w":124,"h":70,"size":36,"level":"B","color":"#1D4986","max":5,"shadow":"0 1px 5px #FFFFFF","left":false},{"v":"已取消","y":928,"w":260,"h":70,"size":36,"level":"B","color":"#1D4986","max":5,"shadow":"0 1px 5px #FFFFFF","left":false}],"hints":[["guide-remote-up",117,995,{"opacity":0.96,"filter":"drop-shadow(0 1px 1.4px #12374a66)","line":"#316591","fill":"#FFFFFF"},{"v":"按上键可更换角色","owner":"操作提示","x":289,"y":1018,"w":244,"h":52,"size":30,"level":"S","color":"#FFFFFF","max":8,"shadow":"0 2px 5px #12374AF2, 0 0 4px #12374AF2","left":false}],["guide-reject",1559,995,{"opacity":0.96,"filter":"drop-shadow(0 1px 1.4px #12374a66)","line":"#316591","fill":"#FFFFFF"},{"v":"抱臂取消准备","owner":"操作提示","x":1695,"y":1018,"w":184,"h":52,"size":30,"level":"S","color":"#FFFFFF","max":6,"shadow":"0 2px 5px #12374AF2, 0 0 4px #12374AF2","left":false}]],"imageSize":{"campus":[1920,1080],"empty":[288,512],"blue":[185,199],"green":[185,199],"check":[288,70],"guide-remote-up":[46,46],"guide-reject":[31,46],"pair0":[756,842],"pair1":[756,842],"av0":[116,116],"ready0":[104,219],"av1":[116,116],"ready1":[108,215],"av2":[116,116],"ready2":[108,212],"av3":[116,116],"ready3":[130,189]},"avatarY":247,"cameraY":375,"maskY":688,"actorBottom":879,"checkY":893,"statusY":928};
 const art={"campus":"assets/team/05/场景与取景框/campus.png","empty":"assets/ui/page-05/empty.png","blue":"assets/ui/page-05/blue.png","green":"assets/ui/page-05/green.png","check":"assets/ui/page-05/check.png","guide-remote-up":"assets/ui/lobby-v11/guide-remote-up.png","guide-reject":"assets/ui/lobby-v11/guide-reject.png","pair0":"assets/ui/lobby-v11/team-red.png","pair1":"assets/ui/lobby-v11/team-blue.png","av0":"assets/ui/page-05/av0.png","ready0":"assets/ui/page-05/role0.png","av1":"assets/ui/page-05/av1.png","ready1":"assets/ui/page-05/role1.png","av2":"assets/ui/page-05/congcong-a2.png","ready2":"assets/ui/page-05/role2.png","av3":"assets/ui/page-05/av3.png","ready3":"assets/ui/page-05/role3.png"};
if (count === 2) {
  spec.centerX = [690, 1230];
  spec.frames.forEach((frame, i) => {
    frame[1] = i === 0 ? 485 : 1025;
    frame[2] = 172;
  });
  spec.headings[2].x = 690;
  spec.headings[2].y = 150;
  spec.headings[3].x = 1230;
  spec.headings[3].y = 150;
  spec.avatarY = 246;
  spec.cameraY = 374;
  spec.actorBottom = 878;
  spec.checkY = 892;
  spec.statusY = 927;
  art.pair0 = "assets/team/dual/ready0.png";
  art.pair1 = "assets/team/dual/ready1.png";
  spec.ranges = [[0.325, 0.45], [0.55, 0.675]];
}
 const stage=document.createElement('div'),px=x=>x+'px';
 stage.className='team05';host.replaceChildren(stage);
function add(parent,tag,cls='',x=0,y=0){const el=document.createElement(tag);el.className=cls;Object.assign(el.style,{left:px(x),top:px(y)});parent.append(el);return el}
function image(parent,key,x,y,cls=''){const el=add(parent,'img',cls,x,y);el.alt='';el.src=art[key];return el}
function label(parent,t){const el=add(parent,'span',t.left?'label left':'label',t.x,t.y);el.textContent=t.v;Object.assign(el.style,{width:px(t.w),lineHeight:px(t.h),fontSize:px(t.size),color:t.color,textShadow:t.shadow});return el}
image(stage,'campus',0,0);spec.headings.slice(0,2).forEach(t=>label(stage,t));
const sides=spec.frames.map(([,x,y],j)=>{const el=add(stage,'div','side');image(el,'pair'+j,x,y);label(el,spec.headings[2+j]);return el});
const mark=add(stage,'div','duel strike',...spec.vs.center);spec.vs.glyphs.forEach((g,i)=>{const el=add(mark,'span',spec.vs.classes[i]);el.dataset.glyph=el.textContent=g;el.style.left=el.style.top=''});

 spec.centerX.forEach((x,i)=>{
   const parent=sides[Math.floor(i/(count/2))];
   image(parent,'av'+i,x-58,spec.avatarY);
   image(parent,'empty',x-144,spec.cameraY,'camera');
   const seat=add(parent,'button','seat',x-144,spec.cameraY);
   if(spec.ranges)seat.dataset.range=spec.ranges[i].join(',');
   seat.type='button';seat.dataset.action='ready';seat.dataset.index=i;
   const pic=(key,left,y,cls)=>image(seat,key,left,y-spec.cameraY,cls);
   const wing=add(seat,'i','wing',144-280*180/349,876-spec.cameraY-528*180/349);
   wing.style.width=wing.style.height=px(560*180/349);
   const update=window.A2Gesture.mount(wing);
   let state,frame;
   seat.setReadyGesture=next=>{
     if(next===state)return;
     state=next;cancelAnimationFrame(frame);
     if(next!=='recognizing'){update(false,0);return;}
     const start=performance.now();
     function tick(now){
       if(!seat.isConnected)return;
       const p=Math.min(1,(now-start)/1180);
       update(true,p);
       if(p<1)frame=requestAnimationFrame(tick);
     }
     tick(start);
   };
   const [width,height]=spec.imageSize['ready'+i];
   pic('ready'+i,144-width/2,spec.actorBottom-height,'done role');
   art['away'+i]='assets/team/dual/away'+i+'.png';
   pic('away'+i,79,spec.actorBottom-219,'away');
   pic('check',0,spec.checkY,'done');
   const status=label(seat,{...spec.statusStyles[0],x:144,y:spec.statusY-spec.cameraY});
   status.dataset.readyState='';
 });
for(const [k,x,y,style,t] of spec.hints){const icon=image(stage,k,x,y);icon.style.opacity=String(style.opacity);icon.style.filter=style.filter;label(stage,t)}
}
