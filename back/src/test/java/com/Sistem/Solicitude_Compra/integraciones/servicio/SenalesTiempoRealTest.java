package com.Sistem.Solicitude_Compra.integraciones.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.Sistem.Solicitude_Compra.TestcontainersConfiguration;
import com.Sistem.Solicitude_Compra.aprobaciones.AprobacionesApi;
import com.Sistem.Solicitude_Compra.auth.AuthApi;
import com.Sistem.Solicitude_Compra.catalogo.CatalogoApi;
import com.Sistem.Solicitude_Compra.compartido.eventos.AprobacionRechazada;
import com.Sistem.Solicitude_Compra.compartido.eventos.ItemAsignado;
import com.Sistem.Solicitude_Compra.compartido.eventos.PrecioTotalActualizado;
import com.Sistem.Solicitude_Compra.compartido.seguridad.UsuarioActual;
import com.Sistem.Solicitude_Compra.compartido.tipos.Moneda;
import com.Sistem.Solicitude_Compra.compras.ComprasApi;
import com.Sistem.Solicitude_Compra.integraciones.servicio.Senal.Tipo;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** T24.1: los eventos del sistema llegan como señales (solo ids) a las conexiones abiertas. */
@ApplicationModuleTest
@Import(TestcontainersConfiguration.class)
class SenalesTiempoRealTest {

    @Autowired CorredorDeSenales corredor;
    @MockitoBean ClienteN8n n8n;
    @MockitoBean AuthApi auth;
    @MockitoBean CatalogoApi catalogo;
    @MockitoBean AprobacionesApi aprobaciones;
    @MockitoBean ComprasApi compras;
    @MockitoBean UsuarioActual usuarioActual;

    // @ApplicationModuleTest reutiliza la instancia de la clase: la conexión se crea de nuevo en cada test.
    private ConexionDePrueba conexion;

    @BeforeEach
    void conectar() {
        conexion = new ConexionDePrueba();
        corredor.registrar(7L, conexion);
    }

    @AfterEach
    void desconectar() {
        conexion.falla = true;
        corredor.latido();
    }

    @Test
    void unPrecioTotalActualizadoLlegaComoPrecioActualizadoConElItem(Scenario scenario) {
        publicarYEsperar(scenario, new PrecioTotalActualizado(UUID.randomUUID(), Instant.now(), 4021L, 1587L,
                new BigDecimal("1500.00"), Moneda.ARS, 3L, "Librería Sur", 9L),
                new Senal(Tipo.PRECIO_ACTUALIZADO, 4021L, 1587L));
    }

    @Test
    void unRechazoLlegaComoCambioDeAprobacion(Scenario scenario) {
        publicarYEsperar(scenario, new AprobacionRechazada(UUID.randomUUID(), Instant.now(), 5L, 2L, 11L, 9L, "Ana", "Caro"),
                new Senal(Tipo.APROBACION_CAMBIO, 5L, 2L));
    }

    @Test
    void unaAsignacionLlegaComoCambioDelItem(Scenario scenario) {
        publicarYEsperar(scenario, new ItemAsignado(UUID.randomUUID(), Instant.now(), 6L, 2L, null, 3L),
                new Senal(Tipo.ITEM_CAMBIO, 6L, 2L));
    }

    @Test
    void unaConexionCaidaNoHaceFallarElListener(Scenario scenario) {
        ConexionDePrueba caida = new ConexionDePrueba();
        corredor.registrar(8L, caida);
        caida.falla = true;

        publicarYEsperar(scenario, new ItemAsignado(UUID.randomUUID(), Instant.now(), 16L, 12L, null, 3L),
                new Senal(Tipo.ITEM_CAMBIO, 16L, 12L));
        assertThat(caida.completada).isTrue();
        assertThat(caida.senales()).isEmpty();
    }

    /** Los listeners corren en segundo plano: un evento de otro test puede llegar tarde, así que se espera el propio. */
    private void publicarYEsperar(Scenario scenario, Object evento, Senal esperada) {
        scenario.publish(evento)
                .andWaitForStateChange(conexion::senales, senales -> senales.contains(esperada))
                .andVerify(senales -> assertThat(senales).contains(esperada)
                        .allSatisfy(senal -> assertThat(senal.tipo()).isNotNull()));
    }
}
