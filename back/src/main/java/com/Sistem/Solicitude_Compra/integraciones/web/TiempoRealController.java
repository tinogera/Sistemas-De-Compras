package com.Sistem.Solicitude_Compra.integraciones.web;

import com.Sistem.Solicitude_Compra.compartido.seguridad.UsuarioActual;
import com.Sistem.Solicitude_Compra.integraciones.servicio.CorredorDeSenales;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Stream de señales de tiempo real (Server-Sent Events). Va con el JWT de siempre: el front lo abre con
 * fetch (EventSource no puede mandar el header Authorization), así que el token nunca viaja en la URL.
 */
@RestController
@RequestMapping("/api/v1/tiempo-real")
public class TiempoRealController {

    private final CorredorDeSenales corredor;
    private final UsuarioActual usuarioActual;

    public TiempoRealController(CorredorDeSenales corredor, UsuarioActual usuarioActual) {
        this.corredor = corredor;
        this.usuarioActual = usuarioActual;
    }

    @GetMapping(produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter conectar(HttpServletResponse respuesta) {
        // Que ningún proxy (el nginx de la demo, por ejemplo) guarde las señales en un buffer antes de mandarlas.
        respuesta.setHeader("Cache-Control", "no-cache");
        respuesta.setHeader("X-Accel-Buffering", "no");
        return corredor.conectar(usuarioActual.id());
    }
}
