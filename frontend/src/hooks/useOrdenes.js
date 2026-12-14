import { useCallback, useEffect, useState } from 'react';
import * as api from '../api/ordenes';
import { useRecargaEnVivo } from '../tiempoReal/useTiempoReal';

import { normalizarOrden } from '../utils/ordenes';
import { extraerLista } from '../utils/paginas';

const TAMANIO = 200; // la pantalla pagina y filtra en el cliente

/**
 * Carga las órdenes con fetch y expone la acción de marcar como enviada.
 * estado: 'cargando' | 'ok' | 'error'
 */
export function useOrdenes() {
  const [ordenes, setOrdenes] = useState([]);
  const [estado, setEstado] = useState('cargando');
  const [ahora, setAhora] = useState(() => new Date());

  const cargar = useCallback(async ({ signal, silencioso = false } = {}) => {
    if (!silencioso) setEstado('cargando');
    try {
      const crudas = await api.listarOrdenes({ size: TAMANIO, sort: 'id,desc' }, signal);
      const lista = extraerLista(crudas).map(normalizarOrden);
      setOrdenes(lista);
      setAhora(new Date());
      setEstado('ok');
      return lista;
    } catch (e) {
      if (e.name === 'AbortError') return [];
      if (!silencioso) setEstado('error');
      return [];
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial (marca "cargando" y pide al backend)
    cargar({ signal: ctrl.signal });
    return () => ctrl.abort();
  }, [cargar]);

  // Una orden generada o enviada (por otro Encargado, por ejemplo) aparece sin recargar.
  useRecargaEnVivo((senal) => senal.tipo === 'ORDEN_CAMBIO', () => cargar({ silencioso: true }));

  // "hace X" y el aviso de 48 h se mantienen al día
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  /**
   * @returns {Promise<{ok:true} | {ok:false, yaEnviada:true, orden?:object} | {ok:false, error:Error}>}
   */
  const marcarOrdenEnviada = useCallback(
    async (id) => {
      try {
        await api.marcarOrdenEnviada(id);
        await cargar({ silencioso: true });
        return { ok: true };
      } catch (error) {
        if (error.codigo === 'ORDEN_YA_ENVIADA') {
          // Otro Encargado se adelantó: traemos quién la marcó
          const lista = await cargar({ silencioso: true });
          return { ok: false, yaEnviada: true, orden: lista.find((o) => o.id === id) };
        }
        return { ok: false, error };
      }
    },
    [cargar],
  );

  return { ordenes, estado, ahora, recargar: cargar, marcarOrdenEnviada };
}
