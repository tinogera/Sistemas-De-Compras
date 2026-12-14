package com.Sistem.Solicitude_Compra.catalogo.repositorio;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.Sistem.Solicitude_Compra.catalogo.dominio.Proveedor;

public interface ProveedorRepository extends JpaRepository<Proveedor, Long> {

    // Proveedores sugeridos para una categoría
    List<Proveedor> findByActivoTrueAndCategorias_IdOrderByRazonSocialAsc(Long categoriaId);

    List<Proveedor> findByCategorias_Id(Long categoriaId);

    // Buscador
    Page<Proveedor> findByRazonSocialContainingIgnoreCase(String texto, Pageable pageable);

    boolean existsByCuit(String cuit);

    boolean existsByCuitAndIdNot(String cuit, Long id);

    // cast(:q as String): si la primera llamada llega con q = null, Hibernate no puede deducir el tipo,
    // lo manda como bytea y deja ese plan en caché (lower(bytea) no existe en Postgres).
    @Query("""
        select p from Proveedor p
        where (cast(:q as String) is null or lower(p.razonSocial) like lower(concat('%', cast(:q as String), '%')))
          and (:activo is null or p.activo = :activo)
          and (:categoriaId is null or exists (
                select 1 from p.categorias c where c.id = :categoriaId))
        """)
    Page<Proveedor> buscar(@Param("q") String q,
                           @Param("categoriaId") Long categoriaId,
                           @Param("activo") Boolean activo,
                           Pageable pageable);
}
