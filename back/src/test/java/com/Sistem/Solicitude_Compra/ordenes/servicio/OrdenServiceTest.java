package com.Sistem.Solicitude_Compra.ordenes.servicio;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import com.Sistem.Solicitude_Compra.auth.AuthApi;
import com.Sistem.Solicitude_Compra.auth.UsuarioResumen;
import com.Sistem.Solicitude_Compra.compartido.tipos.Rol;
import com.Sistem.Solicitude_Compra.ordenes.dominio.EstadoOrden;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;
import com.Sistem.Solicitude_Compra.compartido.errores.NoEncontradoException;
import com.Sistem.Solicitude_Compra.compartido.errores.ReglaNegocioException;
import com.Sistem.Solicitude_Compra.compartido.eventos.OrdenEnviada;
import com.Sistem.Solicitude_Compra.compartido.tipos.Moneda;
import com.Sistem.Solicitude_Compra.compartido.tipos.TipoItem;
import com.Sistem.Solicitude_Compra.ordenes.dominio.OrdenPedido;
import com.Sistem.Solicitude_Compra.ordenes.repositorio.OrdenPedidoRepository;
import com.Sistem.Solicitude_Compra.ordenes.web.OrdenResponse;

class OrdenServiceTest {

    OrdenPedidoRepository ordenes = mock(OrdenPedidoRepository.class);
    ApplicationEventPublisher eventos = mock(ApplicationEventPublisher.class);
    AuthApi authApi = mock(AuthApi.class);
    OrdenService service = new OrdenService(ordenes, eventos, authApi);

    @Test
    void ordenInexistenteDa404() {
        when(ordenes.findById(1L)).thenReturn(Optional.empty());

        assertThrows(NoEncontradoException.class, () -> service.marcarEnviada(1L, 5L));
        verify(eventos, never()).publishEvent(any(Object.class));
    }

    @Test
    void siCambiaLaFilaPublicaOrdenEnviada() {
        OrdenPedido orden = orden();
        when(ordenes.findById(1L)).thenReturn(Optional.of(orden));
        when(ordenes.marcarEnviada(eq(1L), eq(5L), any())).thenReturn(1);

        service.marcarEnviada(1L, 5L);

        ArgumentCaptor<OrdenEnviada> publicado = ArgumentCaptor.forClass(OrdenEnviada.class);
        verify(eventos).publishEvent(publicado.capture());
        assertEquals(10L, publicado.getValue().itemId());
        assertEquals(20L, publicado.getValue().solicitudId());
        assertEquals(5L, publicado.getValue().usuarioId());
    }

    @Test
    void siYaEstabaEnviadaDa422YNoPublica() {
        when(ordenes.findById(1L)).thenReturn(Optional.of(orden()));
        when(ordenes.marcarEnviada(eq(1L), eq(5L), any())).thenReturn(0);

        ReglaNegocioException error = assertThrows(ReglaNegocioException.class,
                () -> service.marcarEnviada(1L, 5L));

        assertEquals("ORDEN_YA_ENVIADA", error.getCodigo());
        verify(eventos, never()).publishEvent(any(Object.class));
    }

    @Test
    void listarSinEstadoTraeTodasConLasMasNuevasPrimero() {
        when(ordenes.findAll(any(Pageable.class))).thenReturn(Page.empty());

        service.listar(null, PageRequest.of(2, 10, Sort.by("numero")));

        ArgumentCaptor<Pageable> pagina = ArgumentCaptor.forClass(Pageable.class);
        verify(ordenes).findAll(pagina.capture());
        assertEquals(2, pagina.getValue().getPageNumber());
        assertEquals(Sort.by(Sort.Direction.DESC, "emitidaEn"), pagina.getValue().getSort());
    }

    @Test
    void listarConEstadoFiltraPorEseEstado() {
        when(ordenes.findByEstado(eq(EstadoOrden.GENERADA), any(Pageable.class))).thenReturn(Page.empty());

        service.listar(EstadoOrden.GENERADA, PageRequest.of(0, 20));

        verify(ordenes).findByEstado(eq(EstadoOrden.GENERADA), any(Pageable.class));
        verify(ordenes, never()).findAll(any(Pageable.class));
    }

    @Test
    void obtenerUnaOrdenInexistenteDa404() {
        when(ordenes.findById(1L)).thenReturn(Optional.empty());

        assertThrows(NoEncontradoException.class, () -> service.obtener(1L));
    }

    @Test
    void obtenerUnaOrdenSinEnviarNoPideElNombreDeQuienLaEnvio() {
        when(ordenes.findById(1L)).thenReturn(Optional.of(orden()));

        assertNull(service.obtener(1L).enviadaPorNombre());
        verify(authApi, never()).obtenerUsuario(any());
    }

    @Test
    void obtenerUnaOrdenEnviadaTraeElNombreDeQuienLaEnvio() {
        OrdenPedido orden = orden();
        ReflectionTestUtils.setField(orden, "enviadaPor", 5L);
        when(ordenes.findById(1L)).thenReturn(Optional.of(orden));
        when(authApi.obtenerUsuario(5L))
                .thenReturn(new UsuarioResumen(5L, "Laura", "laura@test.com", Rol.ENCARGADO, 1L, true));

        assertEquals("Laura", service.obtener(1L).enviadaPorNombre());
    }

    @Test
    void laListaTraeSolicitanteSectorYQuienLaEnvioBuscandoCadaUnoUnaSolaVez() {
        OrdenPedido una = orden();
        una.asignarSolicitante(7L, 3L);
        ReflectionTestUtils.setField(una, "enviadaPor", 5L);
        OrdenPedido otra = new OrdenPedido(2L, 11L, 21L, 30L, "Papelera SA", 9L, TipoItem.PRODUCTO,
                "Resmas", new BigDecimal("2"), Moneda.ARS, new BigDecimal("500.00"));
        otra.asignarSolicitante(7L, 3L);
        when(ordenes.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(una, otra)));
        when(authApi.obtenerUsuario(7L))
                .thenReturn(new UsuarioResumen(7L, "Ana", "ana@test.com", Rol.SOLICITANTE, 3L, true));
        when(authApi.obtenerUsuario(5L))
                .thenReturn(new UsuarioResumen(5L, "Laura", "laura@test.com", Rol.ENCARGADO, 1L, true));
        when(authApi.nombreSector(3L)).thenReturn("Recursos Humanos");

        List<OrdenResponse> lista = service.listarConNombres(null, PageRequest.of(0, 20)).getContent();

        assertEquals("Ana", lista.get(0).solicitanteNombre());
        assertEquals("Recursos Humanos", lista.get(0).solicitanteSector());
        assertEquals("Laura", lista.get(0).enviadaPorNombre());
        assertFalse(lista.get(0).conCotizacion());
        assertNull(lista.get(1).enviadaPorNombre());
        assertTrue(lista.get(1).conCotizacion());
        verify(authApi, times(1)).obtenerUsuario(7L);
        verify(authApi, times(1)).nombreSector(3L);
    }

    @Test
    void unaOrdenViejaSinSolicitanteNoRompeLaLista() {
        when(ordenes.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(orden())));

        OrdenResponse r = service.listarConNombres(null, PageRequest.of(0, 20)).getContent().get(0);

        assertNull(r.solicitanteNombre());
        assertNull(r.solicitanteSector());
        verify(authApi, never()).nombreSector(any());
    }

    private static OrdenPedido orden() {
        return new OrdenPedido(1L, 10L, 20L, 30L, "Papelera SA", null, TipoItem.PRODUCTO,
                "Lapiceras", new BigDecimal("20"), Moneda.ARS, new BigDecimal("1000.00"));
    }
}
