# Starship Tracker 2.1 · Preparación y verificación

Rama de pruebas. Los cambios solo llegan a la web pública después de su integración y despliegue. Los servicios privados se instalan por separado.

## 1. Preparación del próximo vuelo

- El flujo de actualización de main consulta la cuenta atrás periódicamente. Intenta actualizar las restricciones FAA y los accesos municipales cuando el registro tiene al menos 15 minutos. Si falla la descarga de la FAA puede retrasarse también la consulta municipal. Los documentos se comprueban aproximadamente cada tres horas. Las ejecuciones programadas pueden retrasarse.
- Confirmar que data/airspace.json contiene access después de actualizar. Revisar la vigencia en Starbase y contrastar las órdenes en la fuente municipal. Para ECFS configurar el secreto FCC_ECFS_API_KEY y la variable FCC_ECFS_DOCKETS. Ninguna alerta equivale por sí sola a una autorización del vuelo.
- En un servidor persistente con Node 22 en /usr/bin/node, copiar el proyecto a /opt/starship-tracker. Instalar services/recorder.service en /etc/systemd/system y ejecutar systemctl daemon-reload y systemctl enable --now recorder.service. Comprobar journalctl -u recorder y el espacio disponible en /var/lib/starship-gps. Programar copias privadas y rotación según capacidad.
- El servicio revisa el contador cada 30 segundos. Inicia el registro desde T−15 min con un contador reciente o en fase de vuelo admitida. Solo guarda muestras identificadas con el vuelo correcto. Un contador obsoleto interrumpe el registro. Ensayar antes del lanzamiento con tests/record.cjs. Verificar los archivos durante una emisión y conservar todas las partes.
- Para avisos personales, guardar VAPID_PUBLIC como variable de Actions y VAPID_PRIVATE y VAPID_CONTACT como secretos. Tras actualizar data/push-config.json, abrir la PWA instalada en el iPhone, activar las categorías y guardar la suscripción exportada en el secreto PUSH_SUBSCRIPTION. Activar ENABLE_PERSONAL_PUSH=true como variable. Comprobar recepción con la aplicación cerrada durante un cambio real. Repetir la inscripción al cambiar de dispositivo o categorías. No subir secretos al repositorio.

## 2–4. Exploración, Starbase y estadísticas

En Raptor se pueden girar los modelos y recorrer las escenas de separación y captura. Las dimensiones interiores y maniobras son ilustrativas. La escala de cohetes compara alturas. En Starbase el vídeo es opcional y depende del canal. El mapa y el historial muestran la última evidencia registrada de cada vehículo. La previsión NWS no determina la viabilidad del lanzamiento.

En Operaciones los recuentos se agrupan por generación del vehículo y fase. Los vuelos sin cifras se excluyen del denominador. Consultar los enlaces de cada registro antes de añadir otros. La capacidad de diseño y la carga realmente transportada son métricas distintas.

## 5. Perfil y clientes móviles

La personalización local funciona sin cuenta. Para sincronizar un único perfil privado, instalar services/profile.service como el grabador. Crear /etc/starship-profile.env con permisos 0600 y dos líneas, TRACKER_ORIGIN=https://2d7g8bd6nd-sudo.github.io y TRACKER_TOKEN con un secreto aleatorio de al menos 32 caracteres. El servicio escribe en /var/lib/starship-profile. Exponer exclusivamente /profile mediante un proxy HTTPS hacia 127.0.0.1 puerto 8787. Limitar solicitudes y evitar registrar cabeceras de autorización. Configurar la URL HTTPS completa en account.js sin incluir la clave. Reiniciar el servicio y probar desde dos navegadores con revisiones distintas.

La clave se introduce en Operaciones y se conserva en memoria mientras se usa esa pantalla. Solo se sincronizan ajustes y favoritos. Al detectar versiones distintas, escoger la copia que se desea conservar. Para revocar el acceso, rotar la clave y reiniciar el servicio.

- iOS 17 o superior. En macOS ejecutar xcodegen generate dentro de native/ios, abrir StarshipTracker.xcodeproj, configurar firma y los identificadores de ambos destinos y probar la app, el widget y la actividad de bloqueo. La app actualiza la actividad en primer plano. La actividad marca el dato caducado al vencer su vigencia. No incluye actualizaciones remotas APNs.
- Android. Con JDK 17, SDK 36 y Gradle 8.13 ejecutar gradle :app:assembleDebug en native/android. Probar inicio, pérdida de red, vuelta al primer plano y apertura de enlaces.
- Ambos clientes tienen portada nativa y enlazan con las secciones públicas. Antes de distribuir, verificar en dispositivos reales, completar iconos y fichas, revisar privacidad, permisos y derechos, firmar y validar los paquetes. Ver LEGAL_CHECKLIST.md.

## Pruebas sin publicar

Desde la raíz, con Python, Playwright y los navegadores instalados, ejecutar en Bash

```bash
set -e
python -m unittest discover -s tests
for test in tests/*.cjs tests/{activity,archive,catalog-check,mission-check}.js; do node "$test"; done
python tests/starbase-browser.py
TRACKER_WEBKIT=1 python tests/starbase-browser.py
python tests/layout.py chromium
python tests/layout.py webkit
```

Las pruebas aisladas simulan respuestas de red y no envían notificaciones. Comprobar la disponibilidad de las fuentes y la entrega al dispositivo por separado.
