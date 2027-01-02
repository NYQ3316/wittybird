const railPitch=(1603-362)/capacity
function drawSlots(ctx,A){
 ctx.save()
 const fill=ctx.createLinearGradient(0,985,0,1025)
 fill.addColorStop(0,'#554940')
 fill.addColorStop(.24,'#82756a')
 fill.addColorStop(1,'#a49989')
 for(let i=0;i<capacity;i++){
  const x=362+i*railPitch+3.5
  ctx.beginPath();ctx.roundRect(x,987,railPitch-7,38,7)
  ctx.lineWidth=2;ctx.strokeStyle='#f8ead3';ctx.stroke()
  ctx.beginPath();ctx.roundRect(x,985,railPitch-7,38,7)
  ctx.fillStyle=fill;ctx.fill()
  ctx.strokeStyle='#675647';ctx.stroke()
 }
 ctx.restore()
}
function drawSpring(ctx, A, width) {
  const x = 162; // Spring emerges from the tower side.
  const y = 983;
  const sourceWidth = 176;
  const height = 44;
  const endWidth = 9;

  const plateX = 142 + Math.max(92, Math.min(176, Math.round(width)));
  const targetWidth = plateX - x;
  const middleWidth = targetWidth - endWidth * 2;

  ctx.save();
  ctx.drawImage(A.spring, 0, 0, endWidth, height, x, y, endWidth, height);
  ctx.drawImage(
    A.spring,
    endWidth,
    0,
    sourceWidth - endWidth * 2,
    height,
    x + endWidth,
    y,
    middleWidth,
    height
  );
  ctx.drawImage(
    A.spring,
    sourceWidth - endWidth,
    0,
    endWidth,
    height,
    x + targetWidth - endWidth,
    y,
    endWidth,
    height
  );

  ctx.drawImage(A.plate, plateX, y, 44, height);
  ctx.restore();

  return plateX;
}
function drawRail(ctx, A, n, kind, t) {
  ctx.save();

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ease = (v) => {
    v = clamp(v, 0, 1);
    return v * v * (3 - 2 * v);
  };
  const step = railPitch;
  const y = 983;
  const plateX = 318;
  const starX = 1594;
  const starY = 1005;
  const tileW = step;
  const draw = (img, x, yy, w, h) => {
    if (img) ctx.drawImage(img, x, yy, w, h);
  };

  n = clamp(Math.floor(Number(n) || 0), 0, (capacity-1));
  t = Math.max(0, Number(t) || 0);

  let plateShift = 0;
  let rowShift = 0;
  let newTileProgress = 0;
  let errorShake = 0;
  let dropping = false;

  if (kind === "correct") {
    plateShift = -step * ease(t / 260);
    plateShift += step*ease((t-610)/320);
    newTileProgress = ease((t - 260) / 240);
    rowShift = step * ease((t - 610) / 320);
  } else if (kind === "wrong" && n > 0) {
    errorShake = t < 480 ? Math.sin(t * 0.055) * 8 * (1 - t / 480) : 0;
    dropping = t < 1000;
  }

  drawSlots(ctx,A);drawSpring(ctx,A,176+plateShift);

  if(newTileProgress>0){
   ctx.save();ctx.beginPath();ctx.rect(140,y,320,44);ctx.clip();
   draw(A.tile,362-step+rowShift,y+44*(1-newTileProgress),step,44);ctx.restore();
  }
  for(let i=0;i<n;i++){
    let x=362+i*step+rowShift, yy=y;
    if(kind==='wrong'&&i===n-1){
      if(!dropping)continue;
      const fall=clamp((t-560)/410,0,1);
      yy+=155*fall*fall-6*ease(t/120);x+=errorShake+fall*8;
      ctx.save();ctx.translate(x+tileW/2,yy+22);ctx.rotate(errorShake*.024+.55*fall);
      draw(A.wrong,-tileW/2,-22,tileW,44);
      ctx.lineWidth=6;ctx.strokeStyle='#fff9db';ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(-10,-10);ctx.lineTo(10,10);ctx.moveTo(-10,10);ctx.lineTo(10,-10);ctx.stroke();ctx.restore();
      if(t<780){
        ctx.save();ctx.textAlign='center';ctx.font='900 60px "Microsoft YaHei", sans-serif';
        ctx.strokeStyle='#fffce6';ctx.fillStyle='#cc3220';ctx.lineWidth=9;ctx.lineJoin='round';
        ctx.globalAlpha=1-ease((t-570)/210);
        const cx=362+(n-.5)*step, top=y-20-20*ease(t/480);
        ctx.strokeText('−1',cx,top);ctx.fillText('−1',cx,top);ctx.restore()
      }
    }else draw(A.tile,x,yy,tileW,44);
  }
  const cx=n===(capacity-1) ? clamp(362+(capacity-1)*step+rowShift+27,starX,1630):starX,cy=starY;
  if (kind === "correct" && n === (capacity-1) && t >= 980) {
    const reveal = clamp((t - 980) / 960, 0, 1);



    ctx.save();
    if (A.glow) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 64, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * reveal);
      ctx.closePath();
      ctx.clip();
      draw(A.rim, cx - 51.5, cy - 50, 103, 100);
    }
    ctx.restore();

    if (t >= 1940 && A.glow) {
      ctx.save();
      ctx.globalAlpha = ease((t-1940)/200)*(1-.28*ease((t-2160)/300));
      draw(A.glow, cx - 51.5, cy - 50, 103, 100);
      ctx.restore();
    }
  }
    draw(A.star, cx - 29.5, cy - 28, 59, 56);

  ctx.restore();
}
function introRail(ctx, A, initial, t) {
  initial = Math.max(0, Math.min((capacity-1), Math.floor(Number(initial) || 0)));
  t = Math.max(0, Number(t) || 0);

  const ease = (p) => {
    p = Math.max(0, Math.min(1, p));
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  };
  const draw = (image, x, y, w, h) => {
    if (image) ctx.drawImage(image, x, y, w, h);
  };

  const tileW = railPitch;
  const tileH = 44;
  const baseY = 983;

  let starX = 1630;
  let starY = 1005;
  let starAlpha = 1;
  let springScale = 1;
  let retreat = 0;
  let steps = (capacity-1) - initial;

  if (t < 450) {
    retreat = 0;
  } else if (t < 850) {
    const p = ease((t - 450) / 400);
    retreat = p;
    starX = 1630 - 36 * p;
    starY = 1005 - 12 * Math.sin(Math.PI * p);
    springScale = 1 - 0.12 * Math.sin(Math.PI * p);
  } else {
    starX = 1594;
    starY = 1005;

    if (steps > 0) {
      const progress = Math.min(steps, ((t - 850) / 1800) * steps);
      const completed = Math.floor(progress);
      const within = progress - completed;
      retreat = 1 + completed + ease(within);
      if (progress >= steps) retreat = 1 + steps;
      if (within > 0 && progress < steps) {
        springScale = 1 - 0.12 * Math.sin(Math.PI * ease(within));
      }
    } else {
      retreat = 1;
    }
  }

  const springW = 176 * springScale;
  const plateX = 318 - (176 - springW);
  const tileStartX = 362;

  ctx.save();
  drawSlots(ctx,A);drawSpring(ctx,A,springW);

  const moving = t >= 450 ? retreat : 0;
  const tileCount = capacity;
  ctx.save();
  ctx.beginPath();
  ctx.rect(plateX + 44, baseY, 1920 - (plateX + 44), tileH);
  ctx.clip();
  for (let i = 0; i < tileCount; i++) {
    draw(A.tile, tileStartX + (i - moving) * tileW, baseY, tileW, tileH);
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = starAlpha;
  draw(A.star, starX - 29.5, starY - 28, 59, 56);
  ctx.restore();
  ctx.restore();
}
