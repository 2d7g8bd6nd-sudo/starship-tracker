# STARSHIP TRACKER — Arquitectura del proyecto

## Objetivo
Aplicación independiente, en español y multiplataforma, para seguir Starship y Super Heavy con trazabilidad de fuentes. La interfaz nunca debe presentar estimaciones, simulaciones o seguimiento de terceros como telemetría oficial.

## Arquitectura objetivo (progresiva)
1. **Presentación (GitHub Pages):** PWA estática, HTML/CSS/JavaScript modular. La web consume instantáneas JSON públicas; no contiene credenciales.
2. **Ingesta (GitHub Actions):** tareas programadas y manuales consultan fuentes públicas oficiales, normalizan los resultados, validan el esquema y publican cambios en `data/`. Las tareas deben ser idempotentes, registrar errores y respetar límites/rate limits.
3. **Datos normalizados:** registros con identificador estable, categoría, fuente, URL directa, fechas de publicación/consulta, nivel de evidencia y resumen. Conservar fecha original y no sobrescribir la procedencia.
4. **Servicios de dominio:** vuelos, vehículos, pruebas, infraestructura, regulación, avisos aeronáuticos/marítimos y eventos de misión.
5. **Visualización:** Mission Control, inventario de vehículos, historial/comparador y centro de alertas leen el mismo contrato de datos.
6. **Evolución:** si la escala o las necesidades lo justifican, migrar la ingesta a una API/base de datos gestionada sin rehacer la interfaz ni los contratos JSON.

## Centro de inteligencia de misión
- `intelligence.html` y `intelligence.js` consumen el mismo feed público `data/updates.json` que el centro de alertas.
- La vista presenta métricas de cobertura, estado de conectores, cronología documental y filtros por categoría/fuente.
- Los contadores distinguen consultas completadas, integraciones pendientes y fuentes bloqueadas. Una consulta `ok` con cero resultados no se interpreta como ausencia de actividad.
- Cada registro conserva fecha de publicación, fecha de consulta, fuente, nivel de evidencia y enlace original. La interfaz no infiere una autorización de lanzamiento a partir de un trámite, NOTAM o aviso marítimo.

## Fuentes y jerarquía
- **Primarias oficiales:** SpaceX; FAA; FCC; NASA; Federal Register; USCG/NAVCEN y autoridades responsables de avisos.
- **Seguimiento independiente:** fuentes especializadas, siempre etiquetadas como independientes y sin convertirlas en confirmación oficial.
- Una fuente oficial puede confirmar la existencia de un documento o aviso, pero no necesariamente el estado físico de un vehículo ni la autorización final de una operación.

## Niveles de evidencia
- `official`: publicación directa de organismo/empresa responsable.
- `documented`: documento primario localizado y enlazado.
- `independent`: observación o seguimiento especializado no oficial.
- `estimate`: cálculo o inferencia; nunca se mezcla con hechos confirmados.
- `simulation`: visualización didáctica; nunca telemetría.

## Contrato de cada registro
Cada novedad debe conservar como mínimo:
`id`, `category`, `title`, `summary`, `source_name`, `source_type`, `evidence_level`, `url`, `published_at`, `retrieved_at`.
Campos opcionales: `flight_id`, `vehicle_id`, `event_type`, `status`, `location`, `supersedes`.

## Reglas de calidad
- No inventar fechas, ventanas, telemetría, estados o identificadores de vehículos.
- Diferenciar fecha objetivo, ventana publicada, licencia ambiental, licencia de operador y autorización específica.
- Un NOTAM o aviso marítimo no equivale por sí solo a licencia de lanzamiento.
- Guardar hora en ISO 8601 UTC y mostrar localización horaria al usuario.
- Deduplicar por URL/ID de origen y conservar el historial de cambios.
- Mostrar cuándo se consultó por última vez cada fuente y cuándo falló la actualización.
- Si no hay datos, mostrar «Sin datos disponibles», no ceros ni valores ficticios.
- La simulación del mapa debe llevar una etiqueta persistente.
- Validar enlaces HTTP(S), fechas y categorías antes de publicar.

## Fases de desarrollo
1. Contratos de datos, catálogo de fuentes y documentación (actual).
2. Ingesta automática y validación de SpaceX/NASA/Federal Register.
3. Integraciones regulatorias FAA/FCC y avisos aeronáuticos/marítimos.
4. Inventario normalizado de vehículos, pruebas e infraestructura.
5. Conexión de Mission Control a fuentes de telemetría verificables, si existen.
6. Alertas configurables, pruebas automatizadas, observabilidad y preparación para publicación.

## Integraciones regulatorias en curso
- **FCC EDOCS:** RSS público de publicaciones recientes; filtro estricto por menciones de Starship/SpaceX/Starbase/Boca Chica. No requiere clave.
- **FCC Space Bureau / ICFS:** dos documentos oficiales de referencia sobre la solicitud SAT-LOA-20241218-00288 y su concesión condicionada; no es un feed en directo. ICFS gestiona licencias espaciales.
- **FCC ECFS:** integración opcional de solo lectura por número de expediente. Requiere el secreto `FCC_ECFS_API_KEY` y la variable `FCC_ECFS_DOCKETS`; no se activa con dockets inventados. ECFS contiene comentarios y escritos, no equivale a una decisión de la FCC.
- **FAA NOTAM:** el sistema heredado no se trata como integración vigente. La FAA está migrando a NOTAM Management Service (NMS); solicitar acceso técnico a `7-AWA-NAIMES@faa.gov` y no implementar endpoints hasta recibir su documentación oficial.
- **USCG/NAVCEN:** RSS regional del Golfo sujeto a disponibilidad del servidor; si responde con bloqueo, el estado debe permanecer bloqueado y la cobertura no se puede dar por activa.

## Despliegue actual
La aplicación está alojada en GitHub Pages. Los datos se sirven como JSON estático. No se deben incluir secretos ni tokens en el repositorio público ni en el JavaScript del navegador.


## Globo terrestre 3D y capas de seguimiento (22-12-2026)
- **CesiumJS:** renderizado 3D del globo, cámara interactiva, atmósfera y controles de navegación. La biblioteca y sus estilos se cargan de forma asíncrona para no bloquear Mission Control; mientras carga o si falla el CDN, se conserva el mapa SVG como alternativa.
- **Esri World Imagery:** mosaicos de imágenes satelitales con atribución visible a Esri, Maxar, Earthstar Geographics y colaboradores. El globo usa el elipsoide WGS84; no se afirma disponer de elevación/terreno 3D de alta resolución.
- **Telemetría Starship:** el feed público de SpaceX sigue siendo la fuente primaria. Las muestras GPS recibidas se proyectan como entidades 3D independientes para Ship y Booster, con trazas construidas solo a partir de muestras recibidas.
- **Modelo simulado:** el perfil cinemático preexistente se refleja en el globo como SIM; nunca se mezcla con posiciones GPS.
- **CelesTrak / SGP4:** fuente potencial para objetos orbitales catalogados (p. ej., ISS), no para telemetría ni posición de Starship. La integración de satélites se mantiene separada y pendiente de una capa específica.
- **Launch Library 2:** catálogo complementario de lanzamientos y eventos, sujeto a límite de 15 solicitudes/hora sin clave. No sustituye a SpaceX para la cuenta atrás oficial.
