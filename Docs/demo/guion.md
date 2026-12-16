# Guion de la demo · Sistema de Compras

El ejemplo de Laura del enunciado, de punta a punta, en vivo y **sin datos de ejemplo**: todo lo que se ve se carga durante la preparación o la demo. Lo maneja **una sola persona con 3 navegadores abiertos** y los mails llegan **a la casilla real** configurada en el `.env`.

Duración estimada: 12 a 15 minutos. Medirla en el ensayo y anotarla acá.

---

## 1. Antes de la presentación

### Levantar la demo

1. Tener el `.env` junto a `compose.demo.yaml` (no se sube al repo: tiene mails reales):

   ```bash
   EMAIL_SOLICITANTE=...   # Laura
   EMAIL_ENCARGADO1=...    # Marta
   EMAIL_ENCARGADO2=...    # Pablo
   EMAIL_SUPERVISOR=...    # Jorge
   EMAIL_GG=...            # Ana (Gerencia General)
   EMAIL_ADMIN=...
   N8N_API_KEY=...         # la misma de back/.env
   ```

2. Arrancar con la base vacía (`-v` borra la base y los adjuntos de la demo; **no** toca n8n):

   ```bash
   docker compose -f compose.demo.yaml down -v
   docker compose -f compose.demo.yaml up --build
   ```

3. Listo cuando el backend dice `Started SolicitudeCompraApplication`. La app está en http://localhost:5173.

**n8n** es el mismo de desarrollo (volumen `n8n_data`): ya tiene los 4 workflows activos y la credencial de Gmail, así que los mails salen sin configurar nada. Comprobarlo una vez en http://localhost:5678 (los 4 workflows en **Active**).

### Los usuarios

Todos entran con la contraseña `demo12345` (o la de `DEMO_PASSWORD`).

| Usuario | Mail | Rol | Sector | En la demo |
|---|---|---|---|---|
| Laura Gómez | `EMAIL_SOLICITANTE` | Solicitante | Recursos Humanos | Pide el pelotero y los globos |
| Marta Sosa | `EMAIL_ENCARGADO1` | Encargada | Compras | Gestiona el pedido |
| Pablo Díaz | `EMAIL_ENCARGADO2` | Encargado | Compras | Quiere tomar el mismo ítem que Marta |
| Jorge Pérez | `EMAIL_SUPERVISOR` | Supervisor | Administración | Primer paso de aprobación |
| Ana López | `EMAIL_GG` | Solicitante | Gerencia General | Segundo paso (aprueba por sector) |
| Administrador | `EMAIL_ADMIN` | Admin | Administración | Las reglas |

Gerencia General no es un rol: el paso de Gerencia lo decide cualquier usuario de ese **sector**, por eso Ana es solicitante.

### Cargar las reglas (una vez, como Admin)

En **Reglas** ya existe `Por defecto` (Supervisor). Crear:

| Regla | Prioridad | Condición | Pasos |
|---|---|---|---|
| Compras chicas | 10 | Monto menor o igual a 50.000 ARS | ninguno: se aprueba sola |
| Compras grandes | 20 | Monto mayor a 500.000 ARS | 1. Supervisor · 2. Sector Gerencia General |

Probarlas con el **simulador**: $30.000 → se aprueba sola; $650.000 → Supervisor y Gerencia; $180.000 → Supervisor.

### Los 3 navegadores (dejarlos así antes de empezar)

Usar tres navegadores distintos (por ejemplo Chrome, Edge y Firefox) o perfiles distintos: cada uno guarda su propia sesión. Guardar las contraseñas en cada uno para no tipear los mails en vivo.

| Navegador | Arranca con | Pantalla abierta | Después pasa a |
|---|---|---|---|
| **N1** | Laura | Nueva solicitud | Ana (acto 4) y Admin (acto 6) |
| **N2** | Marta | Bandeja | — |
| **N3** | Pablo | Bandeja | Jorge (acto 2) |

Y una pestaña con **la casilla de mail** abierta, con la bandeja limpia.

---

## 2. La demo, acto por acto

Los textos entre comillas son una guía de qué decir, no para leer.

### Acto 1 · Laura pide (2 min) · N1

1. En **N1 (Laura)**, **Nueva solicitud**: urgencia **Alta**, fecha dentro de dos semanas.
2. Ítem 1: **Servicio**, categoría nueva **"Alquiler de pelotero"**, cantidad 1, precio estimado **$180.000**.
3. Ítem 2: **Producto**, categoría nueva **"Cotillón"**, detalle "Globos", cantidad 200, precio estimado **$30.000**.
4. **Enviar solicitud**.
5. Pasar al **mail**: llegó "solicitud nueva" a Marta, Pablo y Jorge.

> "Laura organiza el día de la familia. Cada ítem sigue su camino por separado: con $180.000 el pelotero cae en la regla por defecto y le toca al Supervisor; los globos, con $30.000, entran en 'Compras chicas' y se aprueban solos."

### Acto 2 · Dos Encargados, un ítem (1 min) · N2 y N3

1. En **N2 (Marta)** y **N3 (Pablo)**, la Bandeja: los dos ven el pelotero y los globos, la urgencia Alta primero.
2. En **N2**, **Tomar** el pelotero.
3. Mirar **N3**: el pelotero ya figura como de Marta. Si la pantalla todavía no se actualizó, tocar **Tomar** en N3: el sistema le avisa a Pablo que otro Encargado ya lo tomó.

> "Marta y Pablo miran la misma bandeja. Si los dos toman el mismo ítem, gana uno solo: nadie hace la misma compra dos veces."

4. En **N2 (Marta)**, **Tomar** también los globos.
5. En **N3**, cerrar sesión y entrar como **Jorge**. Aprobaciones › **Para decidir** › abrir el pelotero y **dejarlo abierto**.

### Acto 3 · Marta cotiza y el precio cambia en vivo (3 min) · N2 y N3

1. En **N2 (Marta)**, globos › **Rechazar ítem**, motivo: "Hay globos en el depósito".

> "El Encargado también puede frenar algo que no corresponde, explicando por qué. Laura se va a enterar del motivo."

2. Pelotero: no hay proveedores sugeridos (nunca alquilamos uno) › **Dar de alta uno nuevo**: "Peloteros Felices", categoría Alquiler de pelotero.
3. Cargar la cotización: proveedor Peloteros Felices, **pesos**, precio unitario **$650.000**, válida por 30 días. **Elegir**.
4. **Mirar N3 (Jorge) sin tocar nada**: el precio pasa de $180.000 a $650.000 y la cadena cambia de un paso a **Supervisor → Gerencia General**.

> "Jorge no apretó F5. Como el precio pasó los $500.000, ahora entra en 'Compras grandes' y el sistema agregó solo el paso de Gerencia."

**Ojo:** la cotización elegida tiene que ser en **pesos**. Las reglas comparan en la misma moneda: un precio en dólares no cumple "más de $500.000 ARS" y caería en la regla por defecto.

### Acto 4 · Dos aprobaciones (2 min) · N3 y N1

1. En **N3 (Jorge)**, **Aprobar** el pelotero.
2. Pasar al **mail**: llegó "aprobación pendiente" para Gerencia General (Ana).
3. En **N1**, cerrar sesión de Laura y entrar como **Ana**. Aprobaciones › Para decidir › pelotero › **Aprobar**.

> "Mientras se aprobaba, Marta podía seguir hablando con proveedores, pero no comprar. Ahora sí."

### Acto 5 · Compra, orden y aviso a Laura (2 min) · N2

1. En **N2 (Marta)**, el pelotero aparece **para comprar** › **Confirmar compra**: se genera la orden de pedido.
2. **Órdenes** › la orden del pelotero › marcarla **enviada**.
3. Pasar al **mail**: le llegó a Laura el resultado: el pelotero comprado a Peloteros Felices y los globos rechazados por Marta, con el motivo.

> "Laura no persiguió a nadie: el sistema le avisó cuando todo estuvo resuelto."

### Acto 6 · Cambiar una regla sin tocar código (2 min) · N1

1. En **N1**, cerrar sesión de Ana y entrar como **Admin**. **Reglas** › `Por defecto`.
2. Agregar el paso 2: **sector Gerencia General**. Guardar. Con el **simulador** y $200.000: ahora muestra Supervisor → Gerencia General.

> "La empresa decide que todo pase también por Gerencia. Lo cambia el administrador desde acá: sin programador y sin reiniciar nada."

3. Aclarar: **los pedidos que ya estaban en curso siguen con su cadena**; la regla nueva aplica a los ítems que se crean desde ahora.

### Cierre (1 min) · N1

- **Reportes** (Admin): el gasto del pelotero.
- En la solicitud de Laura, el **historial**: quién hizo qué y cuándo.

> "Y eso es todo el recorrido: de un mensaje de WhatsApp a una orden de compra con su historial."

---

## 3. Si algo falla en vivo

| Si pasa esto… | Hacer esto |
|---|---|
| No llega un mail | Seguir con la demo y mostrar el aviso en la app. Después: n8n › Executions (¿falló la credencial de Gmail?). Mirar también Spam |
| El precio no cambia solo en N3 | Recargar la página: el dato está bien guardado. Decir "esto normalmente se ve sin F5" |
| Un navegador perdió la sesión (más de 8 h) | Volver a entrar; por eso las contraseñas guardadas |
| El pelotero quedó con un solo paso | La cotización se eligió en dólares o por menos de $500.000, o falta la regla "Compras grandes". Revisar y elegir una en pesos por $650.000 |
| Los recordatorios no llegan | La `N8N_API_KEY` del `.env` no es la misma que la credencial Header Auth de n8n |
| Algo se rompió del todo | Plan B: capturas o video del ensayo, contando el mismo guion |
| Hay que empezar de cero | `docker compose -f compose.demo.yaml down -v` y `up` (unos 2 minutos con la imagen ya construida) y volver a cargar las reglas |

## 4. Ensayo

- [ ] Ensayo completo con `compose.demo.yaml`, cronometrado: ___ minutos
- [ ] Llegaron los 3 tipos de mail (solicitud nueva, aprobación pendiente, resultado)
- [ ] Capturas o video del plan B
