// 题干 V1.0：以 1080P 逻辑像素计算，画布只在宿主显示时缩放。
window.StemLayout = (() => {
  const icons={'○':'circle-outline','●':'circle-solid','△':'triangle-outline','□':'square-outline','■':'square-solid','☆':'star-outline','★':'star-solid'};
  const cache=new Map(), issues=[], seen=new Set();
  const family='"WittyBird Game Sans Extended",sans-serif';
  function report(q,mode,layout,w,h,need,reason){
    const key=[q.id,mode,reason].join(':');if(seen.has(key))return;
    seen.add(key);const item={id:q.id,mode,layout,available:[w,h],need,reason};issues.push(item);console.warn('[题干复核]',item);
  }
  function image(id,images){
    const src=images?.get(id);if(!src)return null;
    if(!cache.has(src)){const im=new Image();im.src=src;cache.set(src,im);}
    return cache.get(src);
  }
  // 先分材料，再断行。未知数和标点填空不用图标代换。
  function parse(q){
    let text=q.stem||'',pic=q.pic||(q.stemImage?{assetId:q.stemImage,n:1}:null);
    const first=/^(?:请)?(?:看|观察|读)?(?:下图|下面的(?:排列|图|规律)|如下|下方)/.test(text);
    const shape=/[○●△■☆★]|图形|正方形|方块|几条边/.test(text);
    const symbol=k=>icons[k]&&(k!=='□'||shape&&!/[=＝+＋×÷]|□里填/.test(text))?'shared-'+icons[k]:null;
    const groups=[];
    const m=text.match(/^\s*([○●△□■☆★][○●△□■☆★_＿和加、｜＋－＝→+= \t　]*[○●△□■☆★_＿])([，,：:\s]+|(?=图中|去掉|分成|一共|有几))([^\n][\s\S]*)$/u);
    let seq=null;
    if(m&&symbol(m[1][0])&&/[○●△□■☆★]{2}/.test(m[1].replace(/\s/g,''))){
      seq=m[1].replace(/\s/g,'');text=m[3];
      for(const ch of seq)groups.push({id:symbol(ch),ch});
    }
    if(pic?.groups && !groups.length){
      // 同组连续，组间留白，不用“和”改变位置题的含义。
      pic.groups.forEach((row,i)=>{
        if(i)groups.push({separator:true});
        for(const id of row)groups.push({id});
      });
    }else if(pic&&!groups.length){
      for(const [i,p] of [pic,pic.b].entries())if(p){
        if(i)groups.push({ch:'和'});
        for(let k=0;k<(p.n??1);k++)groups.push({id:p.assetId});
      }
    }
    const equation=!groups.length&&text.match(/^([\d\s.+＋\-－×÷=＝□（）()＿_]+)[，,：:\n]\s*(.{5,})$/);
    if(equation&&/[=＝×÷+＋]/.test(equation[1]))text=text.slice(0,equation[1].length+1).trimEnd()+'\n'+text.slice(equation[1].length+1).trim();
    const dialogue=/^—.*\s—/.test(text);
    if(dialogue)text=text.replace(/\s+—/g,'\n—');
    return {text,groups,first,symbol,dialogue,pic,seq};
  }
  const tokens=/「[^」\n]{1,12}」|“[^”\n]{1,12}”|[（(][ 　]*[）)]|[_＿]+|[+−－-]?\d+(?:[./:：]\d+)*(?:\s*(?:千米|厘米|毫米|千克|公斤|毫升|分钟|时|分|秒|小时|元|米|克|岁|个|只|本|条|%|％|℃|°))?|[\p{Script=Latin}\p{M}]+(?:['’\-][\p{Script=Latin}\p{M}]+)*|[○●△□■☆★]+|./gu;
  function wrap(text,w,limit,width){
    const lines=[];
    for(const part of text.split(/\r?\n/)){
      if(width(part)<=w){lines.push(part);continue;}
      const a=part.match(tokens)||[],n=a.length, memo=new Map();
      function solve(i,left){
        if(i===n)return {cost:0,lines:[]};if(!left)return null;
        const key=i+':'+left;if(memo.has(key))return memo.get(key);
        let best=null,s='';
        for(let j=i;j<n;j++){
          s+=a[j];const line=s.trim(),used=width(line);if(used>w)break;
          if(!line||/^([，。？！、：；,.?!）)」”》])/.test(line)||/[(（「“《+＋×÷=＝]$/.test(line)||/^[，。？！、：；,.?!）)」”》+＋×÷=＝]/.test(a[j+1]||''))continue;
          const tail=solve(j+1,left-1);if(!tail)continue;
          const cost=tail.cost+1+(1-used/w)**2+(line.length<3?2:0)-(/[。！？?!]$/.test(line)?.55:/[，；,;：]$/.test(line)?.35:0);
          if(!best||cost<best.cost)best={cost,lines:[line,...tail.lines]};
        }
        memo.set(key,best);return best;
      }
      const result=solve(0,limit-lines.length);if(!result)return null;lines.push(...result.lines);
    }
    return lines.length<=limit?lines:null;
  }
  function create(q,mode,w,h,images,ink='#03073d'){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',q.stem||'');
    const c=canvas.getContext('2d'),{text,groups,first,symbol,dialogue,pic,seq}=parse(q);
    const layout=groups.length?(first?'上文下图':'上图下文'):'正文';
    const assets=new Map();
    for(const id of new Set([...groups.map(x=>x.id),...Array.from(text,symbol)].filter(Boolean))){
      const im=image(id,images);assets.set(id,im);
      if(!im)report(q,mode,layout,w,h,[w,h],'缺图:'+id);
      else if(im.complete&&!im.naturalWidth)report(q,mode,layout,w,h,[w,h],'解码失败:'+id);
      else if(!im.complete){im.addEventListener('load',paint,{once:true});im.addEventListener('error',()=>{report(q,mode,layout,w,h,[w,h],'解码失败:'+id);paint();},{once:true});}
    }
    if(pic&&seq&&seq.replace(/[^○●△□■☆★]/g,'').length!==pic.n+(pic.b?.n||0))report(q,mode,layout,w,h,[w,h],'图文数量冲突');
    function font(n){c.font=`700 ${n}px ${family}`;}
    function label(s,x,y){
      // 共用同一字面基线，避免混排标点与带调字母上下跳动。
      const m=c.measureText('国Ág');
      c.fillText(s,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    }
    function draw(id,ch,x,y,d){
      const im=assets.get(id);
      if(im?.naturalWidth){const scale=d/Math.max(im.naturalWidth,im.naturalHeight),a=im.naturalWidth*scale,b=im.naturalHeight*scale;c.drawImage(im,x-a/2,y-b/2,a,b);}
      else if(ch||!im||im.complete){const fallback=ch||'缺图';label(fallback,x-c.measureText(fallback).width/2,y);}
    }
    function paint(){
      c.clearRect(0,0,w,h);c.fillStyle=ink;c.textBaseline='alphabetic';c.textAlign='left';
      const rich=Array.from(text).some(symbol),max=groups.length?2:3;
      let size,lh,lines,width,run;
      for(const [n,lineH,num] of (groups.length?[[48,62,1],[42,54,2]]:[[60,78,1],[54,70,1],[48,62,2],[42,54,3]])){
        size=n;lh=lineH;font(n);
        run=(s,x,y)=>{let start=x;for(const piece of rich?s.split(/([○●△□■☆★])/u):[s]){
          if(!piece)continue;const id=symbol(piece);
          if(id){if(y!=null)draw(id,piece,x+n*.57,y,n*.96);x+=n*1.14;}
          else{if(y!=null)label(piece,x,y);x+=c.measureText(piece).width;}
        }return x-start;};
        const widths=new Map();width=s=>{if(!widths.has(s))widths.set(s,run(s,0));return widths.get(s);};
        lines=wrap(text,w,num,width);if(lines&&lines.length*lh<=h)break;
      }
      if(!lines){
        // 极长句仍按完整语义单元折行，避免整段被缩成一条小字。
        let low=w,high=Math.max(w,...text.split(/\r?\n/).map(width));
        for(let i=0;i<10;i++){
          const mid=(low+high)/2;
          if(wrap(text,mid,max,width))high=mid;else low=mid;
        }
        lines=wrap(text,high,max,width);
      }
      if(!lines){lines=text.split(/\r?\n/);report(q,mode,layout,w,h,[Math.max(...lines.map(width)),lines.length*lh],'最小档超限');}
      const tw=Math.max(...lines.map(width)),th=lines.length*lh;
      let rows=[],d=0,gap=0,bg=0;
      const count=groups.filter(g=>g.id).length;
      const itemWidth=g=>g.separator?32:g.id?d:Math.max(36,c.measureText(g.ch).width)+40;
      const rowWidth=row=>row.reduce((s,g,i)=>s+itemWidth(g)+(i?gap:0),0);
      if(groups.length){
        font(36);bg=16;gap=seq?10:16;
        const desired=seq?72:count===1?144:count<=4?112:count<=6?96:80;
        rows=[groups];d=Math.min(desired,Math.max(32,h-th-bg));
        if(rowWidth(groups)>w)gap=seq?8:12;
        while(d>64&&rowWidth(groups)>w)d--;
        if(rowWidth(groups)>w&&pic&&!pic.groups&&!pic.b&&!seq&&lines.length===1){
          const half=Math.ceil(count/2);rows=[groups.slice(0,half),groups.slice(half)];d=Math.min(d,(h-th-bg-8)/2);
        }
        while(d>32&&rows.some(row=>rowWidth(row)>w))d--;
      }
      const rw=Math.max(0,...rows.map(rowWidth)),rh=rows.length*d+(rows.length>1?8:0),total=rh+bg+th;
      const scale=Math.min(1,w/Math.max(1,tw,rw),h/total);
      if(scale<.999||lines.length>max)report(q,mode,layout,w,h,[Math.max(tw,rw),total],'容量不足');
      c.save();c.translate(w/2,h/2);c.scale(scale,scale);
      let y=-total/2+(first?th+bg:0);font(36);
      for(const row of rows){let x=-rowWidth(row)/2;for(const g of row){
        const size=itemWidth(g);
        if(!g.separator)draw(g.id,g.ch,x+size/2,y+d/2,d);
        x+=size+gap;
      }y+=d+8;}
      font(size);y=-total/2+(first?0:rh+bg);
      lines.forEach((s,i)=>run(s,-(dialogue||lines.length>=3?tw:width(s))/2,y+(i+.5)*lh));c.restore();
      canvas.dataset.size=size*scale;canvas.dataset.lines=lines.length;canvas.dataset.layout=layout;canvas.dataset.count=count;
    }
    paint();if(document.fonts&&!document.fonts.check(`700 48px ${family}`))document.fonts.load(`700 48px ${family}`).then(paint,()=>report(q,mode,layout,w,h,[w,h],'字体失败'));
    return canvas;
  }
  function mount(el,q,mode,w,h,images){const canvas=create(q,mode,w,h,images);canvas.style.cssText='display:block;width:100%;height:100%;min-width:0;min-height:0';el.replaceChildren(canvas);}
  return {create,mount,issues,parse,wrap};
})();

// 共用设计坐标。DOM 按宿主画布比例换算一次，Canvas 直接绘制。
window.AnswerLayout = (() => {
  const issues=[], seen=new Set();
  let ctx;
  const family='"WittyBird Game Sans Extended","Microsoft YaHei",sans-serif';
  function fit(values,w,h,fontFamily=family,id,mode){
    ctx ||= document.createElement('canvas').getContext('2d');
    const strings=values.map(v=>String(v??''));
    const short=strings.every(v=>v.length<=2 || /^[+−－-]?\d+(?:[./:：]\d+)*%?$/.test(v));
    function trySize(size,limit){
      ctx.font='900 '+size+'px '+fontFamily;
      const lineHeight=Math.ceil(size*1.28);
      const width=s=>ctx.measureText(s).width;
      const lines=strings.map(v=>window.StemLayout.wrap(v,w,limit,width));
      return {size,lineHeight,lines,ok:lines.every(row=>row&&row.length*lineHeight<=h)};
    }
    for(const size of short?[60,54,48,42,36]:[48,42,36]){
      const result=trySize(size,size<=42?2:1);
      if(result.ok)return result;
      if(size===36)result.lines.forEach((row,slot)=>{
        if(row&&row.length*result.lineHeight<=h)return;
        const tag=[mode,id,slot,strings[slot]].join('|');
        if(seen.has(tag))return;
        seen.add(tag);
        issues.push({mode,id,slot,value:strings[slot],available:[w,h],
          need:[ctx.measureText(strings[slot]).width,result.lineHeight],reason:'最小档需复核'});
      });
    }
    for(let size=35;size>=1;size--){
      const result=trySize(size,2);
      if(result.ok)return result;
    }
    throw new RangeError('选项无法完整排入两行');
  }
  function apply(el,plan,i,ratio=1){
    el.textContent=plan.lines[i].join('\n');
    Object.assign(el.style,{fontFamily:family,fontWeight:'900',textAlign:'center',
      whiteSpace:'pre',fontSize:plan.size/ratio+'px',lineHeight:plan.lineHeight/ratio+'px'});
  }
  function diameter(count,w,h,gap=8){
    return Math.min(h*.9,(w-gap*(count-1))/Math.max(1,count));
  }
  return {fit,apply,diameter,issues};
})();
