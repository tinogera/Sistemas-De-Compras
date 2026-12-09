import { useCallback, useMemo, useState } from 'react';

import { PROVEEDOR_VACIO, huella, mascaraCuit, validarProveedor } from '../utils/catalogo';

const nuevoEstado = (modo = 'nuevo', proveedor = null, razonSocial = '') => {
  const valores = proveedor
    ? {
        razonSocial: proveedor.razonSocial,
        cuit: proveedor.cuit,
        contacto: proveedor.contacto,
        telefono: proveedor.telefono,
        email: proveedor.email,
        categoriaIds: [...proveedor.categoriaIds],
        activo: proveedor.activo,
      }
    : { ...PROVEEDOR_VACIO, categoriaIds: [], razonSocial };
  return {
    modo,
    proveedor, // el proveedor tal como está guardado (null si es nuevo)
    valores,
    // Con un nombre que vino de la búsqueda ("Crear «X»") el formulario ya cuenta como modificado
    base: huella(proveedor ? valores : PROVEEDOR_VACIO),
    tocado: {},
    intento: false,
    errorServidor: null,
    guardando: false,
  };
};

/**
 * Estado del formulario de proveedor (alta y edición): valores, campos tocados, validación y cambios sin guardar.
 * Los errores solo se muestran en campos tocados o después de intentar guardar (mostrarError).
 */
export function useFormProveedor() {
  const [s, setS] = useState(() => nuevoEstado());

  const errores = useMemo(() => validarProveedor(s.valores), [s.valores]);
  const errorCampos = s.errorServidor?.campos && typeof s.errorServidor.campos === 'object' ? s.errorServidor.campos : {};
  const cuitRepetido = Boolean(
    s.errorServidor && (s.errorServidor.codigo === 'CUIT_DUPLICADO' || (s.errorServidor.status === 409 && s.valores.cuit)),
  );

  const abrirNuevo = useCallback((razonSocial = '') => setS(nuevoEstado('nuevo', null, razonSocial)), []);
  const abrirEditar = useCallback((proveedor) => setS(nuevoEstado('editar', proveedor)), []);

  const cambiar = useCallback((campo, valor) => {
    setS((e) => ({
      ...e,
      valores: { ...e.valores, [campo]: campo === 'cuit' ? mascaraCuit(valor) : valor },
      tocado: { ...e.tocado, [campo]: true },
      errorServidor: null,
    }));
  }, []);

  const agregarCategoria = useCallback((id) => {
    setS((e) => ({
      ...e,
      valores: { ...e.valores, categoriaIds: [...e.valores.categoriaIds, id] },
      tocado: { ...e.tocado, categorias: true },
    }));
  }, []);

  const quitarCategoria = useCallback((id) => {
    setS((e) => ({
      ...e,
      valores: { ...e.valores, categoriaIds: e.valores.categoriaIds.filter((x) => x !== id) },
      tocado: { ...e.tocado, categorias: true },
    }));
  }, []);

  const quitarUltimaCategoria = useCallback(() => {
    setS((e) => ({
      ...e,
      valores: { ...e.valores, categoriaIds: e.valores.categoriaIds.slice(0, -1) },
      tocado: { ...e.tocado, categorias: true },
    }));
  }, []);

  const marcarIntento = useCallback(() => setS((e) => ({ ...e, intento: true, errorServidor: null })), []);
  const setGuardando = useCallback((guardando) => setS((e) => ({ ...e, guardando })), []);
  const setErrorServidor = useCallback((errorServidor) => setS((e) => ({ ...e, errorServidor })), []);

  /** Después de guardar una edición: los valores guardados pasan a ser la base. */
  const confirmarGuardado = useCallback((proveedor) => setS(nuevoEstado('editar', proveedor)), []);

  const mostrarError = (campo) => (s.tocado[campo] || s.intento) && (errores[campo] ?? errorCampos[campo]);

  return {
    modo: s.modo,
    editando: s.modo === 'editar',
    id: s.proveedor?.id ?? null,
    proveedor: s.proveedor,
    valores: s.valores,
    guardando: s.guardando,
    errorServidor: s.errorServidor,
    cuitRepetido,
    errores,
    hayErrores: Object.keys(errores).length > 0,
    sucio: huella(s.valores) !== s.base,
    mostrarError: (campo) => {
      const e = mostrarError(campo);
      if (e) return e;
      return campo === 'cuit' && cuitRepetido ? 'Ese CUIT ya pertenece a otro proveedor.' : null;
    },
    abrirNuevo,
    abrirEditar,
    cambiar,
    agregarCategoria,
    quitarCategoria,
    quitarUltimaCategoria,
    marcarIntento,
    setGuardando,
    setErrorServidor,
    confirmarGuardado,
  };
}
