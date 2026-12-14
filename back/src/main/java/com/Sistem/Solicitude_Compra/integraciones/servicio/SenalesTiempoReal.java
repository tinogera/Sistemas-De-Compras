package com.Sistem.Solicitude_Compra.integraciones.servicio;

import com.Sistem.Solicitude_Compra.compartido.eventos.AprobacionCompletada;
import com.Sistem.Solicitude_Compra.compartido.eventos.AprobacionReabierta;
import com.Sistem.Solicitude_Compra.compartido.eventos.AprobacionRechazada;
import com.Sistem.Solicitude_Compra.compartido.eventos.CompraActualizada;
import com.Sistem.Solicitude_Compra.compartido.eventos.ItemAsignado;
import com.Sistem.Solicitude_Compra.compartido.eventos.ItemCancelado;
import com.Sistem.Solicitude_Compra.compartido.eventos.ItemResuelto;
import com.Sistem.Solicitude_Compra.compartido.eventos.OrdenEnviada;
import com.Sistem.Solicitude_Compra.compartido.eventos.OrdenGenerada;
import com.Sistem.Solicitude_Compra.compartido.eventos.PasoAprobacionActivado;
import com.Sistem.Solicitude_Compra.compartido.eventos.PasoDecidido;
import com.Sistem.Solicitude_Compra.compartido.eventos.PrecioTotalActualizado;
import com.Sistem.Solicitude_Compra.compartido.eventos.SolicitudCreada;
import com.Sistem.Solicitude_Compra.integraciones.servicio.Senal.Tipo;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Convierte los eventos del sistema en señales de tiempo real (T24.1).
 * Corren después del commit, así que cuando el front vuelve a pedir el detalle ya ve el cambio.
 */
@Component
public class SenalesTiempoReal {

    private final CorredorDeSenales corredor;

    public SenalesTiempoReal(CorredorDeSenales corredor) {
        this.corredor = corredor;
    }

    // Precio

    @ApplicationModuleListener
    void alActualizarseElPrecio(PrecioTotalActualizado e) {
        senal(Tipo.PRECIO_ACTUALIZADO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alCorregirseLaCompra(CompraActualizada e) {
        senal(Tipo.PRECIO_ACTUALIZADO, e.itemId(), e.solicitudId());
    }

    // Aprobación

    @ApplicationModuleListener
    void alActivarseUnPaso(PasoAprobacionActivado e) {
        senal(Tipo.APROBACION_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alDecidirseUnPaso(PasoDecidido e) {
        senal(Tipo.APROBACION_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alCompletarseLaAprobacion(AprobacionCompletada e) {
        senal(Tipo.APROBACION_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alReabrirseLaAprobacion(AprobacionReabierta e) {
        senal(Tipo.APROBACION_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alRechazarseLaAprobacion(AprobacionRechazada e) {
        senal(Tipo.APROBACION_CAMBIO, e.itemId(), e.solicitudId());
    }

    // Ítem

    @ApplicationModuleListener
    void alAsignarseElItem(ItemAsignado e) {
        senal(Tipo.ITEM_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alResolverseElItem(ItemResuelto e) {
        senal(Tipo.ITEM_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alCancelarseElItem(ItemCancelado e) {
        senal(Tipo.ITEM_CAMBIO, e.itemId(), e.solicitudId());
    }

    // Solicitudes y órdenes (filas nuevas en Bandeja y Órdenes)

    @ApplicationModuleListener
    void alCrearseLaSolicitud(SolicitudCreada e) {
        senal(Tipo.SOLICITUD_NUEVA, null, e.solicitudId());
    }

    @ApplicationModuleListener
    void alGenerarseLaOrden(OrdenGenerada e) {
        senal(Tipo.ORDEN_CAMBIO, e.itemId(), e.solicitudId());
    }

    @ApplicationModuleListener
    void alEnviarseLaOrden(OrdenEnviada e) {
        senal(Tipo.ORDEN_CAMBIO, e.itemId(), e.solicitudId());
    }

    private void senal(Tipo tipo, Long itemId, Long solicitudId) {
        corredor.publicar(new Senal(tipo, itemId, solicitudId));
    }
}
