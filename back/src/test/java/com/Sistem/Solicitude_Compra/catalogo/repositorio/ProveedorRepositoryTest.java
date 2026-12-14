package com.Sistem.Solicitude_Compra.catalogo.repositorio;

import static org.assertj.core.api.Assertions.assertThat;
import com.Sistem.Solicitude_Compra.TestcontainersConfiguration;
import com.Sistem.Solicitude_Compra.catalogo.dominio.Proveedor;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class ProveedorRepositoryTest {
    @Autowired ProveedorRepository proveedores;

    private static final PageRequest PAGINA = PageRequest.of(0, 20, Sort.by("razonSocial"));

    @Test
    void sinFiltrosDevuelveTodos() {
        guardar("Acme SA", true);
        guardar("Muebles del Sur", false);
        proveedores.flush();

        assertThat(proveedores.buscar(null, null, null, PAGINA))
                .extracting(Proveedor::getRazonSocial).containsExactly("Acme SA", "Muebles del Sur");
    }

    @Test
    void filtraPorTextoSinDistinguirMayusculasYPorActivo() {
        guardar("Acme SA", true);
        guardar("ACME Servicios", false);
        guardar("Muebles del Sur", true);
        proveedores.flush();

        assertThat(proveedores.buscar("acme", null, null, PAGINA))
                .extracting(Proveedor::getRazonSocial).containsExactlyInAnyOrder("ACME Servicios", "Acme SA");
        assertThat(proveedores.buscar(null, null, true, PAGINA))
                .extracting(Proveedor::getRazonSocial).containsExactly("Acme SA", "Muebles del Sur");
        assertThat(proveedores.buscar("acme", null, true, PAGINA))
                .extracting(Proveedor::getRazonSocial).containsExactly("Acme SA");
    }

    private void guardar(String razonSocial, boolean activo) {
        Proveedor proveedor = new Proveedor();
        proveedor.setRazonSocial(razonSocial);
        proveedor.setActivo(activo);
        proveedores.save(proveedor);
    }
}
