# STARSHIP TRACKER

Aplicación web progresiva (PWA) en español para seguir el programa Starship y Super Heavy.

[Preparación de la versión 2.1 y pruebas](docs/PREPARACION-2.1.md)

## Arquitectura
- Frontend estático y adaptable, publicado con GitHub Pages.
- Datos públicos normalizados en JSON bajo `data/`.
- Catálogo de fuentes oficiales en `data/sources.json`.
- Contrato de cada registro del feed en `schemas/update.schema.json`.
- Arquitectura y reglas de verificación en `docs/ARCHITECTURE.md`.
- La ingesta automática se desarrolla como pipeline independiente; la interfaz no contiene claves privadas.

## Actualización automática
La portada y Mission Control ejecutan el mismo motor de cuenta atrás que el recolector. Se consulta SpaceX cada cinco segundos con la pestaña visible. En caso de fallo de red, el respaldo caduca a los seis minutos. La ausencia de una misión no acredita una cancelación ni un despegue.

El trabajo programado de main solicita el contador cada cinco minutos y separa la recogida de documentos cada tres horas. El intervalo depende de GitHub Actions. Si falla una fuente, se guarda la otra y se informa del error. La web elige la copia más reciente entre Pages y los datos de main.

Cuando SpaceX deja nombres vacíos, el recolector busca una coincidencia de identificador en los registros públicos del sitio oficial. Un enlace de la misión permite identificar el vuelo, pero sin correspondencia inequívoca queda sin hora. La hora de apertura de la ventana no sustituye al T-0. La telemetría admite muestras recientes de la misión seleccionada y, tras T-0, muestras sin número de vuelo de los canales oficiales. La pérdida de señal nunca confirma el fin del vuelo.

El último informe incorporado al catálogo es el del vuelo 16. Al archivar otro vuelo, verificar el informe de SpaceX y actualizar el catálogo, las fichas y la referencia de archivo en countdown.js, mission-ops.js y las vistas. Las asignaciones de serie se etiquetan por separado.

## Pruebas
Ejecutar desde la raíz con Node 22 o superior y Python 3.12.

```sh
python -m unittest discover -s tests -v
node tests/catalog-check.js
node tests/mission-check.js
# Con Playwright para Python y Chrome o Chromium disponibles
python tests/mission-browser.py
```

Las pruebas usan respuestas controladas. La verificación en directo requiere una misión con telemetría pública. El trabajo de comprobación de la rama de preparación no publica datos.

## Módulos
- Mission Control y mapa orbital conceptual.
- Inventario e historial de Boosters y Ships.
- Vuelos, pruebas y comparador de misiones.
- Infraestructura y plataformas.
- Centro de alertas y documentación regulatoria.
- Centro de inteligencia de misión: cobertura de fuentes, cronología documental y filtros.

## Política de evidencia
Prioridad a SpaceX, FAA, FCC, NASA, Federal Register y autoridades oficiales de avisos. Fuentes especializadas se identifican como seguimiento independiente. Cada registro debe conservar su URL, fuente, fecha de publicación y fecha de consulta.

Niveles: `official`, `documented`, `independent`, `estimate` y `simulation`. Una simulación nunca se presenta como telemetría real. «Sin datos disponibles» nunca se sustituye por valores inventados.

## Desarrollo
Consulta [la arquitectura](docs/ARCHITECTURE.md) y [el catálogo de fuentes](data/sources.json).

## Publicación
GitHub → Settings → Pages → Build and deployment → Deploy from a branch → main → /(root).

Proyecto independiente, no afiliado a SpaceX.

## Mission Control 1.0

- **Conexiones** muestra el resultado del contador, del registro documental y de cada canal GPS. Durante el seguimiento, la comprobación de GPS se hace con la pestaña visible cada 2,5 s en vuelo, cada 10 s durante la última hora o al recuperar señal y cada minuto en espera. También se puede comprobar la conectividad sin vuelo activo. Una consulta manual no guarda muestras.
- **Historial GPS** conserva en IndexedDB una muestra por vuelo, etapa y tiempo GPS seleccionado por el receptor. Se puede consultar por vuelo y etapa y exportar a CSV. La fecha exportada es UTC, la altitud se expresa en metros y la velocidad en metros por segundo. Una velocidad vacía indica que no había información suficiente. No hay sincronización entre navegadores ni grabación en segundo plano.
- **Simulacro** reproduce una secuencia ficticia de 16 hitos sin escribir en el historial, alterar la misión activa ni transmitir datos. El control de reproducción se pausa al ocultar el panel.
- El navegador guarda los últimos 50 cambios de incidencias. Las duraciones se calculan entre observaciones y pueden incluir periodos con la aplicación cerrada. Dos minutos sin una muestra válida retiran su posición de la vista en directo. El informe documental avisa si supera su intervalo previsto en más de 15 minutos.
- Para cambiar de versión, actualizar version.json, nav.js y el identificador de caché en service-worker.js. El pie de página consulta el manifiesto sin caché al abrir o volver a la aplicación. La comprobación de versión no fuerza una recarga durante el vuelo.

## Preparación de las prioridades 1 a 5

La rama de pruebas incorpora [Operaciones](operaciones.html) al menú y las gráficas a Mission Control. La publicación y el despliegue de servicios quedan separados de estas pruebas.

1. **Grabación y avisos.** Con Node 22 en un equipo persistente, ejecutar `node scripts/watch.cjs` desde el repositorio. Revisa cada 30 segundos la copia de la cuenta atrás de Pages. Activa la captura desde 15 minutos antes del T-0 previsto y durante el vuelo identificado. La caducidad de seis minutos, un corte de red o una pausa pueden interrumpirla y dividir el archivo. Para cubrir una ventana concreta se puede usar `node scripts/record.cjs 17 26` (vuelo de ejemplo, 26 horas). Ambos modos guardan NDJSON local y requieren número de vuelo explícito en las muestras. El muestreo es cada cinco segundos más el tiempo de consulta, puede haber huecos. No hay servidor activo en esta rama. Para avisos se requiere VAPID, la suscripción privada y la activación del flujo existente. Al cambiar las categorías hay que reemplazar PUSH_SUBSCRIPTION. Nunca subir ese archivo al repositorio. Probar en iPhone con la PWA cerrada.
2. **Mission Control.** Abrir una grabación por archivo o desde el historial GPS. La reproducción solo afecta a las gráficas. Una pausa de más de 30 segundos corta la curva. La aceleración mostrada es la variación escalar de velocidad. Los máximos corresponden al intervalo reproducido. El estado de Raptor solo se muestra si llega un vector booleano engine_states en orden de fuente. No se ha confirmado dicho campo en vuelo. La carga conserva el seguimiento existente. La iluminación representa la hora actual, no la histórica. El reproductor requiere una URL de YouTube con inserción permitida. La pantalla completa depende del navegador.
3. **Starbase.** Los eventos se clasifican por palabras clave y conservan sus fuentes. La agenda incluye el próximo T-0 verificado en la copia disponible. La cobertura de avisos marítimos y de FAA/FCC depende del registro existente. Las restricciones regionales no identifican una misión. Los cierres se enlazan al ayuntamiento y la previsión se consulta bajo demanda al NWS.
4. **Preferencias.** Ajustes de portada y aspecto, con paneles oscuros de contraste. Transferencia manual de preferencias y favoritos por JSON. Quedan pendientes la sincronización automática con cuentas privadas y una app nativa. La PWA sigue siendo la aplicación instalable. Para una versión nativa, separar almacenamiento seguro, permisos y notificaciones por plataforma y validar primero en un dispositivo real.
5. **Estadísticas.** Las tasas reflejan dobles capturas sobre vuelos del grupo, incluso si no se intentaron. Solo se agrupan versiones explícitas en el campo de versión. Clasificar el éxito global exige criterios por misión y completar series históricas antes de publicar récords o porcentajes de éxito.

Pruebas adicionales con respuestas controladas

    node tests/record.cjs
    node tests/push.cjs
    python tests/operations-browser.py

## Raptor y Starship 3D

La página `raptor.html` compara motores y vehículos por separado. El visor usa mallas tridimensionales originales, proyección ortográfica y un búfer de profundidad local. No requiere CDN. Las fuentes y sus límites figuran al pie de la página. Las versiones de nave no equivalen a generaciones de motor. Las estadísticas no constituyen un inventario por número de serie.

Prueba sin red con Playwright y Chromium mediante `python tests/raptor-browser.py`.

## Revisión 2.0.4 · rama de preparación

- La agenda escucha los mismos eventos de cuenta atrás que la portada y Mission Control. Si hay pruebas con fecha propia, tienen prioridad sobre el resumen del mismo día. El informe de TFR sigue siendo regional.
- El receptor descarta respuestas marcadas como caducadas por la pasarela. Al cambiar de vuelo se limpia la recepción local. El archivo seleccionado permanece independiente y conserva los estados individuales de motores cuando la fuente los proporciona.
- Cada grabador divide los archivos NDJSON al llegar a 50 000 muestras o antes de superar 24 MB. Abrir cada parte por separado. El reproductor permite velocidades ×1, ×10, ×60 y ×600. Los máximos solo cubren el intervalo reproducido en esa parte.
- El visor permite ampliar con dos dedos y ajustar el encuadre vertical. Para comprobar los controles en WebKit ejecutar `TRACKER_WEBKIT=1 python tests/raptor-browser.py`. Para revisar la navegación ejecutar `python tests/layout.py webkit` y `python tests/layout.py chromium`. La variable TRACKER_SCREENS permite guardar las capturas fuera del proyecto.
- Antes de habilitar los servicios, verificar la suscripción remota en un dispositivo real y preparar un proceso persistente con almacenamiento. La recepción durante un vuelo solo puede validarse con muestras actuales. Las pruebas sin conexión no garantizan la disponibilidad de proveedores de imágenes, vídeo o GPS.
