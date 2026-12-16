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
