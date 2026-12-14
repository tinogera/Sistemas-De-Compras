package com.Sistem.Solicitude_Compra.aprobaciones;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.Sistem.Solicitude_Compra.aprobaciones.AprobacionesApi.RecordatorioAprobacion;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.AprobacionItem;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.EstadoCadena;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.EstadoPaso;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.TipoAprobador;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.PasoItem;
import com.Sistem.Solicitude_Compra.aprobaciones.repository.AprobacionItemRepository;
import com.Sistem.Solicitude_Compra.aprobaciones.repository.PasoItemRepository;
import com.Sistem.Solicitude_Compra.compartido.tipos.Rol;
import com.Sistem.Solicitude_Compra.compartido.tipos.Urgencia;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** T23.8: a qué pasos de aprobación les toca recordatorio. */
class AprobacionesApiRecordatoriosTest {

    private static final Instant AHORA = Instant.parse("2026-12-14T12:00:00Z");

    private final PasoItemRepository pasos = mock(PasoItemRepository.class);
    private final AprobacionesApi api = new AprobacionesApi(mock(AprobacionItemRepository.class), pasos);

    @Test
    void unPasoAltaQueEsperaMasDeTresDiasTieneRecordatorioConSusDestinatarios() {
        PasoItem paso = pasoDeRol(item(Urgencia.ALTA, dias(4)), 1);
        activos(paso);

        List<RecordatorioAprobacion> lista = api.recordatoriosPendientes(AHORA);

        assertThat(lista).singleElement().satisfies(r -> {
            assertThat(r.pasoId()).isEqualTo(paso.getId());
            assertThat(r.rol()).isEqualTo(Rol.SUPERVISOR);
            assertThat(r.sectorId()).isNull();
            assertThat(r.solicitanteId()).isEqualTo(100L);
            assertThat(r.diasEsperando()).isEqualTo(4);
        });
    }

    @Test
    void elRitmoDependeDeLaUrgencia() {
        activos(pasoDeRol(item(Urgencia.ALTA, dias(2)), 1),
                pasoDeRol(item(Urgencia.MEDIA, dias(10)), 1),
                pasoDeRol(item(Urgencia.BAJA, dias(22)), 1));

        assertThat(api.recordatoriosPendientes(AHORA)).extracting(RecordatorioAprobacion::urgencia)
                .containsExactly(Urgencia.BAJA);
    }

    @Test
    void elSegundoPasoEsperaDesdeQueSeAproboElPrimeroNoDesdeQueSePidio() {
        AprobacionItem item = item(Urgencia.ALTA, dias(10));
        PasoItem primero = pasoDeRol(item, 1);
        primero.setEstado(EstadoPaso.APROBADO);
        primero.setDecididoEn(dias(1));
        PasoItem segundo = new PasoItem();
        segundo.setId(2L);
        segundo.setOrden(2);
        segundo.setTipoAprobador(TipoAprobador.SECTOR);
        segundo.setSectorId(5L);
        item.agregarPaso(segundo);
        activos(segundo);

        assertThat(api.recordatoriosPendientes(AHORA)).isEmpty();
        assertThat(api.recordatoriosPendientes(AHORA.plus(Duration.ofDays(3))))
                .singleElement().satisfies(r -> assertThat(r.sectorId()).isEqualTo(5L));
    }

    @Test
    void despuesDeUnRecordatorioNoSeRepiteHastaQuePaseOtroIntervalo() {
        PasoItem paso = pasoDeRol(item(Urgencia.ALTA, dias(30)), 1);
        paso.setUltimoRecordatorioEn(dias(1));
        activos(paso);

        assertThat(api.recordatoriosPendientes(AHORA)).isEmpty();
        assertThat(api.recordatoriosPendientes(AHORA.plus(Duration.ofDays(2)))).hasSize(1);
    }

    @Test
    void registrarRecordatorioGuardaLaFecha() {
        PasoItem paso = pasoDeRol(item(Urgencia.ALTA, dias(4)), 1);
        when(pasos.findById(paso.getId())).thenReturn(Optional.of(paso));

        api.registrarRecordatorio(paso.getId(), AHORA);

        assertThat(paso.getUltimoRecordatorioEn()).isEqualTo(AHORA);
        verify(pasos).save(paso);
    }

    private void activos(PasoItem... activos) {
        when(pasos.activosPendientes(EstadoCadena.EN_CURSO, EstadoPaso.PENDIENTE)).thenReturn(List.of(activos));
    }

    private static Instant dias(int haceCuantos) {
        return AHORA.minus(Duration.ofDays(haceCuantos));
    }

    private static AprobacionItem item(Urgencia urgencia, Instant solicitadoEn) {
        AprobacionItem item = new AprobacionItem();
        item.setItemId(9L);
        item.setSolicitudId(3L);
        item.setSolicitanteId(100L);
        item.setDetalle("Resmas");
        item.setUrgencia(urgencia);
        item.setSolicitadoEn(solicitadoEn);
        return item;
    }

    private static PasoItem pasoDeRol(AprobacionItem item, int orden) {
        PasoItem paso = new PasoItem();
        paso.setId((long) orden);
        paso.setOrden(orden);
        paso.setTipoAprobador(TipoAprobador.ROL);
        paso.setRol(Rol.SUPERVISOR);
        item.agregarPaso(paso);
        return paso;
    }
}
