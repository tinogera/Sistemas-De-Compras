# n8n: workflows de avisos y recordatorios

Los workflows de esta carpeta mandan los mails del sistema. n8n los recibe del backend por webhook (`solicitud-creada`, `solicitud-lista`, `encargado-desasignado`, `aprobacion-pendiente`) o los dispara solo (recordatorios diarios, 9:00 hs de Argentina). Los mails de prueba se ven en Mailpit.

| Archivo | Disparador | Qué hace |
|---|---|---|
| `aviso-solicitud-nueva.json` | webhooks `solicitud-creada` y `encargado-desasignado` | Avisa a los Encargados |
| `resultado-solicitante.json` | webhook `solicitud-lista` | Mail al solicitante con el resultado de cada ítem |
| `aviso-aprobacion-pendiente.json` | webhook `aprobacion-pendiente` | Mail al aprobador al que le toca decidir |
| `recordatorios-diarios.json` | Lunes a viernes 9:00 | Dos ramas: los ítems sin resolver (al Encargado) y las aprobaciones que esperan (a quienes pueden aprobar, nunca al que pidió). En las dos: pide los recordatorios al backend, manda los mails y avisa que los envió. Ritmo: urgencia Alta cada 3 días, Media y Baja cada 3 semanas |

## Puesta en marcha

1. Completar `back/.env` (tomar `back/.env.example` de modelo). Para n8n y Mailpit: `PORT_N8N`, `PORT_WEB_N8N`, `SMTP`, `N8N_WEBHOOK_URL`, `N8N_API_KEY` y, si se quiere firmar los webhooks, `N8N_WEBHOOK_SECRET`.
2. Desde `back/`: `docker compose up -d n8n mailpit`.
   - n8n: http://localhost:5678 (la primera vez pide crear el usuario dueño).
   - Mailpit: http://localhost:8025 (acá se ven los mails).
3. En n8n, **Import from File** con cada JSON de esta carpeta.
4. Crear las dos credenciales (Credentials → Create) y asignarlas en los nodos que las piden:
   - **SMTP**: host `mailpit`, puerto `1025`, sin usuario ni contraseña, SSL/TLS apagado. Se usa en los nodos Send Email.
   - **Header Auth**: nombre `X-API-Key`, valor el mismo `N8N_API_KEY` del `.env`. Se usa en los cuatro nodos HTTP Request de `recordatorios-diarios`.
5. Activar los 4 workflows (switch **Active**). Con el workflow inactivo, `/webhook/...` no responde.

## Mandar los mails de verdad (Gmail)

Por defecto los mails quedan en Mailpit. Para que lleguen a casillas reales:

1. Poner los mails reales de los usuarios de prueba en `back/.env` (`EMAIL_SOLICITANTE`, `EMAIL_ENCARGADO`, `EMAIL_SUPERVISOR`, `EMAIL_ADMIN`, `EMAIL_GG`). Se aplican al crear los usuarios, o sea, con la base vacía. Si ya existen, cambiarles el mail desde Admin → Usuarios. No ponerlos en el código: el repo es público.
2. En la cuenta de Gmail que va a mandar los mails: activar la **verificación en dos pasos** y crear una **contraseña de aplicación** (Cuenta de Google → Seguridad → Contraseñas de aplicaciones). Conviene una cuenta @gmail.com: en las cuentas institucionales suele estar bloqueado.
3. En `back/.env`, poner `MAIL_REMITENTE=Sistema de Compras <tu.cuenta@gmail.com>` (la misma cuenta de Gmail) y recrear n8n con `docker compose up -d n8n`. Los cuatro workflows toman el remitente de esa variable; si está vacía, usan `compras@sistema.local`.
4. En n8n, abrir la credencial SMTP que usan los nodos Send Email y cambiarla por: host `smtp.gmail.com`, puerto `465`, SSL/TLS **prendido**, usuario la dirección de Gmail, contraseña la de aplicación (16 letras, sin espacios). Guardar con **Test** para verificar que conecta.
5. Gmail manda todo como la cuenta de la credencial. Los mails pueden caer en Spam las primeras veces.

Para volver a Mailpit: host `mailpit`, puerto `1025`, sin usuario ni contraseña, SSL/TLS apagado.

## Cosas a tener en cuenta

- El backend corre fuera de Docker, así que n8n lo llama como `http://host.docker.internal:8080`. Si el backend escucha en otro puerto, poner `BACKEND_URL=http://host.docker.internal:<puerto>` en `back/.env` y recrear n8n.
- Los links a la aplicación en los mails apuntan a `http://localhost:5173`; cambiarlo en `aviso-aprobacion-pendiente` si el front corre en otro puerto.
- Si n8n está caído, el backend deja el evento pendiente y lo reintenta (no se pierden avisos).
- Nunca escribir la API key dentro de un nodo: se exporta con el workflow. Antes de commitear, revisar: `grep -i -E "password|apikey|x-api-key" n8n/workflows/*.json`.
- Si alguien cambia un workflow en n8n, tiene que volver a exportarlo (menú **…** → **Download**) a esta carpeta, con el mismo nombre de archivo, y subirlo en su PR.
