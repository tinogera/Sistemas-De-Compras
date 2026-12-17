# Guion de la presentación · Sistema de Compras

Introducción sin demo (la demo sigue en [guion.md](guion.md)). Presentación: https://claude.ai/artifact/KruRYtwEKMoxMwcWaKRu6k

El texto entre comillas es lo que se dice; lo que está entre paréntesis es una indicación. No hace falta leerlo literal: es una guía.

| Orden | Quién | Slides | Tema |
|---|---|---|---|
| 1 | Santino | 1–10 | De qué se trata y cómo nos organizamos |
| 2 | Nahu | 11–17 | Cómo está armado |
| 3 | Manu | 18–25 | Cómo lo hacemos andar |
| 4 | Santiago | 26–35 | Dónde viven los datos |
| 5 | Valen | 36–40 | La materia y el cierre |

---

## Santino · Apertura y Parte 01 · De qué se trata y cómo nos organizamos

Slides 1 a 10.

### 1. Sistema de Compras

“Buenas, somos [nombre del grupo]. Hicimos un sistema para que pedir una compra en una empresa no sea perseguir gente por mail: desde que alguien pide algo hasta que sale la orden de compra. Les contamos cómo nos organizamos, qué hace, cómo está armado, y después lo ven andando en la demo.”

### 2. ¿Qué vamos a contar?

“Esto es lo que vamos a ver. Primero yo les cuento qué problema resuelve el sistema y cómo nos organizamos; Nahu, cómo está armado; Manu, cómo lo hacemos andar y qué pasa si algo falla; Santiago, dónde y cómo se guardan los datos; y Valen cierra con lo que usamos de la materia. Después, la demo.” (Cada tarjeta es un link: si en las preguntas alguien quiere volver a una parte, tocás la tarjeta y saltás ahí.)

### 3. ¿De qué se trata?

“Vamos con lo mío: les cuento qué problema resuelve el sistema, qué hace y cómo nos organizamos para hacerlo.”

### 4. Sin orden, el grupo de WhatsApp era esto:

(Dejar que aparezcan los mensajes, se animan solos.) “Esto le pasa a cualquier grupo: nadie sabe quién hace qué, se pisan cambios y no hay fechas. Para que no nos pase, arrancamos por los issues para las tareas; el gitflow para el código lo cuenta Manu más adelante.”

### 5. Cada tarea es un issue

“Toda la planificación vive en GitHub. Partimos el enunciado en 23 tareas generales y cada una en subtareas: cada subtarea es un issue. En total son 145. La regla era simple: si no está en un issue, no existe.”

### 6. ¿Qué tiene adentro?

“Así se ve uno por dentro: este es justamente el de la demo. Arriba tiene una tabla con el área, la dificultad, la importancia, las fechas y de qué otro issue depende. Después dice qué hay que hacer, tiene links a la documentación y una receta de cómo tomarlo: qué rama crear y cómo nombrar los commits. Así cualquiera agarraba una tarea sin tener que preguntar.”

### 7. Hoy, pedir una compra es así:

(Dejar que aparezcan los mensajes.) “En muchas empresas, pedir una compra es esto: un mail, una planilla que nadie actualiza, y preguntar cada tanto en qué quedó. No se sabe quién tiene que aprobar ni dónde está trabado el pedido.”

### 8. Del pedido a la orden, en 5 pasos

“El sistema ordena todo en cinco pasos. Laura pide lo que necesita con un precio estimado. El Encargado de Compras toma el ítem, cotiza y fija el precio. Después aprueban las personas que diga la regla según el monto: una compra chica se aprueba sola, una grande pasa por el supervisor y la gerencia. Se registra la compra, sale la orden y en cada paso el sistema avisa por mail y en pantalla.”

### 9. Las reglas las armás vos

“Lo más importante del sistema: las reglas de aprobación no están programadas, las arma el administrador desde la pantalla. Por ejemplo: una compra chica, de hasta 50 mil pesos, se aprueba sola; una grande, de más de 500 mil, pasa por el supervisor y después por Gerencia General; y todo lo demás lo aprueba el supervisor. Las condiciones pueden ser por monto, categoría, proveedor o centro de costo, y quien aprueba puede ser un rol o un sector. Hay un simulador para probar la regla antes de guardarla. Y cada pedido se guarda la cadena que le tocó, así que cambiar una regla no afecta lo que ya está en curso. En la demo vamos a cambiar una regla en vivo, sin tocar código.”

### 10. Mas Funcionalidades

“Además de las reglas, el sistema hace varias cosas solo. Manda un mail en cada paso: cuando llega un pedido nuevo, cuando alguien tiene que aprobar y cuando se resuelve. De lunes a viernes a las 9 les recuerda a los aprobadores lo que tienen pendiente. Los precios y las aprobaciones se ven en tiempo real. Hay reportes de gasto y de tiempos, un historial de quién hizo qué en cada ítem, y el administrador gestiona usuarios, roles y sectores. Le paso a Nahu, que cuenta cómo está armado todo esto por dentro.”

---

## Nahu · Parte 02 · Cómo está armado

Slides 11 a 17.

### 11. ¿Cómo está armado?

“Gracias Santino. Ahora vamos por dentro: cómo está armado el sistema y por qué elegimos cada tecnología.”

### 12. Un monolito… pero modular

“El back es un monolito modular: se despliega una sola aplicación, pero adentro hay módulos con fronteras claras: solicitudes, compras, aprobaciones, catálogo, órdenes, reportes… Spring Modulith verifica en los tests que ningún módulo use las clases internas de otro. ¿Por qué no microservicios? Calculamos unas 6 consultas por segundo: microservicios habrían sumado complejidad sin necesidad. Y como los módulos ya están separados, si algún día hace falta, uno se puede sacar aparte.”

### 13. Cada módulo tiene sus 4 capas

“Adentro, cada módulo se arma igual, en cuatro capas. La capa web recibe el pedido, chequea que tengas el rol y valida los datos. La de servicio tiene las reglas del negocio: abre la transacción y publica los eventos. El dominio son las entidades, como Solicitud, Item o Regla. Y el repositorio habla con la base, solo con el schema de su módulo. Para que nadie haga trampa, hay un test de Spring Modulith que falla si un módulo usa clases internas de otro: la arquitectura no es un dibujo, se verifica en cada build.”

### 14. Los módulos no se llaman: se avisan

“Los módulos no se llaman entre sí: publican eventos. El punto que baja es un pedido haciendo su recorrido: se crea la solicitud, Compras actualiza el precio, Aprobaciones decide los pasos, cuando se completa la aprobación Compras registra la compra y eso genera la orden. Compras no sabe que existe Aprobaciones, solo avisa. Y los eventos se guardan en la base en la misma transacción, así que si el servidor se cae, no se pierde ninguno.”

### 15. El precio cambia en tu pantalla sin apretar F5

“Para el tiempo real usamos Server-Sent Events. Cuando algo cambia, el servidor manda una señal cortita: ‘cambió el ítem 4021’, sin datos. El navegador la recibe y vuelve a pedir el detalle por la API normal, donde se controlan los permisos. Así nadie ve algo que no le corresponde. Elegimos SSE y no WebSocket porque solo el servidor necesita avisar. En la demo lo van a ver: el precio cambia en la pantalla del aprobador sin recargar.”

### 16. Qué usamos (y por qué)

“El back es Java con Spring Boot: tipado fuerte y todo lo que necesitábamos ya resuelto (seguridad con JWT, acceso a datos con JPA, eventos y tests). React para el front, por los componentes reutilizables y la cantidad de documentación. n8n para los avisos, que les cuento en la que sigue. Y todo se levanta con Docker Compose en un solo comando, que es como corre la demo.” [Si eligieron Java o React por otra razón, por ejemplo porque ya lo conocían, decirlo acá.]

### 17. Los mails no los manda el back

“Los mails no los manda el back: el back solo avisa ‘pasó esto’ a n8n por un webhook, y n8n decide a quién mandarle qué. Tenemos cuatro flujos: aviso de solicitud nueva, aviso de aprobación pendiente, resultado para el que pidió y un recordatorio que corre solo de lunes a viernes a las 9. La ventaja: cambiar un mail es tocar un flujo visual, sin redesplegar el back. En la demo los mails caen en Mailpit, una bandeja de prueba. Le paso a Manu.”

---

## Manu · Parte 03 · Cómo lo hacemos andar

Slides 18 a 25.

### 18. ¿Cómo lo hacemos andar?

“Gracias Nahu. Yo les cuento lo que rodea al código: cómo se protege, cómo trabajamos cinco sobre el mismo repo, cómo se levanta y qué pasa cuando algo falla.”

### 19. ¿Quién sos y qué podés hacer?

“Primero, la seguridad. Cuando te logueás, el back te da un token JWT firmado que dura 8 horas, y con él te identificás en cada pedido. El servidor no guarda sesiones, por eso decimos que es stateless: si mañana ponemos dos servidores, cualquiera atiende a cualquiera. Hay cuatro roles y las acciones sensibles piden el que corresponde. Las contraseñas se guardan con BCrypt, nunca en texto plano. Y si alguien prueba contraseñas, a los 5 intentos fallidos la cuenta se bloquea 10 minutos, y a los 10, 20 minutos.”

### 20. Una rama por tarea, nada directo a main

“Para el código usamos un gitflow simple. Main es lo que se entrega y nadie escribe ahí directo. Develop es donde se integra. Cada tarea sale de develop en su propia rama, feature o fix, con el ID del issue en el nombre, y vuelve por pull request. El punto blanco que se mueve es un cambio haciendo ese viaje. Los commits arrancan con el ID de la tarea, así cualquier línea de código te lleva a su issue.”

### 21. Cada PR cuenta su historia

“Cada pull request sigue una plantilla: qué cambia, por qué y cómo se probó. Este es uno real, el que agregó el aviso de solicitud nueva a los supervisores. Y si el PR dice ‘Closes’ y el número del issue, al mergearlo GitHub cierra el issue solo, así el tablero siempre está al día.”

### 22. 88 corridas del CI

“Y el último filtro es la integración continua: cada vez que alguien abre un pull request, GitHub compila y corre todos los tests del back, y en el front corre el lint, los tests y el build. Ya van 88 corridas. Si algo falla, el PR queda en rojo y no se mergea.”

### 23. Un comando, cinco contenedores

“Todo el sistema se levanta con un solo comando de Docker Compose. Arranca cinco contenedores: el front ya compilado, el back con Spring Boot, la base PostgreSQL en una versión fija, n8n para los avisos y Mailpit, que es una bandeja de mail de prueba donde caen los correos de la demo. La ventaja es que cualquiera del grupo, o el profe, lo levanta igual en su máquina, sin instalar nada a mano.”

### 24. ¿Y si algo sale mal?

“Pensamos qué pasa cuando algo falla. Si el servidor se cae a mitad de una compra, el evento quedó guardado junto con el cambio y al reiniciar se vuelve a publicar. Si un evento llega dos veces, cada módulo tiene anotado cuáles ya procesó, así que el segundo no hace nada. Si alguien hace doble clic en crear solicitud, una clave de idempotencia hace que se cree una sola. Si dos personas deciden a la vez, gana una; eso lo muestra Santiago. Si se corta el tiempo real, el navegador reconecta solo y mientras tanto pregunta cada 15 segundos. Y los recordatorios guardan cuándo se mandó el último, así no te llegan repetidos.”

### 25. ¿Y si mañana son 100 empresas?

“Por último, ¿qué pasa si esto crece? Calculamos unas 6 consultas por segundo en una empresa mediana, y para eso un servidor sobra. Pero dejamos el plan, en escalones, y se sube uno solo cuando una métrica lo pide. Primero, más copias del back: como no guarda sesión, es fácil (el tiempo real necesitaría repartir las señales con Postgres o Redis). Segundo, una réplica de la base para los reportes y caché para lo que cambia poco. Tercero, partir las tablas que más crecen por fecha. Y cuarto, sacar módulos a servicios propios con un broker de mensajes: como cada uno ya tiene su schema, es mover cajones, no rediseñar. Le paso a Santiago, que les cuenta justamente de esos cajones.”

---

## Santiago · Parte 04 · Dónde viven los datos

Slides 26 a 35.

### 26. ¿Dónde viven los datos?

“Gracias Manu. Yo les cuento la base de datos: cuál elegimos, cómo la dividimos y cómo pasamos de objetos Java a tablas.”

### 27. ¿Por qué PostgreSQL y no Mongo?

“¿Por qué una base relacional y no algo como Mongo? Porque nuestros datos son puro relacionamiento: una solicitud tiene ítems, cada ítem cotizaciones, aprobaciones y una orden. Y necesitábamos transacciones de verdad: si dos personas de Gerencia deciden a la vez, una tiene que ganar sin dejar datos inconsistentes. De las relacionales, PostgreSQL es libre, muy usada y tiene schemas, que usamos para dividir por módulo. El esquema lo versiona Flyway: cada cambio es una migración numerada, ya van 22.”

### 28. Una base, ocho cajones

“Tenemos una sola base, pero dividida en ocho schemas, uno por módulo. Piénsenlo como cajones: cada módulo toca solo el suyo. Por eso, cuando un ítem necesita su categoría, que vive en el cajón de catálogo, guarda solo el número de id y no una relación de JPA. Es la misma frontera que contó Nahu, pero en la base: si mañana un módulo pasa a ser un servicio aparte, se lleva su cajón sin romper a los demás.”

### 29. 25 tablas en 8 schemas

“Este es el mapa completo: 25 tablas repartidas en los 8 schemas. Solicitudes tiene la solicitud y sus ítems; compras, la gestión de cada ítem y sus cotizaciones; aprobaciones, las reglas y las cadenas de cada ítem; órdenes, la orden de compra. Fíjense que en tres módulos se repite evento_procesado: es la tabla donde cada módulo anota qué eventos ya procesó, para no hacer dos veces lo mismo. Ahora les muestro las partes más interesantes.”

### 30. Las reglas son filas, no ifs

“Lo más lindo del modelo: las reglas de aprobación son filas en tablas, no ifs en el código. La plantilla que arma el admin vive en tres tablas: la regla, sus condiciones y sus pasos en orden. Cuando se crea un ítem, el sistema busca qué regla le toca y le copia la cadena en otras dos tablas: aprobacion_item y paso_item, donde se va marcando cada paso como aprobado o pendiente. ¿Por qué copiar? Porque si el admin cambia la regla mañana, los pedidos que ya estaban en curso no cambian de reglas a mitad de camino. Y la base garantiza que haya una sola regla por defecto con un índice único parcial.”

### 31. La base también cuida los datos

“Además del código, la base misma protege los datos. Un ítem tiene una sola orden de compra, porque la columna item_id es única. Puede haber muchas cotizaciones, pero una sola elegida, con un índice parcial. Los estados tienen CHECK, así que no se puede guardar un estado inventado. La plata va en decimal exacto y la moneda con su código de tres letras. Y hay dos tablas de idempotencia: una para que un evento no se procese dos veces y otra para que un doble clic no cree dos solicitudes. Si el código se equivoca, la base dice que no.”

### 32. Tablas armadas para leer rápido

“Los reportes tienen un truco. En vez de cruzar las tablas de todos los módulos cada vez que alguien abre la pantalla, el módulo de reportes escucha los eventos (orden generada, compra actualizada, ítem resuelto) y va anotando ‘hechos’ en sus propias tablas, ya listas para sumar: cuánto se gastó y cuánto tardó cada pedido. Es lo que se llama un modelo de lectura: datos duplicados a propósito, armados para leer rápido y sin romper las fronteras entre módulos.”

### 33. De objeto a tabla, con nuestro código

“En el artículo de agiledata sobre mapeo de objetos, la Figura 3 muestra el mapeo como una tabla: de un lado la propiedad del objeto y del otro la columna. Eso es justo lo que hacen nuestras anotaciones de JPA. Tomemos la clase Item: el id es una clave surrogate autoincremental; la relación con Solicitud es una clave foránea que se carga recién cuando se usa; los precios son decimales exactos, nunca float; los estados se guardan como texto para que la base se lea sola. Y la versión es lo que el artículo llama shadow information: un dato que al negocio no le importa pero a la persistencia sí. Miren para qué sirve.”

### 34. ¿Y si dos gerentes aprueban a la vez?

(Dejar que corra la animación.) “Este es un caso borde que nos preocupaba: dos gerentes abren el mismo ítem, los dos ven la versión 3. El primero aprueba: la base guarda y sube la versión a 4. Cuando el segundo intenta aprobar, JPA hace el update pidiendo ‘versión 3’, ya no existe, y el back responde 409 con el mensaje ‘Otro usuario modificó este dato. Recargá la página.’ Esto es bloqueo optimista: no bloqueamos a nadie mientras mira, solo detectamos el choque al guardar. En la demo lo vamos a mostrar con dos navegadores.”

### 35. Lo demás que aplicamos de agiledata

“Del resto del artículo aplicamos varias cosas. En las relaciones uno a muchos, la clave foránea va del lado de los muchos: el ítem apunta a su solicitud. La relación entre proveedores y categorías, que es muchos a muchos, usa una tabla asociativa. Herencia no usamos, y fue a propósito: los roles y los estados son enums, así que no tuvimos que elegir entre una tabla por jerarquía o una por clase. Y las relaciones se cargan de forma diferida, solo cuando se usan. Le paso a Valen para cerrar.”

---

## Valen · Parte 05 · La materia y el cierre

Slides 36 a 40.

### 36. ¿Y la materia?

“Gracias Santiago. Para cerrar, les muestro cómo se conecta todo esto con lo que vimos en la materia.”

### 37. La cursada, usada de verdad

“En la unidad de software enlatado vimos que, antes de customizar, hay que ver si el producto ya lo resuelve con configuración. Nosotros hicimos eso: las reglas de aprobación se configuran, no se programan. Las interfaces de salida son n8n mandando los mails. La conversión de datos es nuestra carga inicial. Las pruebas unitarias y de integración corren en cada pull request. La gestión del proyecto es lo que contó Manu. Y la demo que van a ver funciona como un Conference Room Pilot: recorremos el proceso completo con cada rol, como si lo estuviéramos validando con los usuarios.”

### 38. Lo vivimos como una implementación

“En la materia vimos las fases de implementación de un sistema, y nuestro proyecto las siguió bastante. Arrancamos el 28 de septiembre definiendo: el enunciado partido en tareas. Después vino el análisis y diseño, con un documento de diseño completo. La construcción fueron cuatro sprints, del dominio base hasta el tiempo real y los reportes. Las pruebas corren en cada pull request. Y el ‘go live’ es hoy: la demo, que funciona como un Conference Room Pilot. Y como en cualquier implementación real, el 8 de octubre nos cambiaron un requisito: aparecieron las aprobaciones por monto. Tuvimos que rediseñar una parte; eso es gestión del cambio, también de la materia.”

### 39. Tres meses, cinco personas

“Para dimensionar el trabajo, algunos números. En unos tres meses, desde fines de septiembre, hicimos 246 commits y 67 pull requests mergeados, organizados en 145 issues. El CI corrió 88 veces. El back tiene alrededor de 685 tests. La base tiene 25 tablas en 8 schemas y 22 migraciones. Y hay 4 flujos de avisos en n8n.”

### 40. ¿Vamos a la demo?

“En resumen, tres ideas: las reglas de aprobación se cambian sin programar, los módulos tienen fronteras y se comunican por eventos, y la base acompaña esa división con un schema por módulo. Ahora sí: vamos a verlo funcionando.” [Pasar la palabra a quien maneja la demo.]

---

**Pendiente:** completar `[nombre del grupo]` en la portada (slide 1).
