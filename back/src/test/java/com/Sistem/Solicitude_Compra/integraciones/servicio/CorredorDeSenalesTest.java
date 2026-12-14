package com.Sistem.Solicitude_Compra.integraciones.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.Sistem.Solicitude_Compra.integraciones.servicio.Senal.Tipo;
import org.junit.jupiter.api.Test;

class CorredorDeSenalesTest {

    private final CorredorDeSenales corredor = new CorredorDeSenales();
    private final Senal precio = new Senal(Tipo.PRECIO_ACTUALIZADO, 4021L, 1587L);

    @Test
    void alConectarseRecibeUnPrimerMensajeYQuedaRegistrada() {
        ConexionDePrueba conexion = new ConexionDePrueba();

        corredor.registrar(7L, conexion);

        assertThat(conexion.comentarios).containsExactly("conectado");
        assertThat(corredor.conexionesActivas()).isEqualTo(1);
    }

    @Test
    void unaSenalLlegaATodasLasConexionesDeTodosLosUsuarios() {
        ConexionDePrueba ana = new ConexionDePrueba();
        ConexionDePrueba anaOtraPestania = new ConexionDePrueba();
        ConexionDePrueba beto = new ConexionDePrueba();
        corredor.registrar(1L, ana);
        corredor.registrar(1L, anaOtraPestania);
        corredor.registrar(2L, beto);

        corredor.publicar(precio);

        assertThat(ana.senales()).containsExactly(precio);
        assertThat(anaOtraPestania.senales()).containsExactly(precio);
        assertThat(beto.senales()).containsExactly(precio);
    }

    @Test
    void unaConexionQueFallaSeDescartaSinAfectarALasDemasNiLanzar() {
        ConexionDePrueba caida = new ConexionDePrueba();
        ConexionDePrueba sana = new ConexionDePrueba();
        corredor.registrar(1L, caida);
        corredor.registrar(2L, sana);
        caida.falla = true;

        assertThatCode(() -> corredor.publicar(precio)).doesNotThrowAnyException();

        assertThat(sana.senales()).containsExactly(precio);
        assertThat(caida.completada).isTrue();
        assertThat(corredor.conexionesActivas()).isEqualTo(1);

        corredor.publicar(precio);
        assertThat(sana.senales()).hasSize(2);
    }

    @Test
    void elLatidoMandaUnComentarioYDescartaLasConexionesMuertas() {
        ConexionDePrueba viva = new ConexionDePrueba();
        ConexionDePrueba muerta = new ConexionDePrueba();
        corredor.registrar(1L, viva);
        corredor.registrar(1L, muerta);
        muerta.falla = true;

        corredor.latido();

        assertThat(viva.comentarios).containsExactly("conectado", "ping");
        assertThat(viva.senales()).isEmpty();
        assertThat(corredor.conexionesActivas()).isEqualTo(1);
    }

    @Test
    void sinConexionesPublicarNoHaceNada() {
        assertThatCode(() -> corredor.publicar(precio)).doesNotThrowAnyException();
        assertThat(corredor.conexionesActivas()).isZero();
    }
}
