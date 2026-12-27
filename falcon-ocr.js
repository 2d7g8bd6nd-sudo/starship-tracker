// Fixed-field OCR. Bright numeric text on a dark background, no external model.
function makeReader() {
  const box=document.createElement("canvas"), ctx=box.getContext("2d",{willReadFrequently:true});
  const templates=[];
  function split(src,x,y,w,h,threshold) {
    box.width=w; box.height=h;
    ctx.drawImage(src,x,y,w,h,0,0,w,h);
    const p=ctx.getImageData(0,0,w,h).data, mask=new Uint8Array(w*h), cols=new Uint16Array(w);
    for(let i=0;i<w*h;i++){
      if(Math.min(p[4*i],p[4*i+1],p[4*i+2])>=threshold){mask[i]=1;cols[i%w]++}
    }
    const parts=[];
    for(let i=0;i<w;i++){
      if(!cols[i])continue;
      let a=i,top=h,bottom=-1,size=0;
      while(i<w&&cols[i]){
        for(let j=0;j<h;j++)if(mask[j*w+i]){
          top=Math.min(top,j);bottom=Math.max(bottom,j);size++;
        }
        i++;
      }
      if(size<3)continue;
      const W=i-a,H=bottom-top+1,bits=[];
      for(let v=0;v<24;v++)for(let u=0;u<16;u++){
        bits.push(mask[(top+Math.floor((v+.5)*H/24))*w+a+Math.floor((u+.5)*W/16)]);
      }
      parts.push({bits,aspect:W/H,H,W,top,a,end:i});
      if(parts.length>7)return [];
    }
    return parts;
  }
  const glyph=document.createElement("canvas");glyph.width=90;glyph.height=80;
  const g=glyph.getContext("2d");
  for(const font of ["Arial","system-ui","monospace","Verdana","Trebuchet MS"]){
    for(const weight of [400,600])for(const size of [25,41]){
      g.font=weight+" "+size+"px "+font;
      for(let n=0;n<10;n++){
        g.fillStyle="#000";g.fillRect(0,0,90,80);
        g.fillStyle="#fff";g.fillText(String(n),8,60);
        const [part]=split(glyph,0,0,90,80,150);
        if(part)templates.push({...part,n});
      }
    }
  }
  function classify(part){
    const costs=Array(10).fill(1);
    for(const t of templates){
      let diff=0;
      for(let k=0;k<384;k++)diff+=part.bits[k]^t.bits[k];
      const cost=diff/384+.14*Math.abs(part.aspect-t.aspect);
      costs[t.n]=Math.min(costs[t.n],cost);
    }
    const best=Math.min(...costs),n=costs.indexOf(best);
    costs[n]=1;
    return {n,best,margin:Math.min(...costs)-best};
  }
  const pass=(src,rect,threshold)=>{
    if(!rect)return null;
    const [x,y,w,h]=rect.map((a,i)=>Math.round(a*(i%2?src.height:src.width)));
    if(w<4||h<8||w>src.width*.5||h>src.height*.4)return null;
    const parts=split(src,x,y,w,h,threshold);
    const height=Math.max(...parts.map(p=>p.H));
    if(height<8||height<h*.3)return null;
    let str="",score=1;
    for(const p of parts){
      if(p.a===0||p.end===w||!p.top||p.top+p.H===h)return null;
      if(p.H<height*.36&&p.W<height*.36&&p.top>h*.5){str+=".";continue}
      if(p.H<height*.7||p.aspect<.17||p.aspect>1.08)return null;
      const c=classify(p);
      if(c.best>.235||c.margin<.012)return null;
      str+=c.n;score=Math.min(score,1-c.best);
    }
    if(!/^(0|[1-9]\d{0,4})(\.\d{1,2})?$/.test(str))return null;
    return {value:Number(str),match:Math.round(100*score)};
  };
  // Vary brightness to recover fine strokes, reject contradictory candidates.
  return (src,rect,threshold=165)=>{
    if(!rect)return null;
    let best=null;
    for(const delta of [0,-25,15,-45,35,-65]){
      const hit=pass(src,rect,Math.max(75,Math.min(245,threshold+delta)));
      if(!hit)continue;
      if(best&&hit.value!==best.value)return null;
      if(!best||best.match<hit.match)best=hit;
    }
    return best;
  };
}
