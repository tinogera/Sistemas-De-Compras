package com.Sistem.Solicitude_Compra.demo;

import com.Sistem.Solicitude_Compra.TestcontainersConfiguration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;

/**
 * T22.4: con DATOS_DEMO=true la app arranca con los datos de la demo cargados por los services. Se revisa lo que
 * el guion da por hecho: usuarios, reglas, catálogo, una solicitud por estado, órdenes y reportes.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@TestPropertySource(properties = {
        "app.datos-demo=true",
        "app.datos-prueba-password=clave-demo-1234",
        "app.datos-demo-email-base=cuenta@ejemplo.com",
        "app.jwt.secret=0123456789012345678901234567890123456789012345678901",
        "app.jwt.expiracion-horas=8"})
class DatosDemoTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired DatosDemo datosDemo;

    private int contar(String sql, Object... parametros) {
        Integer n = jdbc.queryForObject(sql, Integer.class, parametros);
        return n == null ? 0 : n;
    }

    @Test
    void cargaUnaSolicitudEnCadaEstadoConSusEventosProcesados() {
        assertThat(contar("select count(*) from auth.usuario")).isEqualTo(9);
        assertThat(contar("select count(*) from auth.usuario where email = 'cuenta+laura@ejemplo.com'")).isEqualTo(1);

        assertThat(contar("select count(*) from aprobaciones.regla")).isEqualTo(3);
        assertThat(contar("select count(*) from catalogo.proveedor")).isEqualTo(7);
        assertThat(contar("select count(*) from catalogo.proveedor where not activo")).isEqualTo(1);
        assertThat(contar("select count(*) from catalogo.categoria where estado = 'NUEVA'")).isEqualTo(1);

        Map<String, Object> porEstado = jdbc.queryForList(
                "select estado, count(*) as n from solicitudes.solicitud group by estado").stream()
                .collect(java.util.stream.Collectors.toMap(f -> (String) f.get("estado"), f -> f.get("n")));
        assertThat(porEstado).containsEntry("EN_REVISION", 3L).containsEntry("LISTA", 1L)
                .containsEntry("CERRADA", 1L).containsEntry("CANCELADA", 1L);

        // Notebooks: el Supervisor aprobó y la cadena espera a Gerencia General.
        List<String> pasos = jdbc.queryForList("""
                select p.estado from aprobaciones.paso_item p
                join solicitudes.item i on i.id = p.item_id
                where i.detalle like 'Notebook%' order by p.orden""", String.class);
        assertThat(pasos).containsExactly("APROBADO", "PENDIENTE");

        assertThat(contar("select count(*) from ordenes.orden_pedido")).isEqualTo(3);
        assertThat(contar("select count(*) from ordenes.orden_pedido where estado = 'ENVIADA'")).isEqualTo(2);
        assertThat(contar("select count(*) from compras.cotizacion where moneda = 'USD'")).isEqualTo(2);
        assertThat(contar("select count(*) from compras.gestion_item where estado = 'RECHAZADO'")).isEqualTo(1);
        assertThat(contar("select count(*) from reportes.hecho_gasto")).isGreaterThan(0);
        assertThat(contar("select count(*) from auditoria.historial")).isGreaterThan(0);
        assertThat(contar("select count(*) from event_publication where completion_date is null "
                + "and status is distinct from 'COMPLETED'")).isZero();
    }

    @Test
    void armaLosMailsConAliasSobreLaCuentaBase() {
        assertThat(datosDemo.email("marta")).isEqualTo("cuenta+marta@ejemplo.com");
    }
}
