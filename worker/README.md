# Pasarela de telemetría (Cloudflare Worker)

Esta pasarela es el siguiente paso de infraestructura para Starship Tracker. Permite que el navegador consulte un endpoint propio en lugar de depender de que cada feed externo permita CORS.

## Qué hace

- Consulta primero los dos endpoints públicos de SpaceX y después los espejos comunitarios.
- Prioriza siempre una respuesta no vacía de SpaceX frente a las fuentes comunitarias.
- Devuelve el JSON original; no inventa coordenadas, velocidades ni trayectorias.
- Guarda el último JSON no vacío en la caché de Cloudflare durante un máximo de 30 minutos.
- Si todas las fuentes fallan o responden vacías, devuelve el último snapshot válido con estado `stale`; si nunca hubo uno, devuelve `empty`.
- Expone estado, fuente, hora de consulta y diagnóstico en cabeceras HTTP.

## Despliegue

1. Crear un Worker en Cloudflare.
2. Copiar `worker/telemetry-gateway.js` en el editor del Worker o desplegarlo con Wrangler.
3. Configurar la variable de entorno `ALLOWED_ORIGIN` con el origen exacto de GitHub Pages (por ejemplo, `https://<usuario>.github.io`). No añadir rutas ni barra final.
4. Publicar el Worker.
5. Comprobar `https://<nombre-del-worker>.<cuenta>.workers.dev/health` y después `/telemetry`.
6. Copiar la URL publicada terminada en `/telemetry` en `window.STARSHIP_TELEMETRY_GATEWAY_URL`, dentro de `telemetry-config.js`, y dejarla vacía si aún no se ha desplegado.

No se necesita una clave de SpaceX. El Worker no usa secretos ni accede a datos privados.

## Estados

- `live-official-feed`: JSON no vacío obtenido de SpaceX.
- `live-community-mirror`: JSON no vacío obtenido de un espejo comunitario; nunca etiquetarlo como fuente oficial.
- `stale`: último snapshot no vacío conservado porque las fuentes actuales no respondieron o devolvieron datos vacíos.
- `empty`: no hay snapshot previo y ninguna fuente entregó JSON no vacío.

## Límites importantes

La pasarela no garantiza que SpaceX esté publicando posiciones GPS. Un JSON no vacío tampoco equivale por sí solo a una muestra GPS válida: el parser del cliente debe validar vehículo, coordenadas y timestamp. El feed público puede estar vacío fuera de operaciones de vuelo. Los espejos comunitarios son fuentes secundarias.

La caché de Workers es una caché de borde por ubicación; no es una base de datos global duradera. Para retención persistente y auditoría de snapshots entre ubicaciones, el siguiente paso sería enlazar Cloudflare KV o D1.
