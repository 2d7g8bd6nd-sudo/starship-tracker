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
2. Configurar solo la clave pública en push.js. En el entorno HTTPS de pruebas, conceder permiso y guardar la suscripción privada fuera del repositorio.
3. Copiar scripts/push.cjs al directorio privado. Definir VAPID_PUBLIC, VAPID_PRIVATE, VAPID_CONTACT (mailto), SUBSCRIPTION_PATH y STATE_PATH con rutas privadas para la suscripción y el estado. No subir estos archivos a Pages.
4. Ejecutar node push.cjs periódicamente, sin solapar ejecuciones. La primera lectura crea la referencia sin enviar el histórico. El emisor lee el registro público. Validar la recepción de una novedad en el dispositivo antes de dar por operativa la entrega.

El acceso a FAA NMS y la respuesta RSS de NAVCEN requieren validación independiente. Un registro vacío no acredita que el espacio aéreo o marítimo esté libre.
