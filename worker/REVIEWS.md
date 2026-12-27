# Valoraciones 4.2

La web envía únicamente a POST /reviews. El panel de valorar.html#privado consulta GET /reviews y usa PUT /reviews para cambiar el estado con la clave existente de administración. El Worker conserva las valoraciones en la base de datos privada de Archive. El límite por dirección se aplica en Cloudflare y la IP no se guarda en la valoración. El modo anónimo elimina ambos campos de identidad. El texto libre puede contener información personal.

Para activar los avisos, configurar fuera del repositorio los secretos del Worker REVIEWS_TO (buzón de destino), REVIEWS_FROM (remitente autorizado) y RESEND_API_KEY (solo envío). No guardar archivos de secretos en la raíz publicada. Sin los tres parámetros los avisos quedan en cola. Activarlos también enviará los pendientes. El primer intento se inicia al guardar, sin bloquear la respuesta. El temporizador procesa hasta tres avisos por minuto con seis intentos, espera creciente e identificador de idempotencia. La aceptación del proveedor no acredita entrega en bandeja. Los mensajes identificados con correo permiten responder desde el cliente de correo.

Antes de la apertura pública, revisar el aviso de privacidad y los plazos de conservación, comprobar la autorización del remitente y verificar una recepción real. Las pruebas de rama usan datos inventados y no envían correo.

Los estados se guardan en una tabla independiente. Los registros anteriores se muestran como pendientes y de tema general hasta su revisión. El filtro afecta a las tarjetas. Los gráficos siempre incluyen todas las páginas y estados. Las puntuaciones cero cuentan en la media. Para el despliegue, actualizar primero el Worker y luego la interfaz. Una interfaz antigua sigue pudiendo enviar valoraciones.
