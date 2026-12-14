export const HORAS_DEMORA = 48;

/**
 * Convierte la respuesta del backend (OrdenResponse) a la forma que usa la UI.
 * Si tus nombres de campo difieren, este es el único lugar que hay que tocar.
 *
 * Campos esperados:
 *   id, numero, itemId, solicitudId, tipo ('PRODUCTO'|'SERVICIO'), detalle,
 *   proveedorRazonSocial, cantidad, moneda ('ARS'|'USD'), precioUnitario, precioTotal,
 *   montoEnvio (nullable), estado ('GENERADA'|'ENVIADA'), emitidaEn (ISO),
 *   enviadaPorNombre (nullable), enviadaEn (ISO, nullable), conCotizacion (bool),
 *   solicitanteNombre, solicitanteSector,
 *   totalCorregido (opcional): { antes, despues }
 */
export function normalizarOrden(r) {
  return {
    id: r.id,
    numero: r.numero,
    itemId: r.itemId,
    solicitudId: r.solicitudId,
    tipo: r.tipo,
    detalle: r.detalle,
    proveedorRazonSocial: r.proveedorRazonSocial,
    cantidad: r.cantidad,
    moneda: r.moneda,
    precioUnitario: r.precioUnitario,
    precioTotal: r.precioTotal,
    montoEnvio: r.montoEnvio ?? null,
    estado: r.estado,
    emitidaEn: new Date(r.emitidaEn),
    enviadaPorNombre: r.enviadaPorNombre ?? null,
    enviadaEn: r.enviadaEn ? new Date(r.enviadaEn) : null,
    conCotizacion: Boolean(r.conCotizacion),
    // Las órdenes generadas antes de que se guardara el solicitante vienen sin estos datos.
    solicitanteNombre: r.solicitanteNombre ?? 'El solicitante',
    solicitanteSector: r.solicitanteSector ?? '—',
    corregida: r.totalCorregido ?? null,
  };
}

export const totalConEnvio = (o) => o.precioTotal + (o.montoEnvio || 0);

// "Sin enviar" hace más de 48 h
export const demorada = (o, ahora) =>
  o.estado === 'GENERADA' && (ahora - o.emitidaEn) / 36e5 > HORAS_DEMORA;

export function filtrarOrdenes(ordenes, { tab = '', buscar = '', prov = '', mon = '' }) {
  const q = buscar.trim().toLowerCase().replace(/^oc-?/, '').replace(/^#/, '');
  return ordenes
    .filter(
      (o) =>
        (!tab || o.estado === tab) &&
        (!prov || o.proveedorRazonSocial === prov) &&
        (!mon || o.moneda === mon) &&
        (!q ||
          String(o.numero).includes(q) ||
          o.detalle.toLowerCase().includes(q) ||
          String(o.solicitudId).includes(q)),
    )
    .sort((a, b) => b.numero - a.numero); // más nuevas primero
}

export function calcularResumen(ordenes, ahora) {
  const sinEnviar = ordenes.filter((o) => o.estado === 'GENERADA');
  const demoradas = sinEnviar.filter((o) => demorada(o, ahora)).length;
  const delMes = ordenes.filter(
    (o) =>
      o.emitidaEn.getMonth() === ahora.getMonth() &&
      o.emitidaEn.getFullYear() === ahora.getFullYear(),
  );
  const sumar = (moneda) =>
    delMes.filter((o) => o.moneda === moneda).reduce((t, o) => t + totalConEnvio(o), 0);
  const enviadas7d = ordenes.filter(
    (o) => o.enviadaEn && (ahora - o.enviadaEn) / 864e5 <= 7,
  ).length;

  return {
    sinEnviar: sinEnviar.length,
    demoradas,
    enviadas7d,
    ordenesDelMes: delMes.length,
    mesARS: Math.round(sumar('ARS')),
    mesUSD: sumar('USD'),
  };
}
