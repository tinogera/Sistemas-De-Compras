package com.Sistem.Solicitude_Compra.auth.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.Sistem.Solicitude_Compra.auth.dominio.Sector;
import com.Sistem.Solicitude_Compra.auth.dominio.Usuario;
import com.Sistem.Solicitude_Compra.auth.repositorio.SectorRepository;
import com.Sistem.Solicitude_Compra.auth.repositorio.UsuarioRepository;
import java.util.List;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;

class DatosDePruebaTest {

    UsuarioRepository usuarios = mock(UsuarioRepository.class);
    SectorRepository sectores = mock(SectorRepository.class);
    PasswordEncoder encoder = mock(PasswordEncoder.class);

    @Test
    void conLaTablaVaciaCreaCincoSectoresYSeisUsuarios() throws Exception {
        when(usuarios.count()).thenReturn(0L);
        when(sectores.findAll()).thenReturn(List.of());
        when(sectores.save(any(Sector.class))).thenAnswer(i -> i.getArgument(0));
        when(encoder.encode("clave1234")).thenReturn("hash");

        new DatosDePrueba(usuarios, sectores, encoder, "clave1234", new MockEnvironment()).run();

        verify(sectores, times(5)).save(any(Sector.class));
        verify(usuarios, times(6)).save(any(Usuario.class));
    }

    @Test
    void losMailsSalenDeLaConfiguracionYSiFaltanQuedanLosDeTest() throws Exception {
        when(usuarios.count()).thenReturn(0L);
        when(sectores.findAll()).thenReturn(List.of());
        when(sectores.save(any(Sector.class))).thenAnswer(i -> i.getArgument(0));
        MockEnvironment entorno = new MockEnvironment()
                .withProperty("app.datos-prueba-emails.solicitante", "ana@ejemplo.com")
                .withProperty("app.datos-prueba-emails.admin", "beto@ejemplo.com")
                .withProperty("app.datos-prueba-emails.encargado2", " ")
                .withProperty("app.datos-prueba-nombres.solicitante", "Laura Gómez");

        new DatosDePrueba(usuarios, sectores, encoder, "clave1234", entorno).run();

        ArgumentCaptor<Usuario> creados = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarios, times(6)).save(creados.capture());
        // Vacío cuenta como que falta: queda el de prueba (en Docker una variable sin valor llega como "").
        assertThat(creados.getAllValues()).extracting(Usuario::getEmail).containsExactly(
                "ana@ejemplo.com", "encargado@test.com", "encargado2@test.com", "beto@ejemplo.com",
                "supervisor@test.com", "gg@test.com");
        assertThat(creados.getAllValues().getFirst().getNombre()).isEqualTo("Laura Gómez");
        assertThat(creados.getAllValues().get(1).getNombre()).isEqualTo("Encargado de prueba");
    }

    @Test
    void siYaHayUsuariosNoHaceNada() throws Exception {
        when(usuarios.count()).thenReturn(3L);

        new DatosDePrueba(usuarios, sectores, encoder, "clave1234", new MockEnvironment()).run();

        verify(usuarios, never()).save(any());
        verify(sectores, never()).save(any());
    }

    @Test
    void sinClaveConfiguradaFallaAlArrancar() {
        when(usuarios.count()).thenReturn(0L);

        assertThrows(IllegalStateException.class, () -> new DatosDePrueba(usuarios, sectores, encoder, "", new MockEnvironment()).run());
    }
}
