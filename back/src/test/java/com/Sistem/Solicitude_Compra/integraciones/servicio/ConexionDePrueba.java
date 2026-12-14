package com.Sistem.Solicitude_Compra.integraciones.servicio;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Conexión SSE de mentira: guarda lo que se le manda o falla a pedido, como un cliente que se fue. */
class ConexionDePrueba extends SseEmitter {

    final List<Object> datos = new CopyOnWriteArrayList<>();
    final List<String> comentarios = new CopyOnWriteArrayList<>();
    volatile boolean falla;
    volatile boolean completada;

    @Override
    public void send(SseEventBuilder evento) throws IOException {
        if (falla) {
            throw new IOException("Broken pipe");
        }
        for (var parte : evento.build()) {
            Object dato = parte.getData();
            if (dato instanceof Senal) {
                datos.add(dato);
            } else if (dato instanceof String texto && texto.startsWith(":")) {
                comentarios.add(texto.substring(1).trim());
            }
        }
    }

    @Override
    public synchronized void complete() {
        completada = true;
    }

    List<Senal> senales() {
        return datos.stream().map(Senal.class::cast).toList();
    }
}
