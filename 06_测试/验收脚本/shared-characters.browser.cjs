const assert=require('node:assert/strict');
module.exports=async function verifyShared(page){
  const result=await page.evaluate(async()=>{
    await BirdSequences.loadIdle(4);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const reports=[];
    for(const [i,count] of [26,24,34,26].entries()){
      let sampled=0;
      for(let n=0;n<count*2;n++){
        const url=new URL(BirdSequences.path('idle',n%count,i),document.baseURI).href;
        const image=BirdSequences.frame('idle',(n+.25)*1000/24,true,i);
        if(image.src!==url || !image.complete || image.naturalWidth!==256 || image.naturalHeight!==256)
          throw Error('待机帧地址或尺寸异常 '+url);
        ctx.clearRect(0,0,256,256);
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,256,256).data;
        let x0=256,y0=256,x1=-1,y1=-1;
        for(let y=0;y<256;y++) for(let x=0;x<256;x++){
          if(pixels[(256*y+x)*4+3]<128)continue;
          x0=Math.min(x0,x);x1=Math.max(x1,x);
          y0=Math.min(y0,y);y1=Math.max(y1,y);
        }
        if(x1<=x0||y1<=y0)throw Error('空帧 '+url);
        sampled++;
      }
      reports.push(sampled);
    }
    return reports;
  });
  assert.deepEqual(result,[52,48,68,52]);
  return result;
};
