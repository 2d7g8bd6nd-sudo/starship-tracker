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
- Un único workflow programado, `.github/workflows/update-data.yml`, consulta y publica el contador oficial de SpaceX cada cinco minutos (mínimo admitido por GitHub Actions) y ejecuta el recolector documental.
- El pipeline ejecuta pruebas, consulta `scripts/update_countdown.py` directamente contra el endpoint oficial de SpaceX, valida JSON y publica `data/countdown.json` y `data/updates.json`.
- El workflow antiguo que ejecutaba `scripts/update_feed.py` se ha retirado para evitar que dos procesos escriban sobre el mismo feed.
- Las fuentes bloqueadas o que requieren credenciales se muestran con su estado real; no se consideran consultadas correctamente ni se sustituyen por datos inventados.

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
