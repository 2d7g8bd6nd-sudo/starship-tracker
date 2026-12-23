# Preparación de Mission Control

La rama design/orbital-view conserva la portada y el reloj. Los tiempos de simulación son educativos. El archivo reproduce hitos con intervalos de lectura uniformes. Las menciones de vehículos requieren revisión antes de cambiar el estado del inventario.

## Pruebas

Ejecutar desde la raíz con Node 22 y Python 3.12.

    node tests/catalog-check.js
    node tests/archive.js
    node tests/trajectory.cjs
    node tests/activity.js
    node tests/push.cjs
    node tests/mission-check.js
    python -m unittest discover -s tests
    python tests/mission-browser.py
    python tests/orbit-3d.py

Las dos últimas requieren Chrome y Playwright. La última necesita acceso al CDN de Cesium. Queda pendiente comprobar WebGL, reanudación, navegación sin conexión y recepción push en un iPhone instalado.

## Push personal opcional

El emisor envía novedades oficiales del registro. Los filtros de pantalla son locales. No hay servidor activo en esta rama.

1. En un directorio privado fuera de la web, instalar web-push con npm y generar un par VAPID con npx web-push generate-vapid-keys.
2. Configurar solo la clave pública en el campo applicationServerKey de data/push-config.json o mediante la variable VAPID_PUBLIC en Actions. En el entorno HTTPS de pruebas, conceder permiso y guardar la suscripción privada fuera del repositorio.
3. Copiar scripts/push.cjs al directorio privado. Definir VAPID_PUBLIC, VAPID_PRIVATE, VAPID_CONTACT (mailto), SUBSCRIPTION_PATH y STATE_PATH con rutas privadas para la suscripción y el estado. No subir estos archivos a Pages.
4. Ejecutar node push.cjs periódicamente, sin solapar ejecuciones. La primera lectura crea la referencia sin enviar el histórico. El emisor lee el registro público. Validar la recepción de una novedad en el dispositivo antes de dar por operativa la entrega.

El acceso a FAA NMS y la respuesta RSS de NAVCEN requieren validación independiente. Un registro vacío no acredita que el espacio aéreo o marítimo esté libre.

## Verificación y límites de la rama

- El reloj y el registro se integraron desde main. El mapa 3D depende de Cesium y Esri. El test de adaptador con dobles se ejecuta con `node tests/globe.cjs`. Las pruebas de navegador se ejecutan por separado con `python tests/layout.py chromium` y `python tests/layout.py webkit`. El flujo guarda las capturas en los artefactos de Actions y solo escribe datos en main si ya se está ejecutando en main.
- La selección FAA se obtiene de https://tfr.faa.gov/tfrapi/exportTfrList y se actualiza al ejecutar el flujo de producción cuando la última consulta tiene 15 minutos o más. La interfaz oculta la lista a los 30 minutos. No acredita cierres de Starship. El acceso a NMS se tramita con la FAA. Si falla NAVCEN se intenta el RSS de Corpus Christi, comprobando el título del canal y las menciones del programa.
- Solo un estado explícito de la misión de SpaceX con hora reciente produce un mensaje de carga. El vocabulario de prueba aún debe contrastarse con el próximo vuelo. El reloj no demuestra por sí solo que se esté cargando propelente. La consulta GPS se acelera durante el vuelo. La reproducción y las predicciones no son GPS.

## Envío personal mediante Actions

Como alternativa al emisor local, configurar la variable VAPID_PUBLIC del repositorio con la clave pública base64url sin relleno. El flujo de main genera data/push-config.json. Tras instalar la app HTTPS, dar permiso y exportar la suscripción en Alertas. Guardar el JSON únicamente en el secreto PUSH_SUBSCRIPTION. Configurar los secretos VAPID_PRIVATE y VAPID_CONTACT. Activar la variable ENABLE_PERSONAL_PUSH con el valor true solo cuando esté listo y usar un único emisor. El envío se limita al flujo programado de producción y a cambios nuevos. Se incluyen cambios del reloj, avisos TFR regionales y novedades oficiales. No se envían notificaciones desde la rama de preparación. La prueba local de recepción simulada no acredita entrega en un dispositivo.

## Comprobaciones de compatibilidad

Si WebGL no arranca, el globo ligero dibuja imágenes Esri en Canvas y permite girar la Tierra. Si tampoco se cargan las imágenes, se mantiene el mapa 2D. Ejecutar `node tests/earth-lite.cjs` para comprobar proyección, hemisferios y cruce del antimeridiano. En Chrome se revisaron las vistas interiores a 320 y 390 píxeles. La prueba de avisos locales se inicia desde Alertas y solo comprueba el dispositivo. Para validar el envío remoto hace falta la suscripción y el emisor configurado.
