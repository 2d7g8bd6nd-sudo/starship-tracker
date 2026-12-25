// Orthographic solid meshes in metres. Software depth buffer for offline use without WebGL.
(()=>{
 const tau=2*Math.PI,C=Math.cos,S=Math.sin;
 function model(v,view,h,b){
   const mesh=[],stack=view==="stack",base=stack?b:0;
   function quad(a,b,c,d,material,angle,gain=1){
     mesh.push({points:[a,b,c,d],material,angle,gain});
   }
   function shell(profile,material,n=48,x=0,z=0){
     for(let i=1;i<profile.length;i++){
       const [y0,r0]=profile[i-1],[y1,r1]=profile[i];
       const point=(a,r,y)=>[x+r*S(a),y,z+r*C(a)];
       for(let j=0;j<n;j++){
         const a=j*tau/n,t=(j+1)*tau/n,mid=(a+t)/2;
         if(view==="tanks"&&material==="skin"&&C(mid)>.14)continue;
         const mat=material==="skin"?(C(mid)<-.12?"tile":"steel"):material;
         quad(point(a,r0,y0),point(t,r0,y0),point(t,r1,y1),point(a,r1,y1),mat,mid,1-.16*Math.min(1,Math.abs(r1-r0)/(Math.abs(y1-y0)+.01)));
       }
     }
   }
   function panel(angle,outline,thickness,mat){
     const face=d=>outline.map(([r,y])=>[r*S(angle)+d*C(angle),y+base,r*C(angle)-d*S(angle)]);
     const f=face(thickness),g=face(-thickness);
     quad(...f,mat,angle+Math.PI/2);quad(...g,mat,angle-Math.PI/2);
     for(let i=0;i<4;i++){const j=(i+1)%4;quad(f[i],g[i],g[j],f[j],"rim",angle);}
   }
   if(view==="engine"){
     const vacuum=v===4, radius=vacuum?1.12:.65;
     shell([[0,radius],[.17,radius*.98],[.55,radius*.87],[1.04,radius*.52],[1.26,.17],[1.6,.24],[1.74,.22]],"nozzle");
     shell([[0,radius],[0,radius-.045]],"edge");
     shell([[0,radius-.045],[.55,.8*radius],[1.22,.13],[1.24,0]],"dark");
     for(const [y,r] of [[.06,radius],[.18,radius*.98],[1.34,.193],[1.57,.246],[1.72,.24],[2.65,.45]])
       shell([[y,r+.012],[y+.033,r+.012]],"edge");
     shell([[1.74,.22],[1.83,.38],[2.45,.38],[2.62,.31],[2.65,.49],[2.74,.49],[2.74,0]],"steel");
     for(const side of [-1,1]){
       shell([[1.7,.1],[1.88,.18],[2.04,.21],[2.29,.21],[2.52,.11],[2.73,.11],[2.75,0]],"rim",24,side*.37,0);
       shell([[2.03,.22],[2.09,.22]],"edge",24,side*.37,0);
     }
     const pipes=[0,19,11,4,5][v];
     for(let i=0;i<pipes;i++){
       const a=tau*i/pipes,r=.43+.075*C(i*3),x=r*S(a),z=r*C(a);
       shell([[1.37+.25*S(i),.022],[1.55,.038],[2.26+.2*C(i),.038],[2.47+.15*C(i),.022]],i%3?"steel":"copper",10,x,z);
     }
     return mesh;
   }
   if(view==="tanks"){
     const split=h*.39;
     for(const [low,high,material] of [[3,split,"oxygen"],[split,h-18,"fuel"]])
       shell([[low,0],[low+.45,2.7],[low+1.7,4.14],[high-1.6,4.14],[high-.44,2.7],[high,0]],material);
   }
   const profile=[[base+.35,4.5],[base+h-16,4.5]];
   for(let i=1;i<=16;i++)profile.push([base+h-16+i,4.5*(1-(i/16)**2.1)**.69]);
   shell(profile,"skin");
   shell([[base+.35,4.51],[base+.6,4.51]],"rim");
   shell([[base+2.7,0],[base+2.7,4.51]],"dark");
   for(const side of [-1,1]){
     const a=side*Math.PI/2;
     panel(a,[[4.15,1],[8.65,1.35],[8.45,7],[4.15,15]],.18,"fin");
     panel(a,[[4.27,1],[4.83,1],[4.83,14.4],[4.27,15]],.34,"rim");
     const fa=a*(v===1?1:.78);
     panel(fa,v===1?[[4,h-16],[7.35,h-15],[7.15,h-12],[2.5,h-5]]:
       [[3.65,h-13.2],[6.35,h-12.6],[6.2,h-10],[2.3,h-4.9]],.16,"fin");
     panel(fa,[[4,h-14],[4.6,h-14],[3.1,h-5.7],[2.5,h-5.5]],.22,"rim");
     panel(a*.82,[[4.48,3],[4.61,3],[4.61,h-17],[4.48,h-17]],.12,"rim");
   }
   // Payload door and surrounding frame on the steel side.
   panel(0,[[4.45,h-18],[4.57,h-18],[4.57,h-16.8],[4.45,h-16.8]],1.5,"dark");
   quad([-1.52,base+h-18,4.58],[1.52,base+h-18,4.58],[1.52,base+h-16.8,4.58],[-1.52,base+h-16.8,4.58],"dark",0);
   function bell(a,offset,r,y,n){
     const x=offset*S(a),z=offset*C(a);
     shell([[y,r],[y+.2,r*.98],[y+1.25,r*.65],[y+2,r*.28],[y+2.8,r*.32]],"nozzle",n,x,z);
     shell([[y,r],[y,r*.9]],"edge",n,x,z);
     shell([[y,r*.9],[y+1.5,r*.36],[y+1.6,0]],"dark",n,x,z);
   }
   for(let i=0;i<3;i++){
     bell(tau*i/3,2.88,1.15,base,24);
     bell(tau*(i+.5)/3,1.07,.65,base+.25,20);
   }
   if(stack){
     const firstBoosterFace=mesh.length;
     shell([[1.7,4.5],[b-2.2,4.5]],"steel");
     shell([[b-2.2,4.5],[b+.35,4.5]],"dark");
     for(let i=0;i<30;i++)shellStrip(i);
     function shellStrip(i){
       const p=(a,y)=>[4.54*S(a),y,4.54*C(a)];
       const a=tau*i/30;
       quad(p(a,b-2.2),p(a+.075,b-2.2),p(a+.075,b+.35),p(a,b+.35),"steel",a);
     }
     const fins=v===3?3:4;
     for(let i=0;i<fins;i++){
       const a=tau*i/fins+.5, end=v===3?7.68:7, wd=v===3?.86:.7;
       const p=(r,d,y)=>[r*S(a)+d*C(a),y,r*C(a)-d*S(a)];
       quad(p(4,-wd,b-4),p(end,-wd,b-4),p(end,wd,b-4),p(4,wd,b-4),"dark",a);
       quad(p(4,-wd,b-4),p(end,-wd,b-4),p(end,-wd,b-3.1),p(4,-wd,b-3.1),"rim",a);
     }
     for(const [count,r] of [[3,.78],[10,2.1],[20,3.8]])
       for(let i=0;i<count;i++)bell(i*tau/count,r,.56,0,8);
     for(let j=firstBoosterFace;j<mesh.length;j++)mesh[j].booster=true;
   }
   return mesh;
 }
 function draw(canvas,models,view,yaw,pitch,zoom,framing=0,offscreen=false){
   const ratio=Math.min(2,Math.max(1.35,window.devicePixelRatio||1));
   const w=offscreen?canvas.width:Math.round(canvas.clientWidth*ratio),h=offscreen?canvas.height:Math.round(canvas.clientHeight*ratio);
   if(!w||!h)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   const ctx=canvas.getContext("2d"),im=ctx.createImageData(w,h),pixels=im.data;
   const depth=new Float32Array(w*h).fill(-Infinity);
   const slice=w/models.length,stack=view==="stack",bottom=view==="base";
   const config=models[0]||{},extent=config.extent||(stack?124.4:52.1);
   const scale=Math.min(slice/(config.width||19.5),h/(config.height||(bottom?19:extent+6)))*zoom;
   const shift=framing*Math.max(0,(extent*Math.abs(C(pitch))+18*Math.abs(S(pitch)))*scale-h+24)/2;
   const ca=C(yaw),sa=S(yaw),cp=C(pitch),sp=S(pitch);
   let left,right;
   function triangle(a,b,c,color,skin,tint){
     const x0=Math.max(left,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(right,Math.ceil(Math.max(a[0],b[0],c[0])));
     const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));
     const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-cx*by;
     if(Math.abs(det)<.00001)return;
     for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
       const dx=x+.5-a[0],dy=y+.5-a[1],u=(dx*cy-dy*cx)/det,v=(dy*bx-dx*by)/det;
       if(u<-.00001||v<-.00001||u+v>1.00001)continue;
       const k=y*w+x,z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
       if(z<=depth[k])continue;
       depth[k]=z;
       let light=color;
       if(skin){
         const m=a[3]+u*(b[3]-a[3])+v*(c[3]-a[3]);
         if(skin===1){
           const seam=(m/1.82)%1;
           light*=seam<.045?.56:seam<.105?1.14:.96+.04*seam;
         }else if(scale>7){
           const row=Math.floor(m*3);
           light*=((x/scale*2.7+(row%2)*.5)%1<.1||m*3-row<.12)?.7:1;
         }
       }
       pixels[k*4]=light*tint[0];pixels[k*4+1]=light*tint[1];pixels[k*4+2]=light*tint[2]+6;pixels[k*4+3]=255;
     }
   }
   models.forEach(({mesh},i)=>{
     left=Math.round(i*slice);right=Math.round((i+1)*slice);
     function transform([x,y,z]){
       const d=z*ca-x*sa,t=y-extent/2;
       return [slice*(i+.5)+(x*ca+z*sa)*scale,h/2+shift-(t*cp-d*sp)*scale,d*cp+t*sp,y];
     }
     for(const f of mesh){
       const angle=f.angle+yaw,l=Math.max(0,C(angle+.65)),spec=l**14;
       const steel=67+88*l+96*spec+70*Math.max(0,C(angle-1.13))**22;
       const mat=f.material;
       const light=({oxygen:steel+32,fuel:steel+32,copper:steel+16,steel,tile:28+24*l,fin:55+98*l,rim:steel*.69,nozzle:steel*.62,dark:14+11*l,edge:211})[mat]*f.gain;
       const points=f.points.map(transform),skin=mat==="steel"?1:mat==="tile"?2:0;
       const tint=mat==="oxygen"?[.21,.64,1.18]:mat==="fuel"?[.22,1.12,.8]:mat==="copper"?[1.2,.69,.34]:[.9,.97,1];
       triangle(points[0],points[1],points[2],light,skin,tint);
       triangle(points[2],points[3],points[0],light,skin,tint);
     }
   });
   ctx.putImageData(im,0,0);
 }
 window.ShipModel={model,draw};
})();
