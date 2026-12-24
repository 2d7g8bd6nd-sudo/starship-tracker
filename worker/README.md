# Pasarela y grabador de Starship Tracker

La pasarela consulta en paralelo las fuentes de SpaceX y los espejos comunitarios. Da prioridad a SpaceX si hay GPS reciente. Las respuestas con datos antiguos se marcan como `stale`. Una respuesta `empty` indica que no se han recuperado muestras. El cliente filtra las posiciones por vuelo, hora e identidad de la etapa.

## Servicios

- `GET /health` comprueba la pasarela. El resultado no certifica que haya GPS en directo.
- `GET /telemetry` devuelve la respuesta original de la fuente seleccionada y cabeceras de diagnóstico.
- `GET /status` informa del último ciclo de grabación y la disponibilidad de la sincronización desde el origen configurado.
- `GET /profile` y `PUT /profile` sincronizan ajustes y favoritos con control de revisiones. Un conflicto devuelve HTTP 409.
- `GET /archive?flight=17&offset=0` obtiene hasta 500 muestras por página. El cliente usa el campo next hasta que sea nulo. El archivo y el perfil requieren autorización privada.
- La tarea de cada minuto consulta SpaceX con la misma lógica que la web. Pages aporta una copia de respaldo con caducidad. Una alarma activa consulta las fuentes GPS durante la ventana de grabación. El almacenamiento SQLite deduplica las muestras por vuelo, etapa y tiempo GPS.

- El acceso privado a /push usa la misma clave que el perfil. GET devuelve la clave VAPID pública y el estado. PUT registra el dispositivo y sus categorías. DELETE retira la suscripción. POST /push/test solicita un aviso remoto de prueba con un límite de uno cada 30 segundos.

## Validación y despliegue

El ensayo de la rama usa Wrangler en modo de simulación y Miniflare con datos de prueba. Ver [.github/workflows/prepare-check.yml](../.github/workflows/prepare-check.yml).

Para desplegar se necesita el repositorio completo con el módulo compartido telemetry.js, las vinculaciones de wrangler.toml y la migración de SQLite. Usar el flujo de despliegue de main tras aprobar la publicación. Revisar la [guía de configuración y pruebas](../docs/PREPARACION-2.1.md) antes de activar la sincronización. No incluir claves ni suscripciones en archivos del repositorio.

Después del despliegue, comprobar desde Operaciones la hora del último ciclo de grabación y el acceso al perfil. Verificar los datos GPS en una emisión real del vuelo correspondiente.
