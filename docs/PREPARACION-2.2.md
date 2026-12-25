# Starship Tracker 2.2.0

## Ensayo sin publicar

Desde Mission Control, abre Simulacro. Elige Ensayo y recorre los 14 hitos. Al llegar a las recuperaciones se reproduce una maniobra ilustrativa salvo que hayas pedido reducir el movimiento. La pausa y la pérdida de conexión del ensayo son ficticias. Para revisar una maniobra por separado, selecciona vuelo y etapa. Los resultados proceden del catálogo y los movimientos son recreaciones. Cuando no hay recuperación documentada se muestra el resultado escrito. Para reproducir mediciones abre Historial GPS o importa una grabación NDJSON.

En Starbase, comprueba los avisos de acceso, la ventana y las horas de previsión. Los cambios del reloj solo se conservan en la página abierta. La lista de comprobaciones no determina si se puede lanzar. FAA, FCC y USCG pueden tener cobertura parcial. El mapa agrupa vehículos por su última ubicación documentada, sin atribuirles coordenadas individuales. Ver ambas abre dos reproductores externos. En iOS el sistema puede limitar la reproducción simultánea.

## Verificación

Las pruebas de Mission Control simulan un vuelo con señales independientes, una pérdida, una recuperación y un cambio de misión. El grabador solo acepta porcentajes explícitos de 0 a 100 en lox_pct, lox_percent, ch4_pct o methane_percent. Los estados individuales de motores deben ser booleanos en engine_states. Sin estos campos no se estiman niveles ni encendidos a partir del reloj.

El flujo de preparación verifica enlaces locales, pruebas de navegador y la pasarela con datos aislados. El flujo semanal de enlaces se activa cuando llegue a la rama principal. Reintenta errores 404 y 410 y deja constancia de las respuestas bloqueadas. No valida el contenido de un vídeo ni enlaces generados en tiempo de ejecución.

Antes de publicar, probar en iPhone físico la reproducción, el regreso desde segundo plano y los controles de cámara. La entrega push real requiere una suscripción de prueba autorizada. La recepción simultánea de GPS de vuelo requiere muestras recientes de la misión correspondiente.
