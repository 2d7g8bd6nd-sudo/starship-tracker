"""Build the unlisted device-only preview. Run after pack-falcon.py."""
from pathlib import Path
import sys
src=Path(sys.argv[1]).read_text()
def sub(a,b):
    global src
    assert a in src,a
    src=src.replace(a,b)
sub('<main hidden id="lab">','''<section id="loading" role="status"><h1>Prueba de Falcon 9</h1>
<p>Si no aparecen los controles, abre este enlace en Safari o Chrome con JavaScript activado. El visor de archivos puede mostrar solo la cabecera.</p>
<a href="https://2d7g8bd6nd-sudo.github.io/starship-tracker/pruebas/falcon-9/">Volver a abrir la prueba</a></section>
<main hidden id="lab">''')
sub('show("lab",true);','''if(Date.now()>=Date.parse("2027-01-10T23:00:00Z")){
  $("loading").textContent="La prueba provisional de Falcon 9 ha terminado.";
  return;
}''')
sub('  if(location.protocol!=="file:"){show("lab",false);show("gate",true)}','')
sub('window.addEventListener("pageshow",e=>{if(e.persisted&&location.protocol!=="file:")location.reload()});','''window.addEventListener("pageshow",e=>{
  if(e.persisted&&Date.now()>=Date.parse("2027-01-10T23:00:00Z"))location.reload();
});
show("loading",false);
show("lab",true);''')
sub('PRUEBA LOCAL','PRUEBA PROVISIONAL')
sub('<button hidden id="lock">Cerrar sesión</button>', '')
i=src.index('<section class="target')
j=src.index('<div class="tools">',i)
src=src[:i]+'''<section class="target">
<small>ENSAYO &nbsp; / &nbsp; 15 SEGUNDOS</small>
<h2>Dos etapas en pantalla</h2>
<p>Prueba el lector con cifras simuladas. La primera etapa perderá la señal durante tres muestras y después volverá. La segunda seguirá enviando datos.</p>
<div class="tools"><button id="dual" class="primary">▶ Probar ahora</button>
<button id="demo">Ensayar con Es’hail-2</button></div>
<p>Es’hail-2 utiliza datos históricos de la segunda etapa en un panel recreado.</p>
</section>
<details id="more"><summary>Probar con un vídeo o una emisión</summary>
''' +src[j:]
sub('<button id="demo" class="primary">▶ Probar ahora</button>','')
sub('<button id="dual">Ensayo de dos etapas</button>','')
sub('<button id="stop" disabled>Detener</button>','')
sub('<p id="notice" role="status">Prueba el OCR con cifras históricas de Es’hail-2 en un panel recreado. Todo se procesa en este dispositivo.</p>','''<p id="compat">En ordenador, comparte solo la pestaña de la emisión. En el móvil también puedes abrir una grabación guardada.</p>''')
sub('<div class="row status"><small id="mode">','''<a href="https://www.spacex.com/launches/" target="_blank" rel="noopener noreferrer">Ver los lanzamientos de SpaceX ↗</a>
</details>
<div id="readout"><p id="notice" role="status">Todo se procesa en tu dispositivo. Puedes hacer el ensayo sin cámara, sin compartir pantalla y sin iniciar sesión.</p>
<div class="row status"><small id="mode">''')
sub('<span id="clock">T —</span></div>', '<span id="clock">T —</span><button hidden id="stop" disabled>Detener</button></div>')
sub('<section id="capture" hidden>', '</div><section id="capture" hidden>')
sub('if($("live").disabled)say("Prueba el ensayo o un vídeo local. Para compartir una pestaña, usa Chrome en un ordenador.");'.replace('Prueba el','Prueba con el'), 'if($("live").disabled){show("live",false);$("compat").textContent="Este navegador permite abrir un vídeo guardado. Para compartir una pestaña usa Chrome en un ordenador."}')
sub('$("stop").disabled=false;', '$("stop").disabled=false;show("stop",true);')
sub('$("stop").disabled=true;', '$("stop").disabled=true;show("stop",false);')
sub('  numbers();$("mode").textContent=', '  if(!simulated())numbers();$("mode").textContent=')
sub('$("clock").textContent="T —";say(msg);', 'if(!simulated())$("clock").textContent="T —";say(msg);')
sub('  fixture();timer=setInterval(fixture,450);','''  fixture();timer=setInterval(fixture,450);
  $("readout").scrollIntoView({block:"start"});''')
sub('  if(!allowReset())return;\n  begin(type);','''  if(!simulated()&&!allowReset())return;
  $("more").open=false;
  begin(type);''')
sub('return !dirty||confirm(', 'return !dirty||simulated()||confirm(')
sub('El OCR está leyendo las cifras de la imagen. Se compararán automáticamente con la referencia.', 'Leyendo las cifras de la imagen y comparándolas con los valores de referencia…')
sub('Revisa las incidencias y guarda el registro.', 'Últimos valores del ensayo. Puedes guardar el registro abajo.')
sub('if(active)stop();\n\n});', 'if(active)stop();\n});')
sub('Lecturas ópticas experimentales ·','Prueba disponible hasta el 10 de enero de 2027, hora de Madrid. Lecturas ópticas experimentales ·')
sub('</style>', '''html{min-height:100%;background:#070d16}
body{min-height:100vh;background-repeat:no-repeat}
#readout{scroll-margin:20px}
a{color:var(--a)}
.target .tools{margin-top:16px}
#more[open]>.tools{margin-top:12px}
#more,#guide{margin:12px 0}
#notice{min-height:3em}
#mode{letter-spacing:.5px}
@media(max-width:750px){
  header{height:56px;margin-bottom:16px}
  .target{margin:0 0 16px}
  .target button{width:100%}
  h1{margin-top:4px}
  input,select{font-size:16px}
  #stop{min-height:44px}
  .numbers{margin-top:4px}
  #readout section{margin-bottom:10px}
  #view{touch-action:auto}
  #setup:not([hidden])~#view{touch-action:none}
}
</style>''')
sub('script-src \'self\' \'unsafe-inline\'','script-src \'unsafe-inline\'')
sub('style-src \'self\' \'unsafe-inline\'','style-src \'unsafe-inline\'')
assert not any(x in src for x in ('fetch(', 'workers.dev', '<script src','type="password"','show("gate"'))
Path(sys.argv[2]).write_text(src)
