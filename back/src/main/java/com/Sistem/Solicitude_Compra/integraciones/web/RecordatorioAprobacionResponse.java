package com.Sistem.Solicitude_Compra.integraciones.web;

import java.util.List;

/** Un paso de aprobación que espera hace rato y a quiénes recordárselo (T23.8). */
public record RecordatorioAprobacionResponse(Long pasoId, Long itemId, Long solicitudId, String detalle,
                                             String urgencia, long diasEsperando, List<String> destinatarios) {
}
