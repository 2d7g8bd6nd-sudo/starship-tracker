# STARSHIP TRACKER

Aplicación web progresiva (PWA) en español para seguir el programa Starship y Super Heavy.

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
