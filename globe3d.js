/* Real 3D Earth and Starship position layer.
   GPS points are measured feed samples; the fallback flight profile remains explicitly simulated. */
(() => {
  "use strict";
  const host=document.getElementById("cesium-globe");
  if(!host)return;
  const status=document.getElementById("globe-status");
  const wrap=host.closest(".cesium-globe-wrap");
  const liveEntities={ship:null,booster:null};
  const simEntities={ship:null,booster:null};
  const trails={ship:[],booster:[]};
  const trailEntities={ship:null,booster:null};
  const simulatedTrailEntities={};
  const centerButton=document.getElementById("recenter");
  const scaleButton=document.getElementById("scale-view");
  let follow=true,overview=true;
  const focus=document.getElementById("focus-stage");
  const hint=document.getElementById("focus-note");
  focus.onchange=()=>{
    follow=true;followView();window.lightEarth?.refocus();
  };
  function signal(){
    const label=mode==="live"&&focus.value!=="both"&&!pendingVehicles.has(focus.value)?"Sin GPS de la etapa elegida. Se muestra la disponible.":"";
    if(hint.textContent!==label)hint.textContent=label;
  }
  if(scaleButton)scaleButton.onclick=()=>{
    overview=!overview;
    scaleButton.textContent=overview?"Acercar a las etapas":"Ver la Tierra";
    follow=true;followView();
  };
  function followView(){
    if(!viewer || !follow)return;
    const live=mode==="live";
    const ship=live?pendingVehicles.get("ship"):pendingSimulation?.ship;
    const booster=live?pendingVehicles.get("booster"):pendingSimulation?.booster;
    const a=focus.value==="booster"?(booster||ship):(ship||booster);
    const b=focus.value==="both"?booster:null;
    if(!a)return;
    const dx=b?((b.lon-a.lon+540)%360-180):0,dy=b?b.lat-a.lat:0;
    const aspect=Math.max(.5,host.clientWidth/host.clientHeight||1);
    const height=overview?Math.max(8400000,Math.min(26000000,7400000* Math.max(aspect,1/aspect)+1000000)):Math.min(21000000,Math.max(1450000,Math.hypot(dx,dy)*155000+680000,live?a.alt*3:0));
    viewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(a.lon+dx/2,a.lat+dy/2,height)});
  }
  centerButton.onclick=()=>{follow=true;followView();};
  function release(){follow=false;}
  for(const event of ["pointerdown","wheel","touchstart"])host.addEventListener(event,release,{passive:true});
  let viewer=null,mode="simulation",pendingSimulation=null;
  const pendingVehicles=new Map();
  const CESIUM_BASE_URL="https://cdn.jsdelivr.net/npm/cesium@1.148.1/Build/Cesium/";
  window.CESIUM_BASE_URL=CESIUM_BASE_URL;
  const starbase={lat:25.997,lon:-97.156};
  const colors={ship:"#65e4c5",booster:"#f1bd70"};
  const color=kind=>Cesium.Color.fromCssColorString(colors[kind]);
  const position=(v,altitudeMeters)=>Cesium.Cartesian3.fromDegrees(Number(v.lon),Number(v.lat),Math.max(0,Number(altitudeMeters??v.alt)||0));
  const gpsDate=(gps)=>new Date(Date.UTC(1980,0,6)+(Number(gps)-18)*1000);
  const pointStyle=kind=>({pixelSize:kind==="ship"?10:18,color:color(kind),outlineColor:Cesium.Color.WHITE,outlineWidth:1.5});
  function ensureMarker(bucket,kind,name){
    if(bucket[kind])return bucket[kind];
    bucket[kind]=viewer.entities.add({name,position:Cesium.Cartesian3.fromDegrees(starbase.lon,starbase.lat),point:pointStyle(kind)});
    return bucket[kind];
  }
  function setStatus(text){
    if(status)status.textContent=text;
    if(text.startsWith("Vista 2D"))window.lightEarth?.enable();
  }
  function syncEarth(){
    signal();
    window.lightEarth?.update(mode==="live"?{...Object.fromEntries(pendingVehicles),trails}:pendingSimulation);
  }
  function init(){
    try{
      viewer=new Cesium.Viewer(host,{
        baseLayer:false,animation:false,timeline:false,baseLayerPicker:false,geocoder:false,homeButton:false,
        sceneModePicker:false,navigationHelpButton:false,fullscreenButton:false,infoBox:false,
        requestRenderMode:true,maximumRenderTimeChange:60,selectionIndicator:false,shouldAnimate:true,scene3DOnly:true,
        terrainProvider:new Cesium.EllipsoidTerrainProvider()
      });
      viewer.imageryLayers.removeAll();
      viewer.imageryLayers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({
        url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        credit:"Esri, Maxar, Earthstar Geographics y colaboradores"
      }));
      viewer.scene.globe.enableLighting=true;
      if(viewer.clock && Cesium.JulianDate)viewer.clock.currentTime=Cesium.JulianDate.now();
      if(viewer.clock)viewer.clock.shouldAnimate=true;
      viewer.scene.globe.showGroundAtmosphere=true;
      viewer.scene.skyAtmosphere.show=true;
      viewer.scene.globe.baseColor=Cesium.Color.fromCssColorString("#071522");
      viewer.scene.backgroundColor=Cesium.Color.fromCssColorString("#020711");
      viewer.scene.fog.enabled=true;
      viewer.scene.screenSpaceCameraController.minimumZoomDistance=90000;
      viewer.scene.screenSpaceCameraController.maximumZoomDistance=50000000;
      focus.parentElement.hidden=false;centerButton.hidden=false;
      if(scaleButton)scaleButton.hidden=false;
      const fallback=()=>{
        if(!viewer)return;
        wrap.classList.remove("cesium-ready");
        focus.parentElement.hidden=true;centerButton.hidden=true;
        if(scaleButton)scaleButton.hidden=true;
        wrap.classList.remove("loading-earth");
        viewer.useDefaultRenderLoop=false;
        const failed=viewer;
        viewer=null;syncEarth();
        setStatus("Vista 2D · longitud y latitud");
        setTimeout(()=>{if(!failed.isDestroyed())failed.destroy();},0);
      };
      viewer.scene.renderError.addEventListener(fallback);
      viewer.scene.canvas.addEventListener("webglcontextlost",fallback,{once:true});
      viewer.resolutionScale=Math.min(1,1.5/(window.devicePixelRatio||1));
      viewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(-97.156,25.997,14500000),orientation:{heading:0,pitch:-Cesium.Math.PI_OVER_TWO,roll:0}});
      wrap.classList.add("cesium-ready");
      if(viewer.scene.globe.tileLoadProgressEvent){
        wrap.classList.add("loading-earth");
        const done=viewer.scene.globe.tileLoadProgressEvent.addEventListener(count=>{
          if(count===0){wrap.classList.remove("loading-earth");done();}
        });
        setTimeout(()=>wrap.classList.remove("loading-earth"),15000);
      }
      setStatus("GLOBO 3D ACTIVO · IMAGEN SATELITAL · STARBASE");
      const resize=()=>{if(viewer){viewer.resize();followView();}};
      window.addEventListener("resize",resize,{passive:true});
      if(window.ResizeObserver){new ResizeObserver(resize).observe(host);}
    }catch(error){viewer=null;console.warn("[Starship Globe]",error);setStatus("Vista 2D · longitud y latitud");}
  }
  function updateVehicle(v){
    if(!v)return;
    pendingVehicles.set(v.kind,v);
    if(!Number.isFinite(Number(v.lat))||!Number.isFinite(Number(v.lon)))return;
    const kind=v.kind==="ship"?"ship":"booster";

    const list=trails[kind],last=list[list.length-1];
    if(!last||Number(v.gps)>last.gps){list.push({gps:Number(v.gps),lat:Number(v.lat),lon:Number(v.lon),alt:Number(v.alt)||0});if(list.length>700)list.shift();}
    syncEarth();
    if(!viewer)return;
    viewer.scene.requestRender();
    const entity=ensureMarker(liveEntities,kind,v.name||kind.toUpperCase());
    entity.position=position(v);entity.show=mode==="live";
    followView();
    if(list.length>1){
      const pts=list.map(p=>Cesium.Cartesian3.fromDegrees(p.lon,p.lat,Math.max(0,p.alt)));
      if(!trailEntities[kind])trailEntities[kind]=viewer.entities.add({polyline:{positions:pts,width:3,material:color(kind),clampToGround:false}});
      else trailEntities[kind].polyline.positions=pts;
      trailEntities[kind].show=mode==="live";
    }
    setStatus("GPS PUBLICADO · "+(kind==="ship"?"SHIP":"BOOSTER")+" · MUESTRA "+gpsDate(v.gps).toISOString().slice(11,19)+" UTC");
  }
  function updateSimulation(data){
    if(!data)return;
    pendingSimulation=data;syncEarth();
    if(!viewer)return;
    if(mode==="live")return;
    viewer.scene.requestRender();
    followView();
    for(const kind of ["booster","ship"]){
      const v=data[kind],joint=data.together;
      const entity=ensureMarker(simEntities,kind,kind);
      entity.show=!joint||kind==="ship";
      entity.position=position(v,v.alt*1000);
      entity.point.pixelSize=joint?15:kind==="ship"?10:18;
      entity.point.color=joint?Cesium.Color.WHITE:color(kind);
      const points=[...data.profile.stack,...data.profile[kind].slice(1)]
        .filter(p=>p.t<data.time).map(p=>position(p,p.alt*1000));
      points.push(position(v,v.alt*1000));
      let line=simulatedTrailEntities[kind];
      if(!line&&points.length>1){
        line=simulatedTrailEntities[kind]=viewer.entities.add({polyline:{positions:points,width:3,material:color(kind).withAlpha(.85)}});
      }
      if(line){
        line.show=entity.show && points.length>1;
        if(line.show)line.polyline.positions=points;
      }
    }
    setStatus(data.together?"Starbase · Ascenso conjunto":"Trayectorias simuladas");
  }
  function setMode(next){
    if(mode===next)return;
    mode=next;syncEarth();
    follow=true;
    for(const bucket of [liveEntities,trailEntities,simEntities,simulatedTrailEntities]){
      for(const entity of Object.values(bucket))if(entity)entity.show=false;
    }
  }
  async function start(){
    setStatus("CARGANDO GLOBO TERRESTRE 3D…");
    const css=document.createElement("link");css.rel="stylesheet";css.href=CESIUM_BASE_URL+"Widgets/widgets.css";css.dataset.cesiumWidgets="true";document.head.appendChild(css);
    try{
      if(!window.Cesium){
        await new Promise((resolve,reject)=>{
          const script=document.createElement("script");
          script.src=CESIUM_BASE_URL+"Cesium.js";
          script.async=true;
          script.onload=resolve;
          script.onerror=()=>reject(new Error("No se pudo cargar CesiumJS desde el CDN"));
          document.head.appendChild(script);
        });
      }
      init();
      if(viewer){
        if(pendingSimulation && mode!=="live")updateSimulation(pendingSimulation);
        for(const vehicle of pendingVehicles.values())updateVehicle(vehicle);

      }
    }catch(error){
      console.warn("[Starship Globe]",error);
      setStatus("Vista 2D · longitud y latitud");
    }
  }
  function hideVehicle(kind){
    viewer?.scene.requestRender();
    pendingVehicles.delete(kind);
    trails[kind].length=0;syncEarth();
    if(liveEntities[kind])liveEntities[kind].show=false;
    if(trailEntities[kind])trailEntities[kind].show=false;
  }
  function resetLive(){
    for(const k of ["ship","booster"]){hideVehicle(k);trails[k].length=0;}
  }
  window.StarshipGlobe={hideVehicle,resetLive,updateVehicle,updateSimulation,setMode,viewer:()=>viewer};
  start();
})();