import { useEffect, useState } from 'react';
import { listarProveedores } from '../api/catalogo';
import { normalizarProveedor } from '../utils/catalogo';
import { extraerLista } from '../utils/paginas';

/**
 * Proveedores activos (para el select "Otros" de los modales). Se piden una sola vez, cuando `activo` es true.
 * Si falla, el select igual muestra los sugeridos.
 */
export function useProveedoresActivos(activo) {
  const [proveedores, setProveedores] = useState([]);
  useEffect(() => {
    if (!activo) return undefined;
    const ctrl = new AbortController();
    listarProveedores({ activo: true, size: 500 }, ctrl.signal)
      .then((r) => setProveedores(extraerLista(r).map(normalizarProveedor).map((p) => ({ id: p.id, razonSocial: p.razonSocial }))))
      .catch(() => {});
    return () => ctrl.abort();
  }, [activo]);
  return proveedores;
}
