import { useEffect, useState } from 'react';
import * as api from '../api/catalogo';

import { useDebounce } from './useDebounce';
import { limpiar, normalizarProveedor, sinSufijo } from '../utils/catalogo';
import { extraerLista } from '../utils/paginas';

const SUFIJOS = /\b(sa|srl|sas|inc)\b\.?/gi;

/**
 * Mientras se escribe la razón social de un proveedor NUEVO, busca uno ya cargado con nombre parecido
 * (igual sin SA / SRL / SAS / Inc) para avisar "¿Es X? Ya está cargado".
 * @returns {object|null} el proveedor parecido, o null
 */
export function useProveedorParecido(razonSocial, activo) {
  const escrito = useDebounce(limpiar(razonSocial), 350);
  const clave = sinSufijo(escrito);
  const [res, setRes] = useState(null); // { clave, proveedor }

  useEffect(() => {
    if (!activo || clave.length < 4) return undefined;
    const ctrl = new AbortController();
    const q = escrito.replace(SUFIJOS, '').replace(/\s+/g, ' ').trim();
    api.listarProveedores({ q, size: 5 }, ctrl.signal)
      .then((r) => {
        const proveedor = extraerLista(r).map(normalizarProveedor).find((p) => sinSufijo(p.razonSocial) === clave) ?? null;
        setRes({ clave, proveedor });
      })
      .catch(() => {}); // es solo una ayuda: si falla, no se muestra nada
    return () => ctrl.abort();
  }, [escrito, clave, activo]);

  return activo && res?.clave === clave ? res.proveedor : null;
}
