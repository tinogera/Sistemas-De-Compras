package com.Sistem.Solicitude_Compra.integraciones.servicio;

/**
 * Lo que viaja por el stream de tiempo real: solo el tipo de cambio y los ids, nunca datos de negocio.
 * El front, al recibirla, vuelve a pedir el detalle por REST, que es donde se controlan los permisos.
 */
public record Senal(Tipo tipo, Long itemId, Long solicitudId) {

    public enum Tipo {
        /** Cambió el precio total de un ítem (cotización elegida, precio a mano, corrección de compra). */
        PRECIO_ACTUALIZADO,
        /** Cambió la cadena de aprobación de un ítem (paso activado, decidido, completada, reabierta, rechazada). */
        APROBACION_CAMBIO,
        /** Cambió el estado de un ítem (asignado, resuelto, cancelado). */
        ITEM_CAMBIO,
        /** Entró una solicitud nueva (para la Bandeja de Compras). */
        SOLICITUD_NUEVA,
        /** Se generó o se envió una orden de compra. */
        ORDEN_CAMBIO
    }
}
