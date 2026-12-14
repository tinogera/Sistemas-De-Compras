import { useCallback, useEffect, useState } from 'react';
import * as api from '../api/catalogo';

import { normalizarProveedor } from '../utils/catalogo';
import { normalizarPagina } from '../utils/paginas';

export const POR_PAGINA = 20;

/**
 * Lista de proveedores con GET /proveedores?q=&activo=&page= (T06.3) y la acción de guardar.
 * `pagina` es 1-based en la pantalla; el backend recibe page 0-based.
 * estado: 'cargando' | 'ok' | 'error' (al cambiar el filtro se mantiene la lista anterior mientras llega la nueva)
 */
export function useProveedores({ q = '', soloActivos = true, pagina = 1 } = {}) {
  const [datos, setDatos] = useState({ items: [], total: 0, paginas: 1 });
  const [estado, setEstado] = useState('cargando');
  const [error, setError] = useState(null);

  const cargar = useCallback(
    async ({ signal, silencioso = false } = {}) => {
      if (!silencioso) {
        setEstado((e) => (e === 'ok' ? e : 'cargando'));
        setError(null);
      }
      try {
        const params = { q: q || undefined, activo: soloActivos ? true : undefined, page: pagina - 1, size: POR_PAGINA };
        const r = normalizarPagina(await api.listarProveedores(params, signal));
        setDatos({ ...r, items: r.items.map(normalizarProveedor) });
        setEstado('ok');
        setError(null);
        return true;
      } catch (e) {
        if (e.name === 'AbortError' || signal?.aborted) return false;
        if (!silencioso) {
          setEstado('error');
          setError(e);
        }
        return false;
      }
    },
    [q, soloActivos, pagina],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recarga al cambiar búsqueda o página
    cargar({ signal: ctrl.signal });
    return () => ctrl.abort();
  }, [cargar]);

  /**
   * Crea (id null) o edita. Después recarga la lista.
   * @returns {Promise<{ok:true, proveedor?:object} | {ok:false, error:Error}>}
   */
  const guardar = useCallback(
    async (id, datosProveedor) => {
      try {
        const r = id == null ? await api.crearProveedor(datosProveedor) : await api.editarProveedor(id, datosProveedor);
        await cargar({ silencioso: true });
        return { ok: true, proveedor: r?.id ? normalizarProveedor(r) : undefined };
      } catch (error) {
        return { ok: false, error };
      }
    },
    [cargar],
  );

  return { ...datos, estado, error, recargar: cargar, guardar };
}
