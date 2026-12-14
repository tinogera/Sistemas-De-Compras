import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../api/catalogo';

import { normalizarCategoria, normalizarProveedor } from '../utils/catalogo';
import { extraerLista } from '../utils/paginas';

// El catálogo es chico: se carga entero y se filtra en pantalla. 100 es el máximo por página del backend.
const TAMANIO = 100;
// GET /categorias exige q o estado: se piden los tres estados y se juntan.
const ESTADOS = ['NUEVA', 'CONOCIDA', 'UNIFICADA'];
const REFRESCO_MS = 30_000;

/**
 * Carga las categorías (y, si se pide, los proveedores para contar cuántos usa cada una).
 * estado: 'cargando' | 'ok' | 'error'
 *
 * alLlegarNueva(categorias): se llama cuando, en una recarga en silencio, aparece una categoría NUEVA que no estaba.
 * Confirmar y unificar NO recargan solos: la pantalla llama a recargar() después de cada acción.
 */
export function useCategorias({ conProveedores = false, alLlegarNueva } = {}) {
  const [categorias, setCategorias] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [estado, setEstado] = useState('cargando');
  const [error, setError] = useState(null);

  const previas = useRef(null);
  const aviso = useRef(alLlegarNueva);
  useEffect(() => {
    aviso.current = alLlegarNueva;
  });

  const cargar = useCallback(
    async ({ signal, silencioso = false } = {}) => {
      if (!silencioso) {
        setEstado((e) => (e === 'ok' ? e : 'cargando'));
        setError(null);
      }
      try {
        const [porEstado, ps] = await Promise.all([
          Promise.all(ESTADOS.map((estado) => api.listarCategorias({ estado, size: TAMANIO }, signal))),
          conProveedores ? api.listarProveedores({ size: TAMANIO }, signal) : null,
        ]);
        const lista = porEstado.flatMap(extraerLista).map(normalizarCategoria);

        const antes = previas.current;
        previas.current = new Set(lista.map((c) => c.id));
        if (antes) {
          const nuevas = lista.filter((c) => c.estado === 'NUEVA' && !antes.has(c.id));
          if (nuevas.length) aviso.current?.(nuevas);
        }

        setCategorias(lista);
        if (ps) setProveedores(extraerLista(ps).map(normalizarProveedor));
        setEstado('ok');
        setError(null);
        return lista;
      } catch (e) {
        if (e.name === 'AbortError' || signal?.aborted) return null;
        if (!silencioso) {
          setEstado('error');
          setError(e);
        }
        return null;
      }
    },
    [conProveedores],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial (marca "cargando" y pide al backend)
    cargar({ signal: ctrl.signal });
    return () => ctrl.abort();
  }, [cargar]);

  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) cargar({ silencioso: true });
    }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  /**
   * PATCH a CONOCIDA, con nombre opcional.
   * @returns {Promise<{ok:true} | {ok:false, duplicado?:true, error:Error}>}  409 = ya existe una con ese nombre
   */
  const confirmar = useCallback(async (id, nombre) => {
    try {
      await api.confirmarCategoria(id, nombre ? { estado: 'CONOCIDA', nombre } : { estado: 'CONOCIDA' });
      return { ok: true };
    } catch (error) {
      return { ok: false, error, duplicado: error.codigo === 'DUPLICADO' || error.status === 409 };
    }
  }, []);

  /** POST unificar. @returns {Promise<{ok:true} | {ok:false, error:Error}>} */
  const unificar = useCallback(async (id, destinoId) => {
    try {
      await api.unificarCategoria(id, destinoId);
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }, []);

  return { categorias, proveedores, estado, error, recargar: cargar, confirmar, unificar };
}
