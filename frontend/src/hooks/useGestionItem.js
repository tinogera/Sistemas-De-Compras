import { useCallback, useEffect, useRef, useState } from 'react';
import * as compras from '../api/compras';
import { obtenerAprobacion } from '../api/aprobaciones';
import { crearProveedor } from '../api/catalogo';
import { extraerLista } from '../utils/paginas';
import { esConflicto, normalizarCadena, normalizarGestion } from '../utils/gestion';

const REFRESCO_MS = 30_000; // "tiempo real": se vuelve a pedir el ítem en silencio
const MARCA_MS = 2600;

const sugeridosDe = (r) => extraerLista(r).map((p) => ({ id: p.id, razonSocial: p.razonSocial }));

/**
 * Carga el ítem, los proveedores sugeridos y la cadena de aprobación, y expone las acciones de gestión.
 * estado: 'cargando' | 'ok' | 'error'
 *
 * Todas las escrituras mandan `version`. Si el backend contesta 409 queda `conflicto = true`
 * (las acciones se bloquean hasta llamar a recargar). Ante 422 / 403 la acción se recarga sola.
 *
 * Las acciones devuelven:
 *   { ok: true, ...datos }                       éxito (ya recargó)
 *   { ok: false, conflicto: true }               409 CONFLICTO_VERSION
 *   { ok: false, error, campos? }                otro error (el llamador decide cómo mostrarlo)
 *
 * alActualizar({ antes, despues }) se llama en cada recarga con { item, cadena } de antes y después:
 * sirve para avisar cambios que llegan "en vivo" (alguien aprobó, la cadena creció).
 */
export function useGestionItem(itemId, { alActualizar } = {}) {
  const [item, setItem] = useState(null);
  const [sugeridos, setSugeridos] = useState([]);
  const [cadena, setCadena] = useState(null);
  const [estado, setEstado] = useState('cargando');
  const [error, setError] = useState(null);
  const [conflicto, setConflicto] = useState(false);
  const [cotizacionNueva, setCotizacionNueva] = useState(null);

  const actual = useRef({ item: null, cadena: null });
  const aviso = useRef(alActualizar);
  const conflictoRef = useRef(false);
  const timer = useRef(null);
  useEffect(() => {
    aviso.current = alActualizar;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const marcarNueva = useCallback((id) => {
    setCotizacionNueva(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCotizacionNueva(null), MARCA_MS);
  }, []);

  /** @returns {Promise<{item, cadena} | null>} lo recién cargado, o null si falló / se canceló */
  const cargar = useCallback(
    async ({ signal, silencioso = false } = {}) => {
      if (!silencioso) {
        setEstado('cargando');
        setError(null);
      }
      try {
        const [crudo, sug, cad] = await Promise.all([
          compras.obtenerGestionItem(itemId),
          compras.sugerirProveedores(itemId).then(sugeridosDe).catch(() => null),
          obtenerAprobacion(itemId).then(normalizarCadena).catch(() => null),
        ]);
        if (signal?.aborted) return null;
        const nuevo = normalizarGestion(crudo);
        const antes = { ...actual.current };
        actual.current = { item: nuevo, cadena: cad };
        setItem(nuevo);
        setCadena(cad);
        if (sug) setSugeridos(sug);
        setEstado('ok');
        setError(null);
        if (antes.item) aviso.current?.({ antes, despues: actual.current });
        return actual.current;
      } catch (e) {
        if (e.name === 'AbortError' || signal?.aborted) return null;
        if (!silencioso) {
          setEstado('error');
          setError(e);
        }
        return null;
      }
    },
    [itemId],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    actual.current = { item: null, cadena: null };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial (marca "cargando" y pide al backend)
    cargar({ signal: ctrl.signal });
    return () => ctrl.abort();
  }, [cargar]);

  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden && !conflictoRef.current) cargar({ silencioso: true });
    }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  const hayConflicto = useCallback((v) => {
    conflictoRef.current = v;
    setConflicto(v);
  }, []);

  /** "Recargar el ítem" del aviso de conflicto. */
  const recargar = useCallback(async () => {
    const r = await cargar({ silencioso: true });
    if (r) hayConflicto(false);
    return Boolean(r);
  }, [cargar, hayConflicto]);

  /** Corre una escritura, recarga y traduce los errores. */
  const ejecutar = useCallback(
    async (fn) => {
      try {
        const resultado = await fn(actual.current.item.version);
        const fresco = await cargar({ silencioso: true });
        return { ok: true, resultado, ...fresco };
      } catch (e) {
        if (esConflicto(e)) {
          hayConflicto(true);
          return { ok: false, conflicto: true, error: e };
        }
        if (e.status === 422 || e.status === 403) await cargar({ silencioso: true });
        return { ok: false, error: e };
      }
    },
    [cargar, hayConflicto],
  );

  const id = itemId;

  const cargarCotizacion = useCallback(
    async (datos, archivo) => {
      try {
        const creada = await compras.cargarCotizacion(id, datos);
        let adjuntoFallo = false;
        if (archivo && creada?.id != null) {
          try {
            await compras.subirAdjuntoCotizacion(creada.id, archivo);
          } catch {
            adjuntoFallo = true; // la cotización ya quedó cargada: se puede adjuntar después
          }
        }
        if (creada?.id != null) marcarNueva(creada.id);
        const fresco = await cargar({ silencioso: true });
        return { ok: true, adjuntoFallo, id: creada?.id, ...fresco };
      } catch (e) {
        if (e.status === 422 || e.status === 403) await cargar({ silencioso: true });
        return { ok: false, error: e };
      }
    },
    [id, cargar, marcarNueva],
  );

  const adjuntarPresupuesto = useCallback(
    async (cotizacionId, archivo) => {
      try {
        await compras.subirAdjuntoCotizacion(cotizacionId, archivo);
        const fresco = await cargar({ silencioso: true });
        return { ok: true, ...fresco };
      } catch (e) {
        return { ok: false, error: e };
      }
    },
    [cargar],
  );

  const elegir = useCallback((cotizacionId) => ejecutar((v) => compras.elegirCotizacion(id, cotizacionId, v)), [id, ejecutar]);
  const fijarPrecio = useCallback(
    (precioTotal, moneda) => ejecutar((version) => compras.fijarPrecioTotal(id, { precioTotal, moneda, version })),
    [id, ejecutar],
  );
  const quitarPrecio = useCallback(() => ejecutar((v) => compras.quitarPrecioTotal(id, v)), [id, ejecutar]);
  const comprar = useCallback(
    (proveedorId) => ejecutar((version) => compras.comprarItem(id, { ...(proveedorId ? { proveedorId } : {}), version })),
    [id, ejecutar],
  );
  const corregirCompra = useCallback(
    (datos) => ejecutar((version) => compras.editarCompra(id, { ...datos, version })),
    [id, ejecutar],
  );
  const rechazar = useCallback((motivo) => ejecutar((v) => compras.rechazarItem(id, motivo, v)), [id, ejecutar]);

  const pasarmelo = useCallback(async () => {
    try {
      await compras.reasignarItem(id);
      const fresco = await cargar({ silencioso: true });
      return { ok: true, ...fresco };
    } catch (e) {
      return { ok: false, error: e };
    }
  }, [id, cargar]);

  const tomar = useCallback(async () => {
    try {
      await compras.tomarItem(id);
      const fresco = await cargar({ silencioso: true });
      return { ok: true, ...fresco };
    } catch (e) {
      if (e.codigo === 'YA_ASIGNADO' || e.status === 409) {
        await cargar({ silencioso: true });
        return { ok: false, yaAsignado: true, error: e };
      }
      return { ok: false, error: e };
    }
  }, [id, cargar]);

  /** Alta rápida de proveedor dentro del modal: queda asociado a la categoría del ítem. */
  const altaRapidaProveedor = useCallback(
    async ({ razonSocial, cuit, email }) => {
      try {
        const nuevo = await crearProveedor({
          razonSocial,
          cuit: cuit || null,
          email: email || null,
          categoriaIds: actual.current.item?.categoriaId != null ? [actual.current.item.categoriaId] : [],
        });
        const proveedor = { id: nuevo.id, razonSocial: nuevo.razonSocial ?? razonSocial };
        setSugeridos((s) => [...s, proveedor]);
        return { ok: true, proveedor };
      } catch (e) {
        return { ok: false, error: e };
      }
    },
    [],
  );

  return {
    item, sugeridos, cadena, estado, error, conflicto, cotizacionNueva,
    recargar, cargarCotizacion, adjuntarPresupuesto, elegir, fijarPrecio, quitarPrecio,
    comprar, corregirCompra, rechazar, pasarmelo, tomar, altaRapidaProveedor,
  };
}
