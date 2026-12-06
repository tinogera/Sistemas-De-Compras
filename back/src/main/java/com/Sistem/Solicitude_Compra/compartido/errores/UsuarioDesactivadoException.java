package com.Sistem.Solicitude_Compra.compartido.errores;

import org.springframework.http.HttpStatus;

public class UsuarioDesactivadoException extends ErrorNegocioException {
    public UsuarioDesactivadoException() {
        super(HttpStatus.FORBIDDEN, "USUARIO_DESACTIVADO", "Tu usuario está desactivado");
    }
}
