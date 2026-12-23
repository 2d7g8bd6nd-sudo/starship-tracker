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
  const simulatedTrails={ship:[],booster:[]};
  const simulatedTrailEntities={ship:null,booster:null};
  let lastSimulationTime=null;
  let viewer=null,mode="simulation",pendingSimulation=null;
  const pendingVehicles=new Map();
  const CESIUM_BASE_URL="https://cdn.jsdelivr.net/npm/cesium@1.148.1/Build/Cesium/";
  window.CESIUM_BASE_URL=CESIUM_BASE_URL;
  const starbase={lat:25.997,lon:-97.156};
  const colors={ship:"#65e4c5",booster:"#f1bd70"};
  const color=kind=>Cesium.Color.fromCssColorString(colors[kind]);
  const position=(v,altitudeMeters)=>Cesium.Cartesian3.fromDegrees(Number(v.lon),Number(v.lat),Math.max(0,Number(altitudeMeters??v.alt)||0));
  const gpsDate=(gps)=>new Date(Date.UTC(1980,0,6)+(Number(gps)-18)*1000);
  const pointStyle=(kind)=>({pixelSize:kind==="ship"?13:12,color:color(kind),outlineColor:Cesium.Color.WHITE,outlineWidth:2});
  const labelStyle=(kind)=>({text:kind==="ship"?"STARSHIP · SHIP":"SUPER HEAVY · BOOSTER",font:"bold 12px sans-serif",fillColor:color(kind),outlineColor:Cesium.Color.BLACK,outlineWidth:3,style:Cesium.LabelStyle.FILL_AND_OUTLINE,pixelOffset:new Cesium.Cartesian2(0,-22),disableDepthTestDistance:Number.POSITIVE_INFINITY});
  function addSite(lon,lat,name,description,maxLabelDistance=18000000){
    viewer.entities.add({name,position:Cesium.Cartesian3.fromDegrees(lon,lat,0),point:{pixelSize:8,color:Cesium.Color.fromCssColorString("#ff9d54"),outlineColor:Cesium.Color.WHITE,outlineWidth:1},label:{text:name,font:"bold 11px sans-serif",fillColor:Cesium.Color.WHITE,outlineColor:Cesium.Color.BLACK,outlineWidth:3,style:Cesium.LabelStyle.FILL_AND_OUTLINE,pixelOffset:new Cesium.Cartesian2(0,-16),distanceDisplayCondition:new Cesium.DistanceDisplayCondition(0,maxLabelDistance)},description});
  }
  function ensureMarker(bucket,kind,name){
    if(bucket[kind])return bucket[kind];
    bucket[kind]=viewer.entities.add({name,position:Cesium.Cartesian3.fromDegrees(starbase.lon,starbase.lat),point:pointStyle(kind),label:labelStyle(kind)});
    return bucket[kind];
  }
  function setStatus(text){if(status)status.textContent=text;}
  function init(){
    try{
      viewer=new Cesium.Viewer(host,{
        animation:false,timeline:false,baseLayerPicker:false,geocoder:false,homeButton:false,
        sceneModePicker:false,navigationHelpButton:false,fullscreenButton:false,infoBox:false,
        selectionIndicator:false,shouldAnimate:true,scene3DOnly:true,
        terrainProvider:new Cesium.EllipsoidTerrainProvider()
      });
      viewer.imageryLayers.removeAll();
      viewer.imageryLayers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({
        url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        credit:"Esri, Maxar, Earthstar Geographics y colaboradores"
      }));
      viewer.scene.globe.enableLighting=true;
      viewer.scene.globe.showGroundAtmosphere=true;
      viewer.scene.skyAtmosphere.show=true;
      viewer.scene.globe.baseColor=Cesium.Color.fromCssColorString("#071522");
      viewer.scene.backgroundColor=Cesium.Color.fromCssColorString("#020711");
      viewer.scene.fog.enabled=true;
      viewer.scene.screenSpaceCameraController.minimumZoomDistance=90000;
      viewer.scene.screenSpaceCameraController.maximumZoomDistance=50000000;
      addSite(starbase.lon,starbase.lat,"STARBASE · TEXAS","Complejo de lanzamiento Starship en Boca Chica, Texas.");
      addSite(-97.155,25.996,"PAD 2","Ubicación aproximada del complejo de lanzamiento Starship.",1200000);
      viewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(-97.156,25.997,14500000),orientation:{heading:0,pitch:-Cesium.Math.PI_OVER_TWO,roll:0}});
      wrap.classList.add("cesium-ready");
      setStatus("GLOBO 3D ACTIVO · IMAGEN SATELITAL · STARBASE");
      const resize=()=>viewer&&viewer.resize();
      window.addEventListener("resize",resize,{passive:true});
      if(window.ResizeObserver){new ResizeObserver(resize).observe(host);}
    }catch(error){console.warn("[Starship Globe]",error);setStatus("GLOBO 3D NO DISPONIBLE · VISTA ALTERNATIVA ACTIVA");}
  }
  function updateVehicle(v){
    if(!v)return;
    if(!viewer){pendingVehicles.set(v.kind,v);return;}
    if(!Number.isFinite(Number(v.lat))||!Number.isFinite(Number(v.lon)))return;
    const kind=v.kind==="ship"?"ship":"booster";
    const entity=ensureMarker(liveEntities,kind,v.name||kind.toUpperCase());
    entity.position=position(v);entity.show=mode==="live";
    entity.point=pointStyle(kind);entity.label=labelStyle(kind);
    const list=trails[kind],last=list[list.length-1];
    if(!last||Number(v.gps)>last.gps){list.push({gps:Number(v.gps),lat:Number(v.lat),lon:Number(v.lon),alt:Number(v.alt)||0});if(list.length>700)list.shift();}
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
    pendingSimulation=data;
    if(!viewer)return;
    const time=Number(data.time);
    if(Number.isFinite(time)&&lastSimulationTime!==null&&time<lastSimulationTime){
      for(const kind of ["ship","booster"]){simulatedTrails[kind]=[];if(simulatedTrailEntities[kind])simulatedTrailEntities[kind].polyline.positions=[];}
    }
    if(Number.isFinite(time))lastSimulationTime=time;
    for(const kind of ["ship","booster"]){
      const v=data[kind];if(!v)continue;
      const entity=ensureMarker(simEntities,kind,kind==="ship"?"SHIP · SIMULACIÓN":"BOOSTER · SIMULACIÓN");
      entity.position=position(v,Number(v.alt)*1000);entity.show=mode!=="live";
      entity.point=pointStyle(kind);entity.label={...labelStyle(kind),text:(kind==="ship"?"SHIP":"BOOSTER")+" · SIM"};
      const history=simulatedTrails[kind],last=history[history.length-1];
      if(!last||Math.abs(last.lat-Number(v.lat))>0.0005||Math.abs(last.lon-Number(v.lon))>0.0005||Math.abs(last.alt-(Number(v.alt)||0))>0.5){history.push({lat:Number(v.lat),lon:Number(v.lon),alt:Number(v.alt)||0});if(history.length>500)history.shift();}
      if(history.length>1){const points=history.map(p=>Cesium.Cartesian3.fromDegrees(p.lon,p.lat,Math.max(0,p.alt)*1000));if(!simulatedTrailEntities[kind])simulatedTrailEntities[kind]=viewer.entities.add({polyline:{positions:points,width:2,material:color(kind).withAlpha(0.55),clampToGround:false}});else simulatedTrailEntities[kind].polyline.positions=points;simulatedTrailEntities[kind].show=mode!=="live";}
    }
    if(mode!=="live")setStatus("MODELO DE VUELO SIMULADO · NO ES TELEMETRÍA");
  }
  function setMode(next){
    mode=next==="live"?"live":"simulation";
    for(const kind of ["ship","booster"]){
      if(liveEntities[kind])liveEntities[kind].show=mode==="live";
      if(trailEntities[kind])trailEntities[kind].show=mode==="live";
      if(simEntities[kind])simEntities[kind].show=mode!=="live";
      if(simulatedTrailEntities[kind])simulatedTrailEntities[kind].show=mode!=="live";
    }
    if(viewer && mode==="simulation")setStatus("GLOBO 3D ACTIVO · MODELO SIMULADO");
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
        if(pendingSimulation)updateSimulation(pendingSimulation);
        for(const vehicle of pendingVehicles.values())updateVehicle(vehicle);
        pendingVehicles.clear();
      }
    }catch(error){
      console.warn("[Starship Globe]",error);
      setStatus("GLOBO 3D NO DISPONIBLE · VISTA SVG ALTERNATIVA ACTIVA");
    }
  }
  function hideVehicle(kind){
    pendingVehicles.delete(kind);
    if(liveEntities[kind])liveEntities[kind].show=false;
    if(trailEntities[kind])trailEntities[kind].show=false;
  }
  function resetLive(){
    for(const k of ["ship","booster"]){hideVehicle(k);trails[k].length=0;}
  }
  window.StarshipGlobe={hideVehicle,resetLive,updateVehicle,updateSimulation,setMode,viewer:()=>viewer};
  start();
})();