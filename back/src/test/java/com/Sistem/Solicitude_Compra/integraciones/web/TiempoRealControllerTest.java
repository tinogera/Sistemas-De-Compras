package com.Sistem.Solicitude_Compra.integraciones.web;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.Sistem.Solicitude_Compra.auth.servicio.EntradaNoAutenticado;
import com.Sistem.Solicitude_Compra.auth.servicio.ManejadorAccesoDenegado;
import com.Sistem.Solicitude_Compra.auth.servicio.SeguridadConfig;
import com.Sistem.Solicitude_Compra.compartido.seguridad.UsuarioActual;
import com.Sistem.Solicitude_Compra.integraciones.servicio.CorredorDeSenales;
import com.Sistem.Solicitude_Compra.integraciones.servicio.SeguridadIntegracion;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** T24.1: el stream va con el JWT de siempre y abre una conexión a nombre del usuario. */
@WebMvcTest(TiempoRealController.class)
@Import({SeguridadConfig.class, SeguridadIntegracion.class, EntradaNoAutenticado.class,
        ManejadorAccesoDenegado.class, UsuarioActual.class})
@TestPropertySource(properties = {
        "app.jwt.secret=0123456789012345678901234567890123456789012345678901",
        "app.jwt.expiracion-horas=8",
        "app.n8n.api-key=clave-de-n8n"})
class TiempoRealControllerTest {

    private static final String URL = "/api/v1/tiempo-real";

    @Autowired MockMvc mockMvc;
    @Autowired JwtEncoder encoder;
    @MockitoBean CorredorDeSenales corredor;

    @Test
    void sinTokenEs401() throws Exception {
        mockMvc.perform(get(URL).accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("NO_AUTENTICADO"));
    }

    @Test
    void laApiKeyDeN8nNoAbreElStream() throws Exception {
        mockMvc.perform(get(URL).header("X-API-Key", "clave-de-n8n").accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void conTokenAbreElStreamANombreDelUsuario() throws Exception {
        when(corredor.conectar(42L)).thenReturn(new SseEmitter());

        mockMvc.perform(get(URL).header("Authorization", "Bearer " + jwt(42L)).accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isOk())
                .andExpect(request().asyncStarted())
                .andExpect(header().string("X-Accel-Buffering", "no"));

        verify(corredor).conectar(42L);
    }

    private String jwt(Long usuarioId) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(usuarioId.toString()).claim("rol", "SUPERVISOR")
                .claim("sectorId", 1L)
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(600)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS384).build(), claims))
                .getTokenValue();
    }
}
