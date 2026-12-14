import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../api/compras';
import { useRecargaEnVivo } from '../tiempoReal/useTiempoReal';

import { esMio, extraerLista, normalizarItem } from '../utils/bandeja';

const TAMANIO = 200; // la pantalla pagina en el cliente
const REFRESCO_MS = 30_000; // "en vivo": se vuelve a pedir la lista en silencio
const RESALTADO_MS = 2500;

const sinId = (set, id) => {
  const nuevo = new Set(set);
  nuevo.delete(id);
  return nuevo;
};

/**
 * Carga la bandeja con fetch, la mantiene al día y expone tomar / reasignar.
 * estado: 'cargando' | 'ok' | 'error'
 *
 * Eventos en vivo (comparando cada recarga con la anterior):
 *   alLlegarNuevos(items)  ítems que no estaban y quedaron sin tomar
 *   alAprobarse(items)     ítems míos cuya aprobación pasó a APROBADA
 * Se recarga en silencio al llegar una señal de tiempo real (T24.2) y, por las dudas, cada 30 s.
 */
export function useBandeja({ yoId, alLlegarNuevos, alAprobarse } = {}) {
  const [items, setItems] = useState([]);
  const [estado, setEstado] = useState('cargando');
  const [error, setError] = useState(null);
  const [ahora, setAhora] = useState(() => new Date());
  const [nuevas, setNuevas] = useState(() => new Set());
  const [resaltadas, setResaltadas] = useState(() => new Set());
  const [tomando, setTomando] = useState(() => new Set());

  const previos = useRef(null);
  const timers = useRef(new Set());
  const avisos = useRef({});
  useEffect(() => {
    avisos.current = { yoId, alLlegarNuevos, alAprobarse };
  });
  useEffect(() => {
    const pendientes = timers.current;
    return () => pendientes.forEach(clearTimeout);
  }, []);

  const resaltar = useCallback((ids) => {
    if (!ids.length) return;
    setResaltadas((s) => new Set([...s, ...ids]));
    const t = setTimeout(() => {
      timers.current.delete(t);
      setResaltadas((s) => ids.reduce(sinId, s));
    }, RESALTADO_MS);
    timers.current.add(t);
  }, []);

  const detectarCambios = useCallback(
    (lista) => {
      const antes = previos.current;
      previos.current = new Map(lista.map((i) => [i.itemId, i]));
      if (!antes) return; // primera carga: nada es "nuevo"

      const nuevos = lista.filter((i) => !antes.has(i.itemId) && i.estado === 'PENDIENTE');
      if (nuevos.length) {
        setNuevas((s) => new Set([...s, ...nuevos.map((i) => i.itemId)]));
        avisos.current.alLlegarNuevos?.(nuevos);
      }

      const cambiados = lista.filter((i) => {
        const previo = antes.get(i.itemId);
        return previo && previo.estadoAprobacion !== i.estadoAprobacion;
      });
      resaltar(cambiados.map((i) => i.itemId));
      const aprobados = cambiados.filter(
        (i) => i.estadoAprobacion === 'APROBADA' && esMio(i, avisos.current.yoId),
      );
      if (aprobados.length) avisos.current.alAprobarse?.(aprobados);
    },
    [resaltar],
  );

  /** @returns {Promise<object[] | null>} la lista nueva, o null si falló / se canceló */
  const cargar = useCallback(
    async ({ signal, silencioso = false } = {}) => {
      if (!silencioso) {
        setEstado('cargando');
        setError(null);
      }
      try {
        const lista = extraerLista(await api.listarBandeja({ size: TAMANIO }, signal)).map(normalizarItem);
        detectarCambios(lista);
        setItems(lista);
        setAhora(new Date());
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
    [detectarCambios],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial (marca "cargando" y pide al backend)
    cargar({ signal: ctrl.signal });
    return () => ctrl.abort();
  }, [cargar]);

  // Una solicitud nueva o un cambio de ítem, precio o aprobación cambia la lista; las órdenes no.
  useRecargaEnVivo((senal) => senal.tipo !== 'ORDEN_CAMBIO', () => cargar({ silencioso: true }));

  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) cargar({ silencioso: true });
    }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  /**
   * @returns {Promise<{ok:true, item?} | {ok:false, yaAsignado:true, item?} | {ok:false, error:Error}>}
   * 409 (YA_ASIGNADO): otro Encargado lo tomó entre que cargaste la lista y el clic → recarga y devuelve el ítem actualizado.
   */
  const tomar = useCallback(
    async (id) => {
      setTomando((s) => new Set(s).add(id));
      try {
        await api.tomarItem(id);
        setNuevas((s) => sinId(s, id));
        const lista = await cargar({ silencioso: true });
        return { ok: true, item: lista?.find((i) => i.itemId === id) };
      } catch (e) {
        if (e.codigo === 'YA_ASIGNADO' || e.status === 409) {
          const lista = await cargar({ silencioso: true });
          resaltar([id]);
          return { ok: false, yaAsignado: true, item: lista?.find((i) => i.itemId === id) };
        }
        return { ok: false, error: e };
      } finally {
        setTomando((s) => sinId(s, id));
      }
    },
    [cargar, resaltar],
  );

  /** @returns {Promise<{ok:true} | {ok:false, error:Error}>} */
  const reasignar = useCallback(
    async (id) => {
      try {
        await api.reasignarItem(id);
        await cargar({ silencioso: true });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e };
      }
    },
    [cargar],
  );

  return { items, estado, error, ahora, nuevas, resaltadas, tomando, recargar: cargar, tomar, reasignar };
}
