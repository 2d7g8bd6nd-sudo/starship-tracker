# STARSHIP TRACKER — Preparación de la actualización 1.1

Estado: preparación interna. Esta rama NO se publica en GitHub Pages ni modifica la versión pública.

## Objetivo de la actualización

Consolidar una versión estable, clara y adaptable a móvil y escritorio antes de ampliar las funciones de seguimiento. La prioridad funcional es corregir y rediseñar la simulación orbital de Mission Control.

## 1. Simulación de Mission Control

### Problemas detectados
- Las coordenadas de las fases posteriores desplazan los marcadores de forma poco coherente respecto al globo.
- La secuencia de recuperación no diferencia suficientemente el retorno del Booster y el perfil de Starship.
- La simulación actual es una secuencia de posiciones discretas; debe evolucionar a trayectorias SVG continuas y transiciones temporizadas.
- El estado visual puede interpretarse como telemetría si no se mantiene visible el carácter conceptual.

### Diseño funcional previsto
- Mantener la Tierra como referencia central, con Starbase y Pad 2 identificados en su posición geográfica esquemática.
- Crear rutas SVG separadas para Super Heavy y Starship, con puntos de progreso animados.
- Fases: ascenso conjunto, separación, retorno del Booster, vuelo de Starship, reentrada y resultado/recuperación.
- Los marcadores deben seguir las rutas sin saltos y permanecer dentro del área de composición del mapa; el encuadre debe adaptarse al móvil.
- La fase final debe mostrar resultados independientes para cada etapa. No representar una captura como lograda salvo evidencia confirmada.
- Controles: reproducir, pausar, reiniciar, seleccionar fase y navegación accesible por teclado.
- Sincronizar la cronología con las fases de la simulación.
- Respetar prefers-reduced-motion y evitar animaciones pesadas en dispositivos modestos.

### Modos de información
- **Perfil conceptual/previsto:** trayectoria ilustrativa, claramente etiquetada como simulación.
- **Vuelo realizado:** solo habilitar cuando existan datos suficientes y verificables; mostrar fuente, hora de actualización y cobertura. No interpolar ni inventar telemetría.
- Diferenciar visualmente dato confirmado, estimación, esquema y dato no disponible.

## 2. Criterios de visualización y evidencia
- No presentar coordenadas esquemáticas como posiciones reales.
- Mostrar una nota persistente: «Simulación conceptual · No representa telemetría en tiempo real».
- Los hitos y resultados deben enlazar a su fuente cuando exista.
- Si no hay datos verificables, mostrar «No disponible» en vez de completar con valores ficticios.

## 3. Responsive y accesibilidad
- Probar iPhone Safari en vertical y horizontal, Android Chrome y Windows Chrome/Edge.
- Evitar desbordamientos horizontales, etiquetas superpuestas y controles demasiado pequeños.
- Mantener contraste, foco visible, etiquetas accesibles y controles operables con teclado.
- Respetar reducción de movimiento del sistema.

## 4. Rendimiento y PWA
- Revisar carga diferida de módulos pesados y recursos gráficos.
- Actualizar la versión de caché del service worker solo junto con el bloque completo.
- Verificar actualización de PWA en Safari y escritorio; comprobar que no se sirve una versión antigua.
- Confirmar funcionamiento básico sin conexión y recuperación al volver la conexión.

## 5. Pruebas de aceptación antes de publicar
- [ ] Cada fase seleccionable muestra texto, etiquetas y marcadores coherentes.
- [ ] La reproducción completa llega al final; pausa y reanudación funcionan.
- [ ] Reiniciar vuelve a la fase inicial y no deja temporizadores duplicados.
- [ ] Las trayectorias de ambas etapas son independientes y visualmente continuas.
- [ ] Los marcadores no quedan cortados ni se salen del encuadre en móvil o escritorio.
- [ ] La cronología selecciona la fase correcta.
- [ ] La captura/recuperación nunca se presenta como lograda sin confirmación.
- [ ] La interfaz mantiene la advertencia de simulación conceptual.
- [ ] No hay errores de consola ni recursos 404.
- [ ] El service worker sirve los recursos de la versión nueva tras una actualización limpia.
- [ ] GitHub Actions termina correctamente y la URL pública se comprueba después del despliegue.

## 6. Alcance conjunto de la versión 1.1
- Corrección y rediseño de la simulación orbital.
- Ajustes de diseño responsive y navegación móvil.
- Auditoría de rendimiento, PWA, accesibilidad y errores.
- Buscador global y mejoras de trazabilidad/evidencias cuando encajen sin comprometer estabilidad.

## 7. Fuera de alcance de esta entrega
- Telemetría en directo sin una fuente fiable y autorizada.
- Simulación física de alta fidelidad o predicción de trayectorias.
- Mapa satelital histórico completo y globo 3D avanzado (planificados para fases posteriores).
- Publicación en App Store o Google Play.

## Regla de publicación
Esta rama es una zona de preparación. No fusionar con `main` hasta completar implementación, pruebas en dispositivos y revisión de fuentes. La publicación debe realizarse como un único bloque, con un único despliegue controlado.

## Bloques funcionales adicionales propuestos para 1.1

### Inventario de vehículos
- Fichas por Booster y Ship, con identificador, generación, estado, historial de pruebas/vuelos e incidencias.
- Cada atributo debe llevar fuente y nivel de evidencia; no inferir IDs oficiales cuando no se publiquen.
- Separar unidades observadas en fabricación de vehículos ensamblados o probados.

### Instalaciones
- Fichas de Starbase, Pad 1/2, torres, producción y emplazamientos de Florida.
- Estados: confirmado, en construcción, propuesto o desconocido, con fecha de consulta.
- La evolución histórica mediante imágenes queda preparada como fase posterior, condicionada a licencias y fechas verificables.

### Cronología y expediente de misión
- Unificar eventos de preparación, pruebas, autorizaciones, lanzamiento y recuperación.
- Distinguir trámite ambiental, licencia FAA, NOTAM y aviso marítimo; ninguno sustituye automáticamente a los demás.
- Cada evento debe enlazar a la fuente primaria cuando exista y conservar fecha de publicación/consulta.

### Inteligencia y alertas
- Reutilizar el contrato de `data/updates.json` y el catálogo `data/sources.json`.
- Alertar solo ante cambios verificables; una fuente bloqueada, sin resultados o sin acceso no equivale a ausencia de actividad.
- Añadir filtros por categoría, vehículo, vuelo, instalación y nivel de evidencia sin crear estados inferidos.

### Experiencia de usuario y rendimiento
- Navegación coherente entre módulos, buscador global y filtros accesibles.
- Modo escritorio tipo centro de control y presentación móvil específica.
- Carga diferida de visualizaciones pesadas, reducción de movimiento y pruebas de teclado/lector de pantalla.
- Evitar duplicar datos entre módulos: todos consumen contratos JSON comunes.

### Cartografía
- 1.1: corregir el mapa conceptual actual y preparar interfaces de datos.
- 1.3: globo 3D y mapa satelital real con atribución/licencia de proveedor; consulta histórica de imágenes se evalúa aparte.

## Trabajo ya iniciado en esta rama
- `mission.js`: reemplazo de posiciones discretas por animación interpolada a lo largo de rutas SVG independientes; pausa y selección de fases; sincronización de hitos; respeto a reducción de movimiento en el desplazamiento de página.
- `mission.html`: rutas separadas para Booster y Ship, con puntos iniciales coincidentes en Starbase y trazados dentro del encuadre del mapa.
- Este cambio es una primera implementación técnica y aún requiere pruebas visuales y funcionales en navegador, móvil y escritorio antes de considerarse aceptado.

### Evidencia audiovisual de pruebas
- Cada prueba registrada podrá mostrar **el vídeo integrado en la propia ficha y un enlace directo al vídeo/publicación original**. El enlace externo debe estar disponible incluso cuando el reproductor integrado funcione.
- Priorizar material oficial de SpaceX cuando exista, pero no limitar el catálogo a SpaceX: algunas pruebas, especialmente ensayos criogénicos, pueden no contar con publicación audiovisual oficial.
- Para pruebas criogénicas y otros ensayos sin vídeo oficial, buscar material de fuentes independientes identificables y con historial de cobertura del programa (por ejemplo, medios especializados, retransmisiones de observadores o grabaciones de la zona). La selección concreta se verificará prueba por prueba; estos ejemplos no constituyen una validación automática de cualquier vídeo.
- Clasificar cada pieza de forma visible: **Oficial (SpaceX)**, **Independiente**, o **No verificada / contexto insuficiente**. No presentar material independiente como oficial ni convertir una atribución dudosa en un hecho.
- Comprobar que el vídeo corresponde realmente a esa prueba: fecha, vehículo/instalación, tipo de ensayo y contexto. Si no puede confirmarse, mostrarlo como material relacionado/no confirmado o descartarlo.
- Cuando la plataforma y los permisos lo permitan, usar un reproductor integrado (embed) del alojamiento original. En YouTube, usar el reproductor oficial; en X, integrar la publicación original mediante el widget oficial de X. Añadir siempre un enlace externo claramente visible para abrir la publicación/vídeo original. No descargar ni volver a alojar vídeos de terceros.
- Si el embed no está disponible, falla o no es apropiado por derechos/rendimiento, mostrar una tarjeta con título, miniatura autorizada si existe, fecha, fuente, etiqueta de evidencia y enlace directo. En X debe mantenerse siempre el enlace permanente al post aunque el widget no cargue.
- Metadatos previstos por prueba: tipo de ensayo, vehículo asociado si está confirmado, fecha del ensayo, resultado/estado, URL original del vídeo, plataforma/canal de origen, autor o entidad publicadora, nivel de evidencia y fecha de consulta.
- Si no se encuentra vídeo fiable, mostrar «Vídeo no localizado» y mantener el registro de la prueba sin inventar enlaces ni miniaturas.
- Cargar reproductores bajo demanda para no penalizar el rendimiento ni el consumo de datos en móvil.
- Revisar derechos de reproducción, atribución, disponibilidad del embed y condiciones de la plataforma. El vídeo se reproduce desde su alojamiento original; STARSHIP TRACKER no lo descarga ni lo republica.


### Implementación inicial de embeds (rama de preparación)
- `app.js` incorpora enlaces permanentes y publicaciones X integradas para pruebas con identificadores de post comprobados; el widget oficial de X se carga de forma asíncrona.
- Se mantiene el vídeo de YouTube integrado cuando existe un vídeo individual verificable, junto con enlace directo al original.
- Las pruebas criogénicas de Ship 45 incluyen publicaciones de observadores identificables en X y enlace al directo de NASASpaceflight; no se etiqueta como vídeo oficial de SpaceX.
- Si el widget o el archivo de vídeo no está disponible, se conserva un mensaje de indisponibilidad y el enlace directo a X/fuente.
- Pendiente: pruebas visuales/funcionales en Safari iOS y escritorio, incluida la disponibilidad de los embeds de X según cookies, red, bloqueo de contenido y políticas de la plataforma.


## Alcance ampliado acordado para la versión 1.1

Se incorporan los siguientes bloques al plan de preparación. Se desarrollarán de forma acumulativa en esta rama, sin modificar `main` ni publicar hasta superar las pruebas de aceptación.

### Expediente integral de vehículos
- Crear una ficha histórica para cada Booster y Ship identificado de forma fiable.
- Reunir fabricación, traslados, pruebas criogénicas, encendidos estáticos, vuelos, incidencias y situación conocida.
- Diferenciar vehículos en fabricación, ensamblados, en pruebas, asignados a una misión, retirados o con estado desconocido.
- No inferir identificadores, asignaciones ni estados que no estén respaldados por fuentes.
- Enlazar cada evento a su evidencia y fecha de consulta.

### Catálogo de instalaciones
- Fichas individuales para Starbase, plataformas, torres, zonas de producción y emplazamientos de Florida, incorporando otras ubicaciones solo cuando exista información verificable.
- Mostrar estado como operativo, en construcción, en reparación, planificado/propuesto o desconocido.
- Registrar cambios y eventos con fechas y fuentes.
- Preparar una galería histórica de imágenes fechadas y atribuidas. La disponibilidad de imágenes históricas dependerá de permisos, licencias y fuentes accesibles.

### Expediente de misión por vuelo
- Crear una página unificada para cada vuelo con objetivos, vehículos, cronología, hitos, pruebas previas, autorizaciones, avisos aeronáuticos/marítimos, resultado y material audiovisual.
- Distinguir licencia FAA, documentación ambiental, NOTAM y avisos marítimos; no tratarlos como trámites equivalentes ni asumir que uno sustituye a otro.
- Separar objetivos anunciados, actividades planificadas, hechos observados y resultados confirmados.
- Mantener enlaces a documentos y publicaciones originales.

### Comparador avanzado de vuelos
- Permitir comparar dos o más vuelos mediante cronologías paralelas y métricas disponibles.
- Comparar duración y fases, separación, comportamiento de cada etapa, objetivos alcanzados y resultados de recuperación cuando existan datos suficientes.
- Mostrar «No disponible» cuando falten datos; no completar huecos mediante estimaciones silenciosas.
- Identificar claramente diferencias de configuración o de cobertura de datos para evitar comparaciones engañosas.

### Seguimiento regulatorio y documental
- Reunir licencias, autorizaciones, modificaciones, documentos ambientales, NOTAM y avisos marítimos relevantes.
- Mostrar organismo emisor, fecha, ámbito, estado documental y enlace a la fuente primaria.
- Explicar qué acredita cada documento y qué no acredita.
- No presentar un documento encontrado, una solicitud o un aviso como aprobación definitiva.

### Buscador global
- Buscar simultáneamente vehículos, vuelos, pruebas, instalaciones, documentos y noticias/actualizaciones registradas.
- Ofrecer filtros por categoría, fecha, vehículo, vuelo, instalación y nivel de evidencia.
- Los resultados deben llevar directamente a la ficha o fuente correspondiente.

### Favoritos y seguimiento personal
- Permitir marcar vehículos, vuelos e instalaciones como favoritos.
- Ofrecer una vista conjunta de los elementos guardados y sus novedades registradas.
- Mantener el funcionamiento local y sencillo, sin exigir cuentas ni recopilar datos personales para esta primera versión.
- Si la sincronización entre dispositivos requiere servicios externos o cuentas, dejarla para una fase posterior y documentar sus implicaciones de privacidad.

### Centro de fiabilidad y trazabilidad
- Normalizar las etiquetas de evidencia en toda la aplicación:
  - **Oficial:** confirmado por SpaceX u organismo competente mediante una fuente primaria.
  - **Independiente:** observación o información atribuida a una fuente identificable, sin elevarla a confirmación oficial.
  - **Estimación/hipótesis:** interpretación o previsión no confirmada.
  - **No disponible/no verificado:** no existe evidencia suficiente para sostener el dato.
- Mostrar fuente, fecha del evento cuando se conozca y fecha de consulta/actualización.
- Una fuente inaccesible, un feed sin resultados o una publicación eliminada no equivalen a confirmar que no hubo actividad.
- Priorizar SpaceX, FAA, FCC, NASA y organismos oficiales competentes; utilizar fuentes independientes como complemento claramente identificado.

### Próximos hitos del programa
- Incorporar una sección de hitos futuros: nuevas generaciones, vuelos, recuperación/captura, repostaje orbital y evolución de instalaciones, entre otros.
- Cada hito debe indicar su naturaleza: objetivo anunciado oficialmente, planificación comunicada, propuesta o posibilidad no confirmada.
- Incluir fecha solo cuando esté respaldada; evitar convertir ventanas tentativas o especulación en fechas oficiales.
- Actualizar el estado del hito conservando su historial y fuente.

### Criterios de implementación y alcance
- Los módulos deben consumir contratos de datos comunes siempre que sea posible, evitando duplicar registros y estados.
- Las nuevas funciones deben ser útiles en móvil y escritorio, accesibles, rápidas y compatibles con la PWA.
- No introducir cuentas, seguimiento invasivo ni dependencias de pago para las funciones básicas.
- La cartografía satelital avanzada y el globo 3D completo siguen reservados para una fase posterior; 1.1 se limita a consolidar el mapa existente y preparar los datos.
- La telemetría real solo se añadirá si existe una fuente legítima, verificable y con cobertura suficiente. No simular datos en directo.

### Orden recomendado de ejecución
1. Consolidar el modelo común de datos, etiquetas de evidencia y trazabilidad.
2. Completar fichas de vehículos, pruebas y vídeos.
3. Completar instalaciones y expedientes de misión.
4. Incorporar seguimiento regulatorio y próximos hitos.
5. Desarrollar comparador y buscador global.
6. Añadir favoritos si la implementación local resulta estable y respetuosa con la privacidad.
7. Ejecutar pruebas integrales en Safari iOS y Windows/Chrome/Edge antes de publicar.

Estos bloques amplían el alcance funcional acordado, pero no cambian la regla de publicación: no fusionar ni desplegar hasta terminar la implementación, revisar las fuentes y superar las pruebas móviles y de escritorio.


## Estado de implementación — bloque inicial

- [x] Se ha incorporado al inicio la sección de buscador y seguimiento personal.
- [x] El buscador filtra los registros de vehículos, pruebas y vuelos renderizados en la página principal.
- [x] Se han añadido controles de favoritos en fichas de vehículos, pruebas y vuelos.
- [x] Los favoritos se guardan localmente en el dispositivo mediante almacenamiento del navegador; no requieren cuenta ni se sincronizan entre dispositivos.
- [x] La navegación principal incluye acceso directo al buscador.
- [ ] Extender el índice de búsqueda a las páginas y catálogos separados para completar la búsqueda verdaderamente global.
- [ ] Probar la persistencia, accesibilidad y diseño responsive en Safari iOS y Windows.
- [ ] Validar que la interfaz no duplica controles ni rompe la composición de las tarjetas existentes.

Nota: esta primera implementación es funcional en la vista principal; todavía no se considera cerrada ni probada en dispositivos. La rama sigue sin publicarse.


## Estado de implementación — bloque de trazabilidad y catálogo

- [x] Se ha añadido un panel de control de calidad a la portada que consulta el último feed y presenta disponibilidad, fuentes con limitaciones, número de registros y fecha de comprobación.
- [x] Se muestran las limitaciones reportadas por el pipeline; los errores de consulta no se convierten en estados anteriores aparentemente actuales.
- [x] Se ha creado un índice ligero de instalaciones para que el buscador de la portada encuentre Pad 1, Pad 2, LC-39A, SLC-37 y el proyecto de Luisiana.
- [x] Las fichas de instalaciones tienen anclas estables y controles para guardar favoritos en el mismo almacenamiento local de la portada.
- [x] Se ha actualizado la caché PWA a v46 e incluido el nuevo módulo y el índice de instalaciones.
- [ ] Pendiente: ejecutar validación sintáctica completa de JavaScript y pruebas automatizadas para el catálogo/índice.
- [ ] Pendiente: comprobar carga del panel de calidad con red disponible y sin conexión, incluidos errores de feed.
- [ ] Pendiente: comprobar favoritos compartidos entre portada y página de instalaciones en Safari iOS y escritorio.

La búsqueda ya cubre vehículos, pruebas, vuelos y el índice de instalaciones. Los resultados de instalaciones enlazan a su ficha correspondiente. Aún no se considera búsqueda universal de todos los documentos y páginas.


## Estado de implementación — expedientes individuales de vehículos

- [x] Catálogo JSON separado para las unidades identificadas en el inventario (4 Boosters y 10 Ships).
- [x] Página de expediente individual accesible mediante `vehiculo.html?id=...`.
- [x] Cada ficha presenta tipo, fase, estado, ubicación registrada, resumen, hitos de fabricación/pruebas, asignaciones de vuelo y fuentes.
- [x] Las tarjetas del inventario incluyen acceso directo al expediente individual.
- [x] Se advierte que los identificadores y eventos proceden de seguimiento independiente cuando no existe confirmación primaria; la ausencia de eventos no se presenta como prueba de inactividad.
- [x] Caché PWA actualizada a v47 e incluye página, módulo y catálogo.
- [ ] Pendiente: validación sintáctica JS, JSON y enlaces internos.
- [ ] Pendiente: prueba visual/funcional en Safari iOS y Windows/Chrome/Edge.


## Estado de implementación — pruebas vinculadas a vehículos

- [x] Los registros de pruebas existentes se han incorporado al catálogo común de vehículos.
- [x] Ship 43 muestra sus pruebas estáticas comunicadas el 5 de diciembre, con enlace a la publicación original y confirmación de SpaceX cuando está disponible.
- [x] Booster 23 muestra su prueba estática de 33 motores, vídeo independiente y confirmación de SpaceX.
- [x] Ship 45 muestra los registros criogénicos del 14 y 15 de diciembre, publicaciones originales y enlace a Starbase Live; no se inventa un clip individual.
- [x] Las fichas integran vídeo YouTube y publicaciones X mediante widget oficial, manteniendo enlaces directos de respaldo.
- [x] Se distingue evidencia independiente de confirmación oficial y se indica cuando no existe archivo audiovisual individual.
- [ ] Pendiente: validar sintaxis, JSON y enlaces; comprobar widgets X/YouTube en Safari iOS y escritorio.


## Estado de implementación — cronología común de pruebas y expedientes enlazados

- [x] La cronología de portada consume el catálogo `data/vehicles.json`, evitando una segunda lista de pruebas en `app.js`.
- [x] Cada prueba dispone de un identificador estable y un ancla en su ficha individual.
- [x] Las tarjetas de la cronología enlazan directamente al expediente del vehículo y a la prueba concreta.
- [x] Las fichas individuales conservan los mismos identificadores para resolver enlaces profundos.
- [x] Caché PWA actualizada a v49.
- [ ] Pendiente: validación sintáctica JavaScript y comprobación de enlaces/anclas.
- [ ] Pendiente: pruebas en Safari iOS y escritorio, incluida la carga de embeds.


## Estado de implementación — catálogo compartido de vuelos y flota

- [x] El inventario principal consume `data/vehicles.json`; se elimina la duplicación del listado y de los hitos de fabricación en `app.js`.
- [x] Se crea `data/flights.json` como registro común de vuelos, resultados por etapa, fechas, estados y enlaces oficiales.
- [x] La cronología de vuelos y el historial de etapas consumen el mismo catálogo.
- [x] Se evita asignar números de serie de Booster/Ship cuando no están publicados.
- [x] Se identificó y resolvió la discrepancia histórica de Flight 15 contrastando la cronología oficial de SpaceX.
- [x] Caché PWA actualizada a v50 e incluye el catálogo de vuelos.
- [ ] Pendiente: validar JS, JSON, enlaces y visualización en Safari iOS y escritorio.
- [x] Reconciliación de Flight 15 completada con la ficha primaria de SpaceX.


## Estado de implementación — navegación entre vuelos e historial

- [x] Los registros del historial enlazan con el informe oficial y ofrecen acceso al comparador.
- [x] El comparador admite seleccionar vuelos mediante parámetros de URL, facilitando enlaces profundos desde cronologías y fichas.
- [x] Las tarjetas de vuelos de la portada ofrecen comparación entre vuelos consecutivos cuando hay datos disponibles.
- [x] Los datos de flota y sus hitos ya no están duplicados en el JavaScript de portada; proceden del catálogo común.
- [ ] Pendiente: ejecutar validación sintáctica automatizada, revisar enlaces y realizar pruebas en navegadores reales.


## Estado de implementación — preferencias de alertas y fecha de comprobación

- [x] La preferencia «Instalaciones» filtra correctamente la categoría de infraestructura en el centro de alertas.
- [x] La portada muestra la fecha real del último feed recibido, en vez de una fecha de actualización escrita a mano.
- [x] Si falla el feed, el panel conserva un aviso de comprobación no disponible y no inventa una fecha nueva.
- [ ] Pendiente: probar las preferencias de alertas, el feed online/offline y la visualización responsive en dispositivos reales.


## Validación automatizada y estado de publicación

- [x] Se ha incorporado un workflow de GitHub Actions para comprobar sintaxis de todos los archivos JavaScript, validez de los catálogos JSON y consistencia de identificadores/enlaces internos.
- [x] La primera ejecución completa del workflow detectó un error de sintaxis en el enlace profundo del historial; se corrigió en `history.js`.
- [x] El workflow de GitHub Actions ha superado sintaxis JavaScript, validación JSON y comprobaciones de integridad de catálogos/enlaces en el commit de validación actual.
- [ ] Pendiente: pruebas de interacción visual en Safari de iPhone y Windows/Chrome/Edge (no sustituibles por validaciones estáticas).
- [ ] Pendiente: revisar los datos de resultados de vuelo contra las páginas primarias de SpaceX y actualizar el feed de fuentes si aparecen documentos nuevos.
- [ ] No fusionar ni desplegar mientras queden pendientes los puntos anteriores.


## Estado de implementación — fuente única del comparador

- [x] Los resultados por etapa, estadísticas y cronologías de Flight 12–15 se han trasladado al catálogo compartido `data/flights.json`.
- [x] El comparador deja de mantener un segundo conjunto de datos independiente y carga las comparaciones desde el catálogo.
- [x] El historial y la portada enlazan con comparaciones profundas.
- [x] Los enlaces del historial permiten comparar vuelos consecutivos.
- [x] Caché PWA actualizada a v51.
- [ ] Pendiente: ejecutar el workflow tras esta consolidación y hacer pruebas visuales/funcionales en Safari iOS y escritorio.


## Estado de implementación — reconciliación de fuentes primarias

- [x] Flight 12: cronología T+ completada con los tiempos aproximados publicados por SpaceX.
- [x] Flight 13: resultado del Booster corregido a amerizaje brusco, de acuerdo con SpaceX; no queda como «no confirmado».
- [x] Flight 15: la ficha oficial de SpaceX registra la captura tanto del Booster como de la Ship.
- [x] Flight 16: objetivo del 20 de diciembre etiquetado como reportado y sujeto a confirmación; no se presenta como ventana confirmada por SpaceX.
- [x] El catálogo distingue vuelos completados con ficha oficial de objetivos de planificación.
- [x] Caché PWA actualizada a v53.
- [ ] Pendiente: ejecutar validación y pruebas de interfaz en Safari iOS y escritorio.


## Revisión de navegación — fichas de vehículos

- [x] Corregido el patrón de extracción del número de vuelo en los expedientes individuales, para que los enlaces al comparador se generen correctamente.
- [x] Eliminado un registro duplicado del evento de filtrado del historial en portada.
- [x] Añadidas comprobaciones automáticas para evitar regresiones en ambos puntos.
- [x] Caché PWA actualizada a v54.
- [ ] Pendiente: validación automatizada y pruebas reales de navegador/dispositivo.


## Rectificación documental de Flight 15

- [x] Revisión corregida: SpaceX confirma que el Booster abortó la captura y se desvió al Golfo; solo la Ship fue capturada.
- [x] Rectificado el catálogo compartido, el comparador, el historial y la comprobación automática.
- [ ] Pendiente: validar el cambio y realizar prueba de navegador/dispositivo.


## Pruebas de navegador automatizadas

- [x] Se añade una prueba de humo con Chromium para escritorio y viewport móvil.
- [x] Comprueba inventario, vuelos, pruebas, buscador, expediente de vehículo, enlaces profundos del comparador, controles de Mission Control e instalaciones.
- [x] Prueba de humo Chromium superada en GitHub Actions para escritorio y viewport móvil.
- [ ] Pendiente: prueba final manual en Safari del iPhone y navegador de Windows.


## Corrección de Flight 15 — Booster no recuperado

- [x] Se rectifica la atribución errónea de captura del Booster. El comunicado/postvuelo oficial de SpaceX describe el desvío del Booster a una zona de amerizaje en el Golfo de México; la captura en torre corresponde únicamente a Starship.
- [x] El catálogo compartido registra Ship capturada y Booster no recuperado.
- [x] El comparador y las cronologías usan el mismo resultado.
- [x] Se añade una aserción para impedir que el Booster de Flight 15 aparezca como capturado.
- [ ] Pendiente: validar la revisión y ejecutar smoke tests.
