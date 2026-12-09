export const URGENCIAS = {
  ALTA: { clase: 'alta', etiqueta: 'Alta', orden: 1 },
  MEDIA: { clase: 'media', etiqueta: 'Media', orden: 2 },
  BAJA: { clase: 'baja', etiqueta: 'Baja', orden: 3 },
};

/** El backend puede devolver un arreglo o una página ({ contenido: [...] }). */
export function extraerLista(r) {
  if (Array.isArray(r)) return r;
  return r?.contenido ?? r?.content ?? r?.items ?? [];
}

// "2026-12-10" se interpreta en hora local (new Date('2026-12-10') lo corre un día en Argentina)
function fechaLocal(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor));
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(valor);
}

/**
 * Convierte la respuesta del backend (BandejaItemResponse) a la forma que usa la UI.
 * Si tus nombres de campo difieren, este es el único lugar que hay que tocar.
 *
 * Campos esperados:
 *   itemId, solicitudId, tipo ('PRODUCTO'|'SERVICIO'), categoriaNombre, detalle, cantidad,
 *   urgencia ('ALTA'|'MEDIA'|'BAJA'), fechaNecesaria (ISO, fecha),
 *   precioEstimado, monedaEstimada, precioTotal (nullable), monedaTotal (nullable),
 *   estado ('PENDIENTE'|'EN_COTIZACION'), estadoAprobacion (null|'EN_CURSO'|'APROBADA'),
 *   encargadoId (nullable), encargadoNombre (nullable), todasVencidas (bool), version
 */
export function normalizarItem(r) {
  return {
    itemId: r.itemId,
    solicitudId: r.solicitudId,
    tipo: r.tipo,
    categoriaNombre: r.categoriaNombre,
    detalle: r.detalle,
    cantidad: r.cantidad,
    urgencia: r.urgencia,
    fechaNecesaria: fechaLocal(r.fechaNecesaria),
    precioEstimado: r.precioEstimado,
    monedaEstimada: r.monedaEstimada,
    precioTotal: r.precioTotal ?? null,
    monedaTotal: r.monedaTotal ?? null,
    estado: r.estado,
    estadoAprobacion: r.estadoAprobacion ?? null,
    encargadoId: r.encargadoId ?? r.encargado?.id ?? null,
    encargadoNombre: r.encargadoNombre ?? r.encargado?.nombre ?? null,
    todasVencidas: Boolean(r.todasVencidas),
    version: r.version,
  };
}

/** Con precio total y la cadena de aprobación terminada: el Encargado puede comprarlo ya. */
export const listoParaComprar = (i) => i.estado === 'EN_COTIZACION' && i.estadoAprobacion === 'APROBADA';

export const esMio = (i, yoId) => i.encargadoId != null && i.encargadoId === yoId;

/** Días desde hoy (0 = hoy, negativo = vencida). */
export function diasHasta(fecha, ahora) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return Math.round((fecha - hoy) / 864e5);
}

/** { texto, tono: 'vencida' | 'pronto' | undefined } */
export function pistaFecha(fecha, ahora) {
  const n = diasHasta(fecha, ahora);
  if (n < 0) return { texto: `vencida hace ${-n} ${-n === 1 ? 'día' : 'días'}`, tono: 'vencida' };
  if (n === 0) return { texto: 'es hoy', tono: 'pronto' };
  if (n <= 3) return { texto: `en ${n} ${n === 1 ? 'día' : 'días'}`, tono: 'pronto' };
  return { texto: `en ${n} días` };
}

/** Orden fijo: urgencia y, dentro de cada una, fecha necesaria. */
const porUrgenciaYFecha = (a, b) =>
  (URGENCIAS[a.urgencia]?.orden ?? 9) - (URGENCIAS[b.urgencia]?.orden ?? 9) ||
  a.fechaNecesaria - b.fechaNecesaria ||
  a.itemId - b.itemId;

export function filtrarBandeja(items, { paraComprar = false, urgencia = '', mios = false }, yoId) {
  return items
    .filter(
      (i) =>
        (!paraComprar || listoParaComprar(i)) &&
        (!urgencia || i.urgencia === urgencia) &&
        (!mios || esMio(i, yoId)),
    )
    .sort(porUrgenciaYFecha);
}

export function calcularResumen(items, yoId, ahora) {
  const mios = items.filter((i) => esMio(i, yoId));
  return {
    sinTomar: items.filter((i) => i.estado === 'PENDIENTE').length,
    mios: mios.length,
    listos: mios.filter(listoParaComprar).length,
    paraAtender: items.filter(
      (i) => diasHasta(i.fechaNecesaria, ahora) < 0 || (i.todasVencidas && esMio(i, yoId)),
    ).length,
  };
}
