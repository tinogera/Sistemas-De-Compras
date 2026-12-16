# Guion de la demo · Sistema de Compras

El ejemplo de Laura del enunciado, de punta a punta, en vivo. Lo maneja **una sola persona con 3 navegadores abiertos** y los mails llegan **a una casilla real de Gmail**.

Duración estimada: 12 a 15 minutos. Medirla en el ensayo y anotarla acá.

---

## 1. Antes de la presentación (una vez, con tiempo)

### Levantar la demo con los datos cargados

1. Crear un `.env` junto a `compose.demo.yaml` (no se sube al repo: tiene un mail real):

   ```bash
   DEMO_EMAIL_BASE=la.cuenta.de.la.demo@gmail.com
   ```

2. Arrancar de cero (`-v` borra la base anterior, así la carga corre de nuevo):

   ```bash
   docker compose -f compose.demo.yaml down -v
   docker compose -f compose.demo.yaml up --build
   ```

3. Esperar en el log del backend `DATOS_DEMO: datos de la demo cargados.` (tarda unos 30 segundos después de `Started`). Si aparece `DATOS_DEMO: la carga se cortó a la mitad`, el mensaje dice qué evento quedó trabado: corregir y repetir desde el paso 2.

4. Configurar n8n para que mande por Gmail: cargar los workflows ([README › Workflows de n8n](../../README.md#workflows-de-n8n)) y poner la credencial SMTP de Gmail con una contraseña de aplicación ([n8n/README › Mandar los mails de verdad](../../n8n/README.md)). Probar la credencial con **Test**.

   Durante la carga de datos los avisos están apagados a propósito: no llega ningún mail de las solicitudes de ejemplo.

### Los usuarios

Gerencia General no es un rol: el paso de Gerencia lo decide cualquier usuario de ese **sector**, por eso Jorge y Ana son solicitantes.

Todos tienen la contraseña `demo12345` (o la de `DEMO_PASSWORD`). Cada mail es la cuenta base con un alias: con `DEMO_EMAIL_BASE=demo@gmail.com`, Laura es `demo+laura@gmail.com`. **Todos los avisos llegan a la misma casilla de Gmail**, cada uno dirigido a su alias.

| Usuario | Mail (alias) | Rol | Sector | En la demo |
|---|---|---|---|---|
| Laura Gómez | `+laura` | Solicitante | Recursos Humanos | Pide el pelotero y los globos |
| Marta Sosa | `+marta` | Encargada | Compras | Gestiona el pedido de Laura |
| Pablo Díaz | `+pablo` | Encargado | Compras | Le gana (o le pierde) a Marta un ítem |
| Sofía Torres | `+sofia` | Supervisora | Administración | Primer paso de aprobación |
| Jorge Pérez | `+jorge` | Solicitante | Gerencia General | Segundo paso (aprueba por sector) |
| Ana López | `+ana` | Solicitante | Gerencia General | Podría aprobar en lugar de Jorge |
| Diego Ruiz | `+diego` | Solicitante | Sistemas | Tiene solicitudes de ejemplo |
| Carla Méndez | `+carla` | Solicitante | Administración | Tiene solicitudes de ejemplo |
| Admin de la demo | `+admin` | Admin | Administración | Cambia la regla en vivo |

### Lo que ya está cargado

- **Reglas:** `Compras chicas` (hasta $50.000: se aprueba sola), `Compras grandes` (más de $500.000: Supervisor y después Gerencia General) y `Por defecto` (Supervisor).
- **Catálogo:** 7 categorías conocidas, 7 proveedores (uno inactivo) y la categoría NUEVA "Plantas de interior" esperando que un Encargado la confirme. No hay categoría ni proveedor de peloteros: es a propósito (paso 4 del enunciado).
- **Solicitudes, una por estado:**

  | De | Qué | Estado | Para mostrar |
  |---|---|---|---|
  | Diego | 2 notebooks | En revisión | Cadena a medio aprobar: Sofía aprobó, falta Gerencia. Cotización en dólares y en pesos |
  | Carla | Resmas y una licencia | En revisión | Resmas aprobadas, "para comprar"; la licencia en dólares espera a Sofía |
  | Diego | Sillas y café | Lista | Sillas compradas con la orden sin enviar; café con precio a mano y orden enviada |
  | Carla | Aire acondicionado y tóner | Cerrada | Compra con cargo de envío; tóner rechazado por Sofía con motivo |
  | Laura | Banderines | Cancelada | La canceló ella antes de que la tomaran |
  | Carla | Plantas de interior | En revisión | Sin tomar, con categoría nueva. **Se usa en el acto 1** |

  Con eso los reportes, las órdenes y el historial ya muestran datos.

### Los 3 navegadores (dejarlos así antes de empezar)

Usar tres navegadores distintos (por ejemplo Chrome, Edge y Firefox) o perfiles distintos: cada uno guarda su propia sesión. Guardar las contraseñas en cada uno para no tipear los alias en vivo.

| Navegador | Arranca con | Pantalla abierta | Después pasa a |
|---|---|---|---|
| **N1** | Laura | Nueva solicitud | Jorge (acto 4) y Admin (acto 6) |
| **N2** | Marta | Bandeja | — |
| **N3** | Pablo | Bandeja | Sofía (acto 2) |

Y una pestaña con **Gmail** abierto en la cuenta de la demo, con la bandeja vacía (archivar lo anterior).

---

## 2. La demo, acto por acto

Los textos entre comillas son una guía de qué decir, no para leer.

### Acto 1 · Dos Encargados, un ítem (1 min) · N2 y N3

1. En **N2 (Marta)** y **N3 (Pablo)**, abrir la Bandeja: los dos ven "Plantas de interior" sin asignar.
2. En **N2**, tocar **Tomar**.
3. Mirar **N3**: el ítem ya figura como de Marta. Si la pantalla todavía no se actualizó, tocar **Tomar** en N3: el sistema le avisa a Pablo que otro lo tomó.

> "Marta y Pablo miran la misma bandeja. Si los dos toman el mismo ítem, gana uno solo: nadie hace la misma compra dos veces."

4. En **N3**, cerrar sesión y entrar como **Sofía**. Dejar abierta **Aprobaciones**.

### Acto 2 · Laura pide (2 min) · N1

1. En **N1 (Laura)**, **Nueva solicitud**: urgencia **Alta**, fecha dentro de dos semanas.
2. Ítem 1: **Servicio**, categoría nueva **"Alquiler de pelotero"** (escribirla: no existe), cantidad 1, precio estimado **$180.000**.
3. Ítem 2: **Producto**, categoría **Cotillón**, "Globos", cantidad 200, precio estimado **$30.000**.
4. **Enviar solicitud**.
5. Pasar a **Gmail**: llegó "solicitud nueva" para los Encargados y la Supervisora.

> "Laura organiza el día de la familia. Cada ítem sigue su camino por separado: con $180.000 el pelotero cae en la regla por defecto y le toca a Sofía; los globos, con $30.000, entran en 'Compras chicas' y se aprueban solos."

6. En **N3 (Sofía)**, Aprobaciones › **Para decidir**: aparece el pelotero. Abrirlo y **dejarlo abierto**.

### Acto 3 · Marta cotiza y el precio cambia en vivo (3 min) · N2 y N3

1. En **N2 (Marta)**, Bandeja: están el pelotero y los globos, la urgencia Alta primero. **Tomar** los dos.
2. Globos › **Rechazar ítem**, motivo: "Hay globos en el depósito".

> "El Encargado también puede frenar algo que no corresponde, explicando por qué. Laura se va a enterar del motivo."

3. Pelotero: no hay proveedores sugeridos (nunca alquilamos uno) › **Dar de alta uno nuevo**: "Peloteros Felices", categoría Alquiler de pelotero.
4. Cargar la cotización: proveedor Peloteros Felices, **pesos**, precio unitario **$650.000**, válida por 30 días. **Elegir**.
5. **Mirar N3 (Sofía) sin tocar nada**: el precio pasa de $180.000 a $650.000 y la cadena cambia de un paso a **Supervisor → Gerencia General**.

> "Sofía no apretó F5. Como el precio pasó los $500.000, ahora entra en 'Compras grandes' y el sistema agregó solo el paso de Gerencia."

**Ojo:** la cotización elegida tiene que ser en **pesos**. Las reglas comparan en la misma moneda: un precio en dólares no cumple "más de $500.000" y caería en la regla por defecto.

### Acto 4 · Dos aprobaciones (2 min) · N3 y N1

1. En **N3 (Sofía)**, **Aprobar** el pelotero.
2. Pasar a **Gmail**: llegó "aprobación pendiente" para Gerencia General (a `+jorge` y a `+ana`).
3. En **N1**, cerrar sesión de Laura y entrar como **Jorge**. Aprobaciones › Para decidir › pelotero › **Aprobar**.

> "Mientras se aprobaba, Marta podía seguir hablando con proveedores, pero no comprar. Ahora sí."

### Acto 5 · Compra, orden y aviso a Laura (2 min) · N2

1. En **N2 (Marta)**, el pelotero aparece **para comprar** › **Confirmar compra**: se genera la orden de pedido.
2. **Órdenes** › la orden del pelotero › marcarla **enviada**.
3. Pasar a **Gmail**: le llegó a Laura (`+laura`) el resultado: el pelotero comprado a Peloteros Felices y los globos rechazados por Marta, con el motivo.

> "Laura no persiguió a nadie: el sistema le avisó cuando todo estuvo resuelto."

### Acto 6 · Cambiar una regla sin tocar código (2 min) · N1

1. En **N1**, cerrar sesión de Jorge y entrar como **Admin**. **Reglas** › `Por defecto`.
2. Agregar el paso 2: **sector Gerencia General**. Guardar. Si se quiere, usar el **simulador** con $200.000: muestra Supervisor → Gerencia General.

> "El dueño de la empresa decide que todo pase también por Gerencia. Lo cambia el administrador desde acá: sin programador y sin reiniciar nada."

3. Aclarar: **los pedidos que ya estaban en curso siguen con su cadena**; la regla nueva aplica a los ítems que se crean desde ahora. (Si hay tiempo: Laura crea otro pedido chico de $100.000 y se ve que ahora pide dos pasos.)

### Cierre (1 min) · N1

- **Reportes** (Admin): el gasto ya incluye el pelotero y las compras de ejemplo.
- En la solicitud de Laura, el **historial**: quién hizo qué y cuándo.

> "Y eso es todo el recorrido: de un mensaje de WhatsApp a una orden de compra con su historial."

---

## 3. Si algo falla en vivo

| Si pasa esto… | Hacer esto |
|---|---|
| No llega un mail | Seguir con la demo y mostrar el aviso en la app. Después: revisar en n8n › Executions si el workflow falló (credencial de Gmail). Mirar también Spam |
| El precio no cambia solo en N3 | Recargar la página: el dato está bien guardado. Decir "esto normalmente se ve sin F5" |
| Un navegador perdió la sesión (más de 8 h) | Volver a entrar; por eso las contraseñas guardadas |
| El pelotero quedó con un solo paso | La cotización se eligió en dólares o por menos de $500.000. Cargar otra en pesos por $650.000 y elegirla |
| Algo se rompió del todo | Plan B: las capturas de `Docs/demo/capturas/` en orden, contando el mismo guion |
| Hay que empezar de cero | `docker compose -f compose.demo.yaml down -v` y `up` (unos 2 minutos con la imagen ya construida); después repetir el paso 4 de la preparación (n8n) |

## 4. Ensayo

- [ ] Ensayo completo con `compose.demo.yaml`, cronometrado: ___ minutos
- [ ] Llegaron los 3 tipos de mail (solicitud nueva, aprobación pendiente, resultado)
- [ ] Capturas del plan B tomadas
