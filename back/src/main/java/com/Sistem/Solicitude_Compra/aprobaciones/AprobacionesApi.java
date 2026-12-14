package com.Sistem.Solicitude_Compra.aprobaciones;

import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.EstadoCadena;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.EstadoPaso;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.Enums.TipoAprobador;
import com.Sistem.Solicitude_Compra.aprobaciones.dominio.PasoItem;
import com.Sistem.Solicitude_Compra.aprobaciones.repository.AprobacionItemRepository;
import com.Sistem.Solicitude_Compra.aprobaciones.repository.PasoItemRepository;
import com.Sistem.Solicitude_Compra.compartido.errores.NoEncontradoException;
import com.Sistem.Solicitude_Compra.compartido.tipos.Rol;
import com.Sistem.Solicitude_Compra.compartido.tipos.Urgencia;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** API pública del módulo Aprobaciones para los demás módulos (hoy: Integraciones, para avisos y recordatorios). */
@Service
@Transactional(readOnly = true)
public class AprobacionesApi {

    /** El mismo ritmo que los recordatorios al Encargado (T15.5): ALTA cada 3 días, MEDIA y BAJA cada 3 semanas. */
    static final Duration INTERVALO_ALTA = Duration.ofDays(3);
    static final Duration INTERVALO_MEDIA_Y_BAJA = Duration.ofDays(21);

    private final AprobacionItemRepository aprobaciones;
    private final PasoItemRepository pasos;

    public AprobacionesApi(AprobacionItemRepository aprobaciones, PasoItemRepository pasos) {
        this.aprobaciones = aprobaciones;
        this.pasos = pasos;
    }

    public Optional<DatosParaAviso> datosParaAviso(Long itemId) {
        return aprobaciones.findById(itemId)
                .map(i -> new DatosParaAviso(i.getSolicitanteId(), i.getSectorId(), i.getDetalle()));
    }

    /**
     * Pasos que esperan decisión y a los que ya les toca recordatorio (T23.8): el último recordatorio o, si nunca
     * hubo, el momento en que el paso empezó a esperar, más el intervalo de la urgencia, ya pasó.
     */
    public List<RecordatorioAprobacion> recordatoriosPendientes(Instant ahora) {
        return pasos.activosPendientes(EstadoCadena.EN_CURSO, EstadoPaso.PENDIENTE).stream()
                .filter(p -> !desde(p).plus(intervalo(p.getItem().getUrgencia())).isAfter(ahora))
                .map(p -> new RecordatorioAprobacion(p.getId(), p.getItem().getItemId(),
                        p.getItem().getSolicitudId(), p.getItem().getDetalle(), p.getItem().getUrgencia(),
                        Duration.between(esperaDesde(p), ahora).toDays(), p.getTipoAprobador() == TipoAprobador.ROL
                                ? p.getRol() : null,
                        p.getTipoAprobador() == TipoAprobador.SECTOR ? p.getSectorId() : null,
                        p.getItem().getSolicitanteId()))
                .toList();
    }

    @Transactional
    public void registrarRecordatorio(Long pasoId, Instant cuando) {
        PasoItem paso = pasos.findById(pasoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el paso " + pasoId));
        paso.setUltimoRecordatorioEn(cuando);
        pasos.save(paso);
    }

    private static Instant desde(PasoItem p) {
        return p.getUltimoRecordatorioEn() != null ? p.getUltimoRecordatorioEn() : esperaDesde(p);
    }

    /** Cuándo empezó a esperar: al aprobarse el último paso anterior o, si es el primero, al pedirse el ítem. */
    private static Instant esperaDesde(PasoItem p) {
        return p.getItem().getPasos().stream()
                .filter(otro -> otro.getOrden() < p.getOrden())
                .map(PasoItem::getDecididoEn)
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(p.getItem().getSolicitadoEn());
    }

    private static Duration intervalo(Urgencia urgencia) {
        return urgencia == Urgencia.ALTA ? INTERVALO_ALTA : INTERVALO_MEDIA_Y_BAJA;
    }

    public record DatosParaAviso(Long solicitanteId, Long sectorId, String detalle) {
    }

    /** A quién va: a los usuarios con {@code rol} (paso de rol) o a los del {@code sectorId} (paso de sector). */
    public record RecordatorioAprobacion(Long pasoId, Long itemId, Long solicitudId, String detalle, Urgencia urgencia,
                                         long diasEsperando, Rol rol, Long sectorId, Long solicitanteId) {
    }
}
