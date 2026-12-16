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
- En el apartado de pruebas, cada ensayo podrá incluir un enlace directo al vídeo oficial publicado por SpaceX cuando exista.
- Cuando la fuente permita una inserción fiable, mostrar el vídeo integrado; si no, presentar una tarjeta con miniatura, título, fecha, fuente y botón/enlace para abrir el vídeo original.
- Priorizar el reproductor o publicación original de SpaceX (por ejemplo, vídeo oficial o publicación oficial enlazada). No descargar ni volver a alojar vídeos de terceros.
- Si solo existe cobertura independiente, etiquetarla claramente como tal y enlazar la fuente original; nunca presentarla como vídeo oficial.
- Metadatos previstos por prueba: tipo de ensayo, vehículo asociado si está confirmado, fecha, resultado/estado, URL del vídeo, plataforma de origen, nivel de evidencia y fecha de consulta.
- Si no se encuentra vídeo, mostrar «Vídeo no localizado» y mantener el registro de la prueba sin inventar enlaces ni miniaturas.
- Revisar derechos de reproducción, privacidad, disponibilidad del embed y rendimiento móvil. El vídeo debe cargar bajo demanda y no ralentizar la página.
