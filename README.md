# Propuesta de callback de pruebas

Prototipo local no desplegado: GET `/` o `/webhook` verifica el desafío; POST valida HMAC SHA-256 del cuerpo original y remite el JSON a n8n por HTTPS con bearer. Requiere `VERIFY_TOKEN`, `META_APP_SECRET`, `N8N_WEBHOOK_URL`, `N8N_ALLOWED_HOST` y `N8N_BEARER_TOKEN` como variables privadas de ejecución en Coolify. GET `/healthz` comprueba que el proceso responde, sin comprobar n8n o Meta. Los secretos no deben incluirse en Git, URL ni registros.

Antes de activarlo: acordar contrato y endpoint de recepción n8n separado del endpoint de envío, restringir acceso y retención, comprobar asociación WABA/empresa y persistencia durable e idempotente. Un 2xx de n8n solo confirma su respuesta HTTP, no garantiza persistencia ni envío; un fallo de red puede producir duplicados con reintentos de Meta. Este prototipo no implementa cola durable, aislamiento por empresa, interfaz, token de acceso Meta ni envío de WhatsApp. No usar con datos reales hasta resolverlos.
This Line is created to demostrate the git-hub command.

Esto me gusta Mucho lo puedes entender.
<<<<<<< HEAD
Si estuvieras aqui yo seria tan feliz, esto es lo mejor que tenemos en este preciso momento.
=======
Entiendo yo tambien.
>>>>>>> da7f9b8bc31300ad9a746c4b367c6c1ed764929f
Hola como estas
