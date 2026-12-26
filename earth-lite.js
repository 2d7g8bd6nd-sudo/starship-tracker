// Orthographic Earth in Canvas 2D for devices without a WebGL context.
(()=>{
 const rad=Math.PI/180;
 function project(lat,lon,center,tilt){
   const a=lat*rad,b=(lon-center)*rad,t=tilt*rad;
   const x=Math.cos(a)*Math.sin(b),y=Math.sin(a)*Math.cos(t)-Math.cos(a)*Math.cos(b)*Math.sin(t);
   return {x,y,z:Math.sin(a)*Math.sin(t)+Math.cos(a)*Math.cos(b)*Math.cos(t)};
 }
 function inverse(x,y,center,tilt){
   const z=Math.sqrt(Math.max(0,1-x*x-y*y)),t=tilt*rad;
   return {lat:Math.asin(Math.max(-1,Math.min(1,y*Math.cos(t)+z*Math.sin(t))))/rad,
     lon:center+Math.atan2(x,z*Math.cos(t)-y*Math.sin(t))/rad};
 }
 if(typeof module!=="undefined"){module.exports={project,inverse};return;}
 const canvas=document.getElementById("earth-lite"),ctx=canvas?.getContext("2d");
 if(!ctx)return;
 const wrap=canvas.parentElement,button=document.getElementById("earth-toggle");
 const status=document.getElementById("globe-status"),reset=document.getElementById("recenter");
 const sphere=document.createElement("canvas"),size=matchMedia("(max-width: 600px)").matches?320:480,R=size/2;
 sphere.width=sphere.height=size;
 const surface=sphere.getContext("2d"),world=document.createElement("canvas");
 world.width=world.height=512;
 const map=world.getContext("2d",{willReadFrequently:true});
 const images=[];
 let follow=true,pixels,center=-88,tilt=23,flat=false,enabled=false,dirty=true,frame,drag,latest;
 function texture(){
   const now=new Date(),day=(now-Date.UTC(now.getUTCFullYear(),0,0))/86400000;
   const declination=23.44*rad*Math.sin(2*Math.PI*(day-81)/365.2422);
   const noon=180-360*(now.getTime()%86400000)/86400000;
   const out=surface.createImageData(size,size);
   for(let j=0;j<size;j++)for(let i=0;i<size;i++){
     const x=(i+.5-R)/R,y=(R-j-.5)/R,z2=1-x*x-y*y;
     if(z2<0)continue;
     const {lat,lon}=inverse(x,y,center,tilt);
     const u=Math.floor(((lon+540)%360)/360*512);
     const v=Math.floor(256*(1-Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*rad))/Math.PI));
     const p=4*(u+512*v),k=4*(i+j*size);
     const z=Math.sqrt(z2),sun=Math.sin(lat*rad)*Math.sin(declination)+Math.cos(lat*rad)*Math.cos(declination)*Math.cos((lon-noon)*rad),light=.26+.76*Math.sqrt(Math.max(0,sun)),rim=(1-z)**3;
     // Smooth twilight and atmospheric scattering at the limb.
     const twilight=Math.exp(-Math.abs(sun)*14)*(1-z*.6);
     out.data[k]=pixels[p]*light+rim*48+twilight*46;
     out.data[k+1]=pixels[p+1]*light+rim*124+twilight*19;
     out.data[k+2]=pixels[p+2]*light+rim*193+twilight*9;
     out.data[k+3]=255;
   }
   surface.putImageData(out,0,0);dirty=false;
 }
 function draw(){
   frame=null;
   if(!enabled||flat||!pixels)return;
   if(dirty)texture();
   const w=canvas.width,h=canvas.height,r=h*.45;
   ctx.clearRect(0,0,w,h);
   ctx.shadowBlur=22;ctx.shadowColor="#4086be95";
   ctx.drawImage(sphere,w/2-r,h/2-r,2*r,2*r);ctx.shadowBlur=0;
   const point=v=>{
     const p=project(v.lat,v.lon,center,tilt);
     const altitude=Math.max(0,(v.alt||0)/(latest.profile?1:1000));
     const radius=r*(1+altitude/6371);
     if(p.z<0&&Math.hypot(p.x,p.y)*radius<r)return null;
     return [w/2+radius*p.x,h/2-radius*p.y];
   };
   const hidden=[];
   if(latest)for(const kind of ["booster","ship"]){
     const v=latest[kind];
     if(!v||latest.together&&kind==="booster")continue;
     const color=latest.together?"white":kind==="ship"?"#79f1d4":"#ffd084";
     const path=latest.profile?[...latest.profile.stack,...latest.profile[kind].slice(1)].filter(a=>a.t<latest.time):latest.trails[kind];
     ctx.beginPath();let prev;
     for(const a of [...path,v]){
       const q=point(a);
       if(q)prev?ctx.lineTo(...q):ctx.moveTo(...q);
       prev=q;
     }
     ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
     const q=point(v),name=latest.together?"Conjunto":kind==="ship"?"Ship":"Booster";
     if(!q){hidden.push(name);continue;}
     ctx.beginPath();ctx.arc(...q,6,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle="#031327";ctx.stroke();
     ctx.font="bold 17px sans-serif";ctx.textAlign="center";ctx.lineWidth=4;
     const pos=[q[0],q[1]+(kind==="ship"?-13:25)];
     ctx.strokeText(name,...pos);ctx.fillText(name,...pos);
   }
   status.textContent="Globo ligero · "+(latest?.profile?"Simulación":"GPS")+(hidden.length?" · Fuera de vista: "+hidden.join(", "):"");
 }
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 const selection=document.getElementById("focus-stage");
 function focus(){
   const a=latest?.[selection.value]||latest?.ship||latest?.booster;
   const b=selection.value==="both"?latest?.booster||a:a;
   if(!a)return;
   const lon=a.lon+((b.lon-a.lon+540)%360-180)/2,lat=(a.lat+b.lat)/2;
   if(Math.abs(lon-center)>.4||Math.abs(lat-tilt)>.4){
     center=lon;tilt=lat;dirty=true;
   }
   queue();
 }
 function display(){
   wrap.classList.toggle("lite-ready",!flat);
   button.textContent=flat?"Ver globo":"Mapa 2D";
   selection.parentElement.hidden=flat;reset.hidden=flat;
   if(flat)status.textContent="Vista 2D · longitud y latitud";
   else focus();
   queue();
 }
 button.onclick=()=>{flat=!flat;display();};
 canvas.onpointerdown=e=>{follow=false;drag={x:e.clientX,y:e.clientY,center,tilt};canvas.setPointerCapture(e.pointerId);};
 canvas.onpointermove=e=>{
   if(!drag)return;
   center=(drag.center-(e.clientX-drag.x)*.35)%360;
   tilt=Math.min(80,Math.max(-80,drag.tilt+(e.clientY-drag.y)*.35));
   dirty=true;queue();
 };
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onkeydown=e=>{
   if(!["ArrowRight","ArrowLeft","ArrowUp","ArrowDown"].includes(e.key))return;
   e.preventDefault();follow=false;center+=(e.key==="ArrowRight"?10:e.key==="ArrowLeft"?-10:0);
   tilt=Math.min(80,Math.max(-80,tilt+(e.key==="ArrowUp"?10:e.key==="ArrowDown"?-10:0)));
   dirty=true;queue();
 };
 setInterval(()=>{dirty=true;if(enabled&&!flat&&!document.hidden)draw();},60000);
 window.lightEarth={
   refocus(){if(enabled&&!flat&&pixels){follow=true;focus();}},
   update(data){
     latest=data;
     if(!enabled||flat||!pixels)return;
     // Keep the ground tracks in frame, while respecting manual rotation.
     if(follow&&data&&(selection.value!=="both"||[data.ship,data.booster].some(v=>v&&project(v.lat,v.lon,center,tilt).z<.22)))focus();
     queue();
   },
   async enable(){
     if(enabled)return;
     enabled=true;
     try{
       for(let y=0;y<2;y++)for(let x=0;x<2;x++){
         const img=new Image();img.crossOrigin="anonymous";
         img.src="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/1/"+y+"/"+x;
         images.push(img.decode().then(()=>map.drawImage(img,x*256,y*256,256,256)));
       }
       await Promise.all(images);
       pixels=map.getImageData(0,0,512,512).data;
       button.hidden=false;reset.onclick=()=>{follow=true;focus();};display();
     }catch{status.textContent="Vista 2D · Imágenes de la Tierra no disponibles";}
   }
 };
})();
