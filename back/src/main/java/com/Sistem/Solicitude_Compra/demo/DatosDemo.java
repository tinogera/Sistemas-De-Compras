package com.Sistem.Solicitude_Compra.demo;

import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.OperadorCondicion;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.TipoAprobador;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.TipoCondicion;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.PasoItem;
import com.Sistem.Solicitude_Compra.aprobaciones.repository.AprobacionItemRepository;
import com.Sistem.Solicitude_Compra.aprobaciones.servicios.CadenaAprobacionService;
import com.Sistem.Solicitude_Compra.aprobaciones.servicios.ReglaAdminService;
import com.Sistem.Solicitude_Compra.aprobaciones.web.ReglaRequest;
import com.Sistem.Solicitude_Compra.aprobaciones.web.ReglaRequest.CondicionRequest;
import com.Sistem.Solicitude_Compra.aprobaciones.web.ReglaRequest.PasoRequest;
import com.Sistem.Solicitude_Compra.auth.dominio.Sector;
import com.Sistem.Solicitude_Compra.auth.dominio.Usuario;
import com.Sistem.Solicitude_Compra.auth.repositorio.SectorRepository;
import com.Sistem.Solicitude_Compra.auth.repositorio.UsuarioRepository;
import com.Sistem.Solicitude_Compra.catalogo.CatalogoApi;
import com.Sistem.Solicitude_Compra.catalogo.dominio.EstadoCategoria;
import com.Sistem.Solicitude_Compra.catalogo.servicio.CategoriaService;
import com.Sistem.Solicitude_Compra.catalogo.servicio.ProveedorService;
import com.Sistem.Solicitude_Compra.catalogo.web.ActualizarCategoriaRequest;
import com.Sistem.Solicitude_Compra.catalogo.web.ActualizarProveedorRequest;
import com.Sistem.Solicitude_Compra.catalogo.web.AltaProveedorRequest;
import com.Sistem.Solicitude_Compra.compartido.tipos.Moneda;
import com.Sistem.Solicitude_Compra.compartido.tipos.Rol;
import com.Sistem.Solicitude_Compra.compartido.tipos.TipoItem;
import com.Sistem.Solicitude_Compra.compartido.tipos.Urgencia;
import com.Sistem.Solicitude_Compra.compras.repositorio.GestionItemRepository;
import com.Sistem.Solicitude_Compra.compras.servicio.GestionComprasService;
import com.Sistem.Solicitude_Compra.compras.web.CargarCotizacionRequest;
import com.Sistem.Solicitude_Compra.compras.web.ComprarRequest;
import com.Sistem.Solicitude_Compra.compras.web.EditarCompraRequest;
import com.Sistem.Solicitude_Compra.compras.web.PrecioTotalRequest;
import com.Sistem.Solicitude_Compra.integraciones.servicio.ClienteN8n;
import com.Sistem.Solicitude_Compra.ordenes.repositorio.OrdenPedidoRepository;
import com.Sistem.Solicitude_Compra.ordenes.servicio.OrdenService;
import com.Sistem.Solicitude_Compra.solicitudes.dominio.Solicitud;
import com.Sistem.Solicitude_Compra.solicitudes.repositorio.SolicitudRepository;
import com.Sistem.Solicitude_Compra.solicitudes.servicio.SolicitudService;
import com.Sistem.Solicitude_Compra.solicitudes.web.CrearSolicitudRequest;
import com.Sistem.Solicitude_Compra.solicitudes.web.ItemRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Datos de la demo (T22.4, #125): usuarios con nombre, reglas, catálogo y solicitudes en todos los estados.
 * Solo corre con DATOS_DEMO=true y con la base vacía (sin usuarios).
 * <p>
 * Todo se crea con los services, igual que desde la app, para que se publiquen los eventos y se llenen el
 * historial, las órdenes y los reportes. Como los eventos se procesan en segundo plano, después de cada paso
 * se espera a que no quede ninguno pendiente. Mientras carga, los avisos por mail quedan en silencio: si no,
 * le llegarían a los usuarios de la demo unos veinte mails de cosas que nadie hizo.
 * <p>
 * No es un módulo del sistema: usa los services internos de casi todos y nada depende de él. Como no tiene
 * {@code @ApplicationModule}, Spring Modulith no lo cuenta (spring.modulith.detection-strategy=explicitly-annotated).
 */
@Component
@Order(0) // Antes que DatosDePrueba: si los dos están prendidos, aquel ve usuarios y no hace nada.
@ConditionalOnProperty(name = "app.datos-demo", havingValue = "true")
public class DatosDemo implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DatosDemo.class);
    private static final long ESPERA_MAXIMA_MS = 60_000;
    // Un evento procesado queda COMPLETED (o se borra, con completion-mode=delete): se cuentan los demás.
    private static final String SIN_COMPLETAR = "completion_date is null and status is distinct from 'COMPLETED'";
    private static final String SIN_COMPLETAR_COUNT = "select count(*) from event_publication where " + SIN_COMPLETAR;

    private final UsuarioRepository usuarios;
    private final SectorRepository sectores;
    private final PasswordEncoder encoder;
    private final CatalogoApi catalogo;
    private final CategoriaService categoriaService;
    private final ProveedorService proveedorService;
    private final ReglaAdminService reglas;
    private final SolicitudService solicitudService;
    private final SolicitudRepository solicitudes;
    private final GestionComprasService compras;
    private final GestionItemRepository gestiones;
    private final CadenaAprobacionService cadenas;
    private final AprobacionItemRepository aprobaciones;
    private final OrdenService ordenService;
    private final OrdenPedidoRepository ordenes;
    private final ClienteN8n n8n;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final String password;
    private final String emailBase;

    private final Map<String, Sector> sector = new HashMap<>();
    private final Map<String, Long> categoria = new HashMap<>();
    private final Map<String, Long> proveedor = new HashMap<>();

    private Usuario laura, diego, carla, marta, pablo, sofia, jorge, admin;

    public DatosDemo(UsuarioRepository usuarios, SectorRepository sectores, PasswordEncoder encoder,
                     CatalogoApi catalogo, CategoriaService categoriaService, ProveedorService proveedorService,
                     ReglaAdminService reglas, SolicitudService solicitudService, SolicitudRepository solicitudes,
                     GestionComprasService compras, GestionItemRepository gestiones,
                     CadenaAprobacionService cadenas, AprobacionItemRepository aprobaciones,
                     OrdenService ordenService, OrdenPedidoRepository ordenes, ClienteN8n n8n,
                     JdbcTemplate jdbc, TransactionTemplate tx,
                     @Value("${app.datos-prueba-password}") String password,
                     @Value("${app.datos-demo-email-base:}") String emailBase) {
        this.usuarios = usuarios;
        this.sectores = sectores;
        this.encoder = encoder;
        this.catalogo = catalogo;
        this.categoriaService = categoriaService;
        this.proveedorService = proveedorService;
        this.reglas = reglas;
        this.solicitudService = solicitudService;
        this.solicitudes = solicitudes;
        this.compras = compras;
        this.gestiones = gestiones;
        this.cadenas = cadenas;
        this.aprobaciones = aprobaciones;
        this.ordenService = ordenService;
        this.ordenes = ordenes;
        this.n8n = n8n;
        this.jdbc = jdbc;
        this.tx = tx;
        this.password = password;
        this.emailBase = emailBase == null ? "" : emailBase.trim();
    }

    @Override
    public void run(String... args) {
        if (usuarios.count() > 0) {
            log.info("DATOS_DEMO: la base ya tiene usuarios, no se carga nada.");
            return;
        }
        if (password == null || password.length() < 8) {
            throw new IllegalStateException("DATOS_DEMO=true necesita DATOS_PRUEBA_PASSWORD de 8 caracteres o más");
        }
        n8n.silenciar(true);
        try {
            crearUsuarios();
            crearCatalogo();
            crearReglas();
            crearSolicitudes();
            esperarEventos();
            log.info("DATOS_DEMO: datos de la demo cargados.");
        } catch (RuntimeException e) {
            // La app sigue arriba para poder mirar qué quedó; para reintentar: base vacía (down -v) y arrancar.
            log.error("DATOS_DEMO: la carga se cortó a la mitad", e);
        } finally {
            n8n.silenciar(false);
        }
    }

    // ---------------------------------------------------------------- usuarios

    private void crearUsuarios() {
        for (String nombre : List.of("Recursos Humanos", "Compras", "Administración", "Sistemas", "Gerencia General")) {
            sector.put(nombre, sectores.findAll().stream().filter(s -> s.getNombre().equalsIgnoreCase(nombre))
                    .findFirst().orElseGet(() -> {
                        Sector nuevo = new Sector();
                        nuevo.setNombre(nombre);
                        return sectores.save(nuevo);
                    }));
        }
        laura = usuario("laura", "Laura Gómez", "Recursos Humanos", Rol.SOLICITANTE);
        diego = usuario("diego", "Diego Ruiz", "Sistemas", Rol.SOLICITANTE);
        carla = usuario("carla", "Carla Méndez", "Administración", Rol.SOLICITANTE);
        marta = usuario("marta", "Marta Sosa", "Compras", Rol.ENCARGADO);
        pablo = usuario("pablo", "Pablo Díaz", "Compras", Rol.ENCARGADO);
        sofia = usuario("sofia", "Sofía Torres", "Administración", Rol.SUPERVISOR);
        // Gerencia General aprueba por sector: son usuarios comunes de ese sector. Dos, para mostrar el choque.
        jorge = usuario("jorge", "Jorge Pérez", "Gerencia General", Rol.SOLICITANTE);
        usuario("ana", "Ana López", "Gerencia General", Rol.SOLICITANTE);
        admin = usuario("admin", "Admin de la demo", "Administración", Rol.ADMIN);
    }

    /** Con DEMO_EMAIL_BASE=cuenta@gmail.com queda cuenta+laura@gmail.com: todos llegan a la misma casilla. */
    String email(String alias) {
        int arroba = emailBase.indexOf('@');
        if (arroba <= 0) {
            return alias + "@example.com"; // Dominio reservado: si no se configuró, no le llega a nadie real.
        }
        return emailBase.substring(0, arroba) + "+" + alias + emailBase.substring(arroba);
    }

    private Usuario usuario(String alias, String nombre, String nombreSector, Rol rol) {
        Usuario u = new Usuario();
        u.setEmail(email(alias));
        u.setNombre(nombre);
        u.setSector(sector.get(nombreSector));
        u.setRol(rol);
        u.setPasswordHash(encoder.encode(password));
        return usuarios.save(u);
    }

    // ---------------------------------------------------------------- catálogo

    private void crearCatalogo() {
        conocida(TipoItem.PRODUCTO, "Informática");
        conocida(TipoItem.PRODUCTO, "Papelería");
        conocida(TipoItem.PRODUCTO, "Mobiliario");
        conocida(TipoItem.PRODUCTO, "Insumos de cafetería");
        conocida(TipoItem.PRODUCTO, "Cotillón");
        conocida(TipoItem.SERVICIO, "Mantenimiento edilicio");
        conocida(TipoItem.SERVICIO, "Licencias de software");
        // El pelotero no tiene categoría ni proveedor a propósito: en la demo Laura carga la categoría nueva
        // y el Encargado da de alta el proveedor, como en el enunciado ("nunca alquilamos un pelotero").

        proveedor("TecnoSur SA", "30-71234567-1", "Informática", "Licencias de software");
        proveedor("Papelera Central SRL", "30-71234568-2", "Papelería");
        proveedor("Oficina Plus Muebles", "30-71234569-3", "Mobiliario");
        proveedor("Café del Centro", "30-71234570-4", "Insumos de cafetería");
        proveedor("Cotillón La Fiesta", "30-71234571-5", "Cotillón");
        proveedor("Climatización Norte SRL", "30-71234572-6", "Mantenimiento edilicio");
        Long inactivo = proveedor("Distribuidora Vieja SA", "30-71234573-7", "Papelería");
        proveedorService.actualizar(inactivo,
                new ActualizarProveedorRequest(null, null, null, null, null, false, null));
    }

    private void conocida(TipoItem tipo, String nombre) {
        Long id = catalogo.obtenerOCrearCategoria(tipo, nombre);
        categoriaService.confirmar(id, new ActualizarCategoriaRequest(EstadoCategoria.CONOCIDA, null));
        categoria.put(nombre, id);
    }

    private Long proveedor(String razonSocial, String cuit, String... categorias) {
        List<Long> ids = java.util.Arrays.stream(categorias).map(categoria::get).toList();
        String usuarioMail = razonSocial.toLowerCase().replaceAll("[^a-z]", "");
        Long id = proveedorService.alta(new AltaProveedorRequest(razonSocial, cuit, "011 4000-0000",
                "ventas@" + usuarioMail + ".example.com", "Ventas", ids)).id();
        proveedor.put(razonSocial, id);
        return id;
    }

    // ---------------------------------------------------------------- reglas

    private void crearReglas() {
        // "Por defecto" (Supervisor) ya la crea la migración.
        reglas.crear(new ReglaRequest("Compras chicas", 10, true,
                List.of(new CondicionRequest(TipoCondicion.MONTO, OperadorCondicion.MENOR_IGUAL,
                        new BigDecimal("50000"), Moneda.ARS)),
                List.of(), null), admin.getId());
        reglas.crear(new ReglaRequest("Compras grandes", 20, true,
                List.of(new CondicionRequest(TipoCondicion.MONTO, OperadorCondicion.MAYOR,
                        new BigDecimal("500000"), Moneda.ARS)),
                List.of(new PasoRequest(1, TipoAprobador.ROL, Rol.SUPERVISOR, null),
                        new PasoRequest(2, TipoAprobador.SECTOR, null, sector.get("Gerencia General").getId())),
                null), admin.getId());
    }

    // ---------------------------------------------------------------- solicitudes

    private void crearSolicitudes() {
        // 1. EN_REVISION, a medio aprobar: el Supervisor ya aprobó y falta Gerencia General.
        Solicitud notebooks = solicitar(diego, Urgencia.ALTA, 10, "Para los dos ingresos de enero.",
                item(TipoItem.PRODUCTO, "Informática", "2", "Notebook 16 GB de RAM, 512 GB SSD", "1800000", Moneda.ARS));
        Long itNotebooks = itemId(notebooks, 0);
        compras.tomar(itNotebooks, marta.getId());
        cotizar(itNotebooks, "TecnoSur SA", Moneda.USD, "850", marta);
        Long cotNotebooks = cotizar(itNotebooks, "TecnoSur SA", Moneda.ARS, "880000", marta);
        // Se elige la de pesos: las reglas comparan en la misma moneda (en dólares caería en "Por defecto").
        elegir(itNotebooks, cotNotebooks, marta);
        aprobarComo(itNotebooks, sofia);

        // 2. EN_REVISION: resmas aprobadas esperando la compra; licencia en dólares esperando al Supervisor.
        Solicitud oficina = solicitar(carla, Urgencia.MEDIA, 15, null,
                item(TipoItem.PRODUCTO, "Papelería", "40", "Resma A4 75 g", "240000", Moneda.ARS),
                item(TipoItem.SERVICIO, "Licencias de software", "1", "Licencia anual de diseño", "300", Moneda.USD));
        Long itResmas = itemId(oficina, 0);
        Long itLicencia = itemId(oficina, 1);
        compras.tomar(itResmas, pablo.getId());
        elegir(itResmas, cotizar(itResmas, "Papelera Central SRL", Moneda.ARS, "5800", pablo), pablo);
        aprobarComo(itResmas, sofia);
        compras.tomar(itLicencia, pablo.getId());
        elegir(itLicencia, cotizar(itLicencia, "TecnoSur SA", Moneda.USD, "290", pablo), pablo);

        // 3. LISTA: las sillas compradas con la orden sin enviar; el café comprado y enviado.
        Solicitud sillas = solicitar(diego, Urgencia.MEDIA, 20, null,
                item(TipoItem.PRODUCTO, "Mobiliario", "4", "Silla ergonómica con apoyabrazos", "720000", Moneda.ARS),
                item(TipoItem.PRODUCTO, "Insumos de cafetería", "5", "Café en grano, bolsa de 1 kg", "40000", Moneda.ARS));
        Long itSillas = itemId(sillas, 0);
        Long itCafe = itemId(sillas, 1);
        compras.tomar(itSillas, marta.getId());
        elegir(itSillas, cotizar(itSillas, "Oficina Plus Muebles", Moneda.ARS, "175000", marta), marta);
        aprobarComo(itSillas, sofia);
        aprobarComo(itSillas, jorge);
        comprar(itSillas, null, marta);
        compras.tomar(itCafe, marta.getId());
        esperarEventos();
        compras.fijarPrecioTotal(itCafe, new PrecioTotalRequest(new BigDecimal("38500"), Moneda.ARS,
                versionGestion(itCafe)), marta.getId());
        comprar(itCafe, proveedor.get("Café del Centro"), marta);
        enviarOrden(itCafe, marta);

        // 4. CERRADA: el aire comprado (con envío) y la orden enviada; el tóner rechazado por el Supervisor.
        Solicitud mantenimiento = solicitar(carla, Urgencia.ALTA, 7, "El de la sala de reuniones gotea.",
                item(TipoItem.SERVICIO, "Mantenimiento edilicio", "1", "Service del aire acondicionado", "260000", Moneda.ARS),
                item(TipoItem.PRODUCTO, "Informática", "3", "Tóner para la impresora del piso 2", "90000", Moneda.ARS));
        Long itAire = itemId(mantenimiento, 0);
        Long itToner = itemId(mantenimiento, 1);
        compras.tomar(itAire, pablo.getId());
        elegir(itAire, cotizar(itAire, "Climatización Norte SRL", Moneda.ARS, "255000", pablo), pablo);
        aprobarComo(itAire, sofia);
        comprar(itAire, null, pablo);
        esperarEventos();
        compras.editarCompra(itAire, new EditarCompraRequest(null, new BigDecimal("12000"), versionGestion(itAire)),
                pablo.getId());
        enviarOrden(itAire, pablo);
        rechazarComo(itToner, sofia, "Hay tóner en el depósito: pedilo a Sistemas.");

        // 5. CANCELADA: Laura la canceló antes de que alguien la tomara.
        Solicitud banderines = solicitar(laura, Urgencia.BAJA, 30, null,
                item(TipoItem.PRODUCTO, "Cotillón", "10", "Banderines para el salón", "25000", Moneda.ARS));
        esperarEventos();
        solicitudService.cancelarSolicitud(banderines.getId(), laura.getId(),
                solicitudes.findById(banderines.getId()).orElseThrow().getVersion());

        // 6. EN_REVISION sin tomar, con una categoría NUEVA para que el Encargado la confirme.
        solicitar(carla, Urgencia.BAJA, 25, null,
                itemNuevo(TipoItem.PRODUCTO, "Plantas de interior", "6", "Para la recepción", "60000", Moneda.ARS));
    }

    private Solicitud solicitar(Usuario quien, Urgencia urgencia, int enDias, String observaciones,
                                ItemRequest... items) {
        Solicitud s = solicitudService.crear(quien.getId(), new CrearSolicitudRequest(urgencia,
                LocalDate.now().plusDays(enDias), observaciones, List.of(items)));
        esperarEventos(); // Compras y Aprobaciones arman su parte al escuchar SolicitudCreada.
        return s;
    }

    private ItemRequest item(TipoItem tipo, String categoria, String cantidad, String detalle, String estimado,
                             Moneda moneda) {
        return new ItemRequest(tipo, this.categoria.get(categoria), null, new BigDecimal(cantidad), detalle,
                new BigDecimal(estimado), moneda);
    }

    private ItemRequest itemNuevo(TipoItem tipo, String categoriaNueva, String cantidad, String detalle,
                                  String estimado, Moneda moneda) {
        return new ItemRequest(tipo, null, categoriaNueva, new BigDecimal(cantidad), detalle,
                new BigDecimal(estimado), moneda);
    }

    private Long itemId(Solicitud solicitud, int posicion) {
        return tx.execute(estado -> solicitudes.findById(solicitud.getId()).orElseThrow()
                .getItems().get(posicion).getId());
    }

    private Long cotizar(Long itemId, String razonSocial, Moneda moneda, String unitario, Usuario encargado) {
        return compras.cargarCotizacion(itemId, new CargarCotizacionRequest(proveedor.get(razonSocial), moneda,
                new BigDecimal(unitario), LocalDate.now().plusDays(30), LocalDate.now().plusDays(10), null),
                encargado.getId()).getId();
    }

    private void elegir(Long itemId, Long cotizacionId, Usuario encargado) {
        compras.elegirCotizacion(itemId, cotizacionId, versionGestion(itemId), encargado.getId());
        esperarEventos(); // Con el precio nuevo, Aprobaciones vuelve a evaluar las reglas.
    }

    private void comprar(Long itemId, Long proveedorId, Usuario encargado) {
        esperarEventos(); // Compras tiene que haber recibido la aprobación completa.
        compras.comprar(itemId, new ComprarRequest(proveedorId, versionGestion(itemId)), encargado.getId());
        esperarEventos(); // Órdenes genera la orden al escuchar la compra.
    }

    private void enviarOrden(Long itemId, Usuario quien) {
        esperarEventos();
        ordenService.marcarEnviada(ordenes.findByItemId(itemId).orElseThrow().getId(), quien.getId());
        esperarEventos();
    }

    private long versionGestion(Long itemId) {
        return gestiones.findById(itemId).orElseThrow().getVersion();
    }

    private void aprobarComo(Long itemId, Usuario aprobador) {
        PasoItem paso = pasoActivo(itemId);
        cadenas.aprobar(paso.getId(), paso.getVersion(), aprobador.getId(), aprobador.getRol(),
                aprobador.getSector().getId());
        esperarEventos();
    }

    private void rechazarComo(Long itemId, Usuario aprobador, String motivo) {
        PasoItem paso = pasoActivo(itemId);
        cadenas.rechazar(paso.getId(), motivo, paso.getVersion(), aprobador.getId(), aprobador.getRol(),
                aprobador.getSector().getId());
        esperarEventos();
    }

    private PasoItem pasoActivo(Long itemId) {
        esperarEventos();
        return tx.execute(estado -> aprobaciones.findById(itemId).orElseThrow().pasosActivos().getFirst());
    }

    /**
     * Espera a que no quede ningún evento sin procesar en event_publication, dos lecturas seguidas (lo que un
     * listener publica se registra antes de que se complete el evento que lo disparó).
     */
    private void esperarEventos() {
        long limite = System.currentTimeMillis() + ESPERA_MAXIMA_MS;
        int vaciasSeguidas = 0;
        while (vaciasSeguidas < 2) {
            Integer pendientes = jdbc.queryForObject(SIN_COMPLETAR_COUNT, Integer.class);
            vaciasSeguidas = (pendientes != null && pendientes == 0) ? vaciasSeguidas + 1 : 0;
            if (System.currentTimeMillis() > limite) {
                List<String> cuales = jdbc.queryForList("select listener_id || ' <- ' || event_type || ' ('"
                        + " || coalesce(status, '?') || ')' from event_publication where " + SIN_COMPLETAR + " limit 10",
                        String.class);
                throw new IllegalStateException("Quedaron " + pendientes + " eventos sin procesar después de "
                        + ESPERA_MAXIMA_MS / 1000 + " s: " + cuales);
            }
            dormir();
        }
    }

    private static void dormir() {
        try {
            Thread.sleep(150);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
