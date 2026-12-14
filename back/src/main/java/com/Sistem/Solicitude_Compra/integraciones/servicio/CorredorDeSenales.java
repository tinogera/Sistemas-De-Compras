package com.Sistem.Solicitude_Compra.integraciones.servicio;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

/**
 * Registro en memoria de las conexiones de tiempo real (usuarioId → conexiones abiertas) y reparto de señales.
 *
 * <p>Límite conocido: vive en memoria, así que funciona con una sola instancia del backend. Con varias réplicas,
 * una señal llegaría solo a los clientes conectados a la instancia que la generó (ver T22.5).
 */
@Component
public class CorredorDeSenales {

    /** El front reconecta solo cuando vence. */
    static final long VENCIMIENTO_MS = Duration.ofMinutes(30).toMillis();

    private static final Logger log = LoggerFactory.getLogger(CorredorDeSenales.class);

    private final Map<Long, Set<SseEmitter>> conexiones = new ConcurrentHashMap<>();

    /** Abre una conexión para el usuario. */
    public SseEmitter conectar(Long usuarioId) {
        return registrar(usuarioId, new SseEmitter(VENCIMIENTO_MS));
    }

    SseEmitter registrar(Long usuarioId, SseEmitter conexion) {
        conexiones.computeIfAbsent(usuarioId, id -> ConcurrentHashMap.newKeySet()).add(conexion);
        conexion.onCompletion(() -> quitar(usuarioId, conexion));
        conexion.onTimeout(() -> {
            quitar(usuarioId, conexion);
            conexion.complete();
        });
        conexion.onError(error -> quitar(usuarioId, conexion));
        // Primer mensaje enseguida: el navegador sabe que la conexión quedó abierta.
        enviar(usuarioId, conexion, SseEmitter.event().comment("conectado"));
        return conexion;
    }

    /**
     * Manda la señal a todos los conectados: ver una señal con un id no da acceso a nada.
     * Nunca lanza: una conexión que falla se descarta y las demás siguen.
     */
    public void publicar(Senal senal) {
        conexiones.forEach((usuarioId, delUsuario) -> delUsuario.forEach(conexion ->
                enviar(usuarioId, conexion, SseEmitter.event().data(senal, MediaType.APPLICATION_JSON))));
    }

    /** Latido cada 25 s para que ningún proxy corte la conexión por inactividad. */
    @Scheduled(fixedRate = 25_000, initialDelay = 25_000)
    public void latido() {
        conexiones.forEach((usuarioId, delUsuario) -> delUsuario.forEach(conexion ->
                enviar(usuarioId, conexion, SseEmitter.event().comment("ping"))));
    }

    int conexionesActivas() {
        return conexiones.values().stream().mapToInt(Set::size).sum();
    }

    private void enviar(Long usuarioId, SseEmitter conexion, SseEventBuilder evento) {
        try {
            conexion.send(evento);
        } catch (IOException | IllegalStateException | IllegalArgumentException e) {
            // El cliente se fue (pestaña cerrada, red caída): se descarta esta conexión y se sigue con las demás.
            log.debug("Conexión de tiempo real del usuario {} descartada: {}", usuarioId, e.getMessage());
            quitar(usuarioId, conexion);
            try {
                conexion.complete();
            } catch (RuntimeException yaCerrada) {
                // Ya estaba cerrada: no hay nada más que hacer.
            }
        }
    }

    private void quitar(Long usuarioId, SseEmitter conexion) {
        conexiones.computeIfPresent(usuarioId, (id, delUsuario) -> {
            delUsuario.remove(conexion);
            return delUsuario.isEmpty() ? null : delUsuario;
        });
    }
}
