# Starship Tracker 2.1 · Preparación y verificación

Rama de pruebas. Los cambios solo llegan a la web pública después de su integración y despliegue. La pasarela usa el Worker del proyecto. La sincronización privada y los avisos necesitan configuración aparte.

## 1. Preparación del próximo vuelo

- El flujo de actualización de main consulta la cuenta atrás periódicamente. Intenta actualizar las restricciones FAA y los accesos municipales cuando el registro tiene al menos 15 minutos. Cada fuente conserva su propia fecha y se reintenta por separado si falla. Los documentos se comprueban aproximadamente cada tres horas. Las ejecuciones programadas pueden retrasarse.
- Confirmar que data/airspace.json contiene access después de actualizar. Revisar la vigencia en Starbase y contrastar las órdenes en la fuente municipal. Para ECFS configurar el secreto FCC_ECFS_API_KEY y la variable FCC_ECFS_DOCKETS. Ninguna alerta equivale por sí sola a una autorización del vuelo.
- El despliegue del Worker desde main requiere los secretos CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID y la variable STARSHIP_TRACKER_ORIGIN con el origen exacto de Pages. Antes de desplegar verificar que la cuenta admite Durable Objects con SQLite y revisar sus límites. El servicio programado consulta el contador directamente en SpaceX cada minuto. El archivo de Pages solo sirve de respaldo y caduca a los seis minutos. Si la fuente oficial responde sin una misión válida, se indica la espera. Una copia anterior no puede reactivar una pausa o una cancelación. El registro empieza a partir de T−15 min con un contador reciente o en fase de vuelo admitida. Durante la grabación programa otra consulta cinco segundos después de cada ciclo. Solo admite GPS reciente con identificador de vuelo coincidente. Si el contador caduca, deja de grabar. Revisar el estado y la hora en Operaciones. Los datos se guardan en SQLite sin borrado automático.
- En Operaciones, tras iniciar sesión, descargar el vuelo como NDJSON para abrirlo en Mission Control. El límite por descarga es de 50 000 muestras y 24 MB. Conservar copias antes de eliminar el almacenamiento. El grabador local opcional services/recorder.service es independiente y escribe en /var/lib/starship-gps.
- Para usar los avisos personales de 2.1.1 en iPhone, abrir la web instalada en la pantalla de inicio. Ir a Avisos y documentación, conectar con la clave personal y seleccionar categorías. Pulsar «Activar en este dispositivo», conceder permiso y usar «Probar aviso remoto». El proveedor puede aceptar el envío sin que aparezca la notificación. Confirmar la recepción en el teléfono. Cerrar la sesión conserva la suscripción. El botón de desactivación la retira del servidor.
- La primera conexión privada a /push genera el par VAPID en el almacenamiento privado de Cloudflare. No copiarlo a Pages. Solo se conserva una suscripción. Sustituirla requiere confirmación. Evitar activar al mismo tiempo el emisor anterior de Actions. Los avisos de lanzamiento usan el reloj del grabador. Las demás categorías dependen de la actualización de los registros públicos.

## 2–4. Exploración, Starbase y estadísticas

En Raptor se pueden girar los modelos y recorrer las escenas de separación y captura. Las dimensiones interiores y maniobras son ilustrativas. La escala de cohetes compara alturas. En Starbase el vídeo es opcional y depende del canal. El mapa y el historial muestran la última evidencia registrada de cada vehículo. La previsión NWS no determina la viabilidad del lanzamiento.

En Operaciones los recuentos se agrupan por generación del vehículo y fase. Los vuelos sin cifras se excluyen del denominador. Consultar los enlaces de cada registro antes de añadir otros. La capacidad de diseño y la carga realmente transportada son métricas distintas.

## 5. Perfil y clientes móviles

La personalización local funciona sin cuenta. La versión 2.1.1 permite un único perfil privado. El proyecto guarda solo la huella SHA-256 de una clave personal aleatoria de 256 bits en worker/owner.mjs. Guardar la clave en un gestor de contraseñas y evitar enviarla en enlaces o mensajes. Si se extravía o queda expuesta, definir un secreto TRACKER_TOKEN nuevo de alta entropía en Cloudflare. Este secreto tiene prioridad sobre la huella y debe mantenerse para evitar que vuelva a ser válida la clave anterior. Para bloquear el acceso temporalmente, definir TRACKER_TOKEN como disabled. Si se sospecha un acceso ajeno, retirar también el dispositivo registrado. Verificar el origen permitido antes de desplegar.

Introducir la clave en Operaciones. Solo se conserva en memoria mientras se usa esa pantalla. Se sincronizan ajustes y favoritos. Probar desde dos navegadores y elegir la copia que se desea conservar al detectar diferencias. El servidor de Node en services/profile.cjs es una alternativa de desarrollo independiente para probar el perfil.

- iOS 17 o superior. En macOS ejecutar xcodegen generate dentro de native/ios, abrir StarshipTracker.xcodeproj, configurar firma y los identificadores de ambos destinos y probar la app, el widget y la actividad de bloqueo. La app actualiza la actividad en primer plano. La actividad marca el dato caducado al vencer su vigencia. No incluye actualizaciones remotas APNs.
- Android. Con JDK 17, SDK 36 y Gradle 8.13 ejecutar gradle :app:assembleDebug en native/android. Probar inicio, pérdida de red, vuelta al primer plano y apertura de enlaces.
- Ambos clientes tienen portada nativa y enlazan con las secciones públicas. Antes de distribuir, verificar en dispositivos reales, completar iconos y fichas, revisar privacidad, permisos y derechos, firmar y validar los paquetes. Ver LEGAL_CHECKLIST.md.

## Pruebas sin publicar

Desde la raíz, con Python, Playwright y los navegadores instalados, ejecutar en Bash

```bash
set -e
npm ci --prefix worker --ignore-scripts --no-audit --no-fund
python -m unittest discover -s tests
for test in tests/*.cjs tests/{activity,archive,catalog-check,mission-check}.js; do node "$test"; done
python tests/starbase-browser.py
TRACKER_WEBKIT=1 python tests/starbase-browser.py
python tests/layout.py chromium
python tests/layout.py webkit
```

Las pruebas aisladas simulan respuestas de red y no envían notificaciones. Comprobar la disponibilidad de las fuentes y la entrega al dispositivo por separado.


La comprobación de la rama ejecuta también la pasarela empaquetada con Miniflare y respuestas locales. Ver .github/workflows/prepare-check.yml para reproducir el ensayo. Los trabajos de mobile-check.yml compilan sin publicar en las tiendas.
