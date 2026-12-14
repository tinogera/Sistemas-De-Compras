import { fechaLocal } from './bandeja';
import { NF } from './formato';

export { NF };

/* ---------- Números y fechas ---------- */
/** "1.234,56" → 1234.56 · vacío o inválido → NaN */
export function parseNum(s) {
  const t = String(s ?? '').trim().replace(/\./g, '').replace(',', '.');
  return t === '' ? NaN : Number(t);
}

export const redondear = (n) => Math.round(n * 100) / 100;

export const hoy = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const f2 = (n) => String(n).padStart(2, '0');
export const fmtDM = (d) => `${f2(d.getDate())}/${f2(d.getMonth() + 1)}`;
export const aISO = (d) => `${d.getFullYear()}-${f2(d.getMonth() + 1)}-${f2(d.getDate())}`;
export const sumarDias = (d, n) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};
export const diasEntre = (d, desde = hoy()) => Math.round((d - desde) / 864e5);

const aFechaHora = (v) => (v ? new Date(v) : null);

/* ---------- Normalizadores ---------- */
/**
 * CotizacionResponse → forma de la UI. Si tus nombres de campo difieren, tocá solo esto.
 * Campos esperados: id, proveedorId, proveedorRazonSocial, moneda, precioUnitario, precioTotal (opcional),
 * fechaValidez, entregaEstimada, observaciones, estado ('CANDIDATA'|'SELECCIONADA'|'DESCARTADA'),
 * cantidadAdjuntos (opcional: hoy el backend no lo manda → tieneAdjunto queda en null = "no sé").
 */
export function normalizarCotizacion(c, cantidad) {
  const unitario = Number(c.precioUnitario);
  return {
    id: c.id,
    proveedorId: c.proveedorId ?? c.proveedor?.id ?? null,
    proveedor: c.proveedorRazonSocial ?? c.proveedorNombre ?? c.proveedor?.razonSocial ?? null,
    moneda: c.moneda,
    precioUnitario: unitario,
    total: c.precioTotal != null ? Number(c.precioTotal) : redondear(unitario * cantidad),
    fechaValidez: fechaLocal(c.fechaValidez),
    entregaEstimada: c.entregaEstimada ? fechaLocal(c.entregaEstimada) : null,
    observaciones: c.observaciones ?? '',
    estado: c.estado ?? 'CANDIDATA',
    tieneAdjunto: c.cantidadAdjuntos != null ? c.cantidadAdjuntos > 0 : (c.tieneAdjunto ?? null),
  };
}

/**
 * GestionItemDetalleResponse → forma de la UI.
 * Campos esperados (los que el backend todavía no manda quedan en null y la pantalla los oculta):
 *   itemId, solicitudId, tipo, categoriaId, categoriaNombre, detalle, cantidad, urgencia, fechaNecesaria,
 *   precioEstimado, monedaEstimada, precioTotal, monedaTotal, montoEnvio, cotizacionElegidaId,
 *   estado ('PENDIENTE'|'EN_COTIZACION'|'COMPRADO'|'RECHAZADO'), estadoAprobacion (null|'EN_CURSO'|'APROBADA'),
 *   encargadoId, encargadoNombre, version, motivoRechazo, cotizaciones[],
 *   proveedorCompraId / proveedorCompraNombre, ordenNumero (opcional),
 *   Falta en backend: solicitanteNombre, sectorNombre, observaciones, adjuntos[], creadaEn
 */
export function normalizarGestion(r) {
  const cantidad = Number(r.cantidad);
  const cotizaciones = (r.cotizaciones ?? []).map((c) => normalizarCotizacion(c, cantidad));
  return {
    itemId: r.itemId ?? r.id,
    solicitudId: r.solicitudId,
    tipo: r.tipo,
    categoriaId: r.categoriaId ?? r.categoria?.id ?? null,
    categoriaNombre: r.categoriaNombre ?? r.categoria?.nombre ?? '',
    detalle: r.detalle,
    cantidad,
    urgencia: r.urgencia,
    fechaNecesaria: fechaLocal(r.fechaNecesaria),
    creadaEn: aFechaHora(r.creadaEn ?? r.solicitadoEn),
    solicitante: r.solicitanteNombre ?? r.solicitante?.nombre ?? null,
    sector: r.sectorNombre ?? r.sector?.nombre ?? null,
    observaciones: r.observaciones ?? null,
    adjuntos: (r.adjuntos ?? []).map((a) => ({ id: a.id, nombre: a.nombre ?? a.nombreArchivo, tamanio: a.tamanio ?? a.tamanioBytes ?? null, tipo: a.tipo ?? a.contentType ?? '' })),
    precioEstimado: Number(r.precioEstimado),
    monedaEstimada: r.monedaEstimada,
    precioTotal: r.precioTotal != null ? Number(r.precioTotal) : null,
    monedaTotal: r.monedaTotal ?? null,
    montoEnvio: r.montoEnvio != null ? Number(r.montoEnvio) : null,
    cotizacionElegidaId: r.cotizacionElegidaId ?? r.cotizacionElegida?.id ?? cotizaciones.find((c) => c.estado === 'SELECCIONADA')?.id ?? null,
    proveedorCompraId: r.proveedorCompraId ?? r.proveedorId ?? null,
    proveedorCompra: r.proveedorCompraNombre ?? r.proveedorNombre ?? null,
    estado: r.estado,
    estadoAprobacion: r.estadoAprobacion ?? null,
    encargadoId: r.encargadoId ?? r.encargado?.id ?? null,
    encargadoNombre: r.encargadoNombre ?? r.encargado?.nombre ?? null,
    version: r.version,
    motivoRechazo: r.motivoRechazo ?? null,
    ordenNumero: r.ordenNumero ?? r.numeroOrden ?? null,
    cotizaciones,
  };
}

/**
 * Cadena de aprobación (GET /aprobaciones/items/{itemId}) → { regla, estado, pasos: [{ orden, grupo: [...] }] }.
 * Cada integrante: { id, quien, tipo ('ROL'|'SECTOR'|...), est: 'APROBADO'|'ACTIVO'|'ESPERA'|'RECHAZADO', por, cuando }.
 * El primer paso con alguien sin aprobar queda ACTIVO y los siguientes en ESPERA.
 */
export function normalizarCadena(r) {
  if (!r) return null;
  const pasosCrudos = r.pasos ?? r.cadena?.pasos ?? [];
  if (!pasosCrudos.length) return null;
  let encontrado = false;
  const pasos = [...pasosCrudos]
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
    .map((p, i) => {
      const crudos = p.grupo ?? p.aprobadores ?? p.aprobaciones ?? p.decisiones ?? [p];
      const grupo = crudos.map((g) => {
        const e = String(g.estado ?? p.estado ?? '').toUpperCase();
        const aprobado = e.startsWith('APROB');
        return {
          id: g.id ?? p.id,
          quien: g.quien ?? g.aprobadorNombre ?? g.nombre ?? g.sectorNombre ?? g.rol ?? p.nombre ?? 'Aprobador',
          tipo: g.tipo ?? (g.rol ? 'ROL' : 'SECTOR'),
          est: aprobado ? 'APROBADO' : e.startsWith('RECHAZ') ? 'RECHAZADO' : 'PENDIENTE',
          por: g.decididoPorNombre ?? g.aprobadoPorNombre ?? g.porNombre ?? null,
          cuando: aFechaHora(g.decididoEn ?? g.fechaDecision ?? null),
        };
      });
      const listo = grupo.every((g) => g.est === 'APROBADO');
      grupo.forEach((g) => {
        if (g.est === 'PENDIENTE') g.est = encontrado ? 'ESPERA' : 'ACTIVO';
      });
      if (!listo) encontrado = true;
      return { orden: p.orden ?? i + 1, grupo };
    });
  const todos = pasos.every((p) => p.grupo.every((g) => g.est === 'APROBADO'));
  return {
    regla: r.reglaNombre ?? r.regla?.nombre ?? r.regla ?? null,
    estado: r.estado ?? (todos ? 'APROBADA' : 'EN_CURSO'),
    pasos,
  };
}

/** Cantidad de aprobadores todavía sin decidir (para avisar cuando la cadena crece). */
export const pendientesDeCadena = (cadena) =>
  cadena ? cadena.pasos.reduce((n, p) => n + p.grupo.filter((g) => g.est === 'ACTIVO' || g.est === 'ESPERA').length, 0) : 0;

export const hayAprobados = (cadena) => Boolean(cadena?.pasos.some((p) => p.grupo.some((g) => g.est === 'APROBADO')));

export const pasoActivo = (cadena) => cadena?.pasos.find((p) => p.grupo.some((g) => g.est === 'ACTIVO')) ?? null;

export const quienesActivos = (cadena) =>
  pasoActivo(cadena)?.grupo.filter((g) => g.est === 'ACTIVO').map((g) => g.quien).join(' y ') ?? '';

export const resumenCadena = (cadena) =>
  cadena ? cadena.pasos.map((p) => p.grupo.map((g) => g.quien).join(' y ')).join(' → ') : '';

/* ---------- Derivados ---------- */
export const vigente = (c, ahora = hoy()) => c.fechaValidez >= ahora;

/** Paso del recorrido: 'cotizar' | 'precio' | 'aprobacion' | 'comprar' | 'comprado' | 'rechazado' */
export function pasoDelRecorrido(g) {
  if (g.estado === 'RECHAZADO') return 'rechazado';
  if (g.estado === 'COMPRADO') return 'comprado';
  if (g.estadoAprobacion === 'APROBADA') return 'comprar';
  if (g.precioTotal != null) return 'aprobacion';
  if (g.cotizaciones.length) return 'precio';
  return 'cotizar';
}

export const elegidaDe = (g) => g.cotizaciones.find((c) => c.id === g.cotizacionElegidaId) ?? null;

/** Solo el Encargado asignado y con el ítem EN_COTIZACION puede cotizar, elegir, fijar precio o comprar. */
export const puedeEditar = (g, yoId, conflicto) =>
  g.estado === 'EN_COTIZACION' && g.encargadoId != null && g.encargadoId === yoId && !conflicto;

/**
 * Cotizaciones agrupadas por moneda y ordenadas: vigentes primero, de menor a mayor total.
 * Cada fila trae las marcas de MÁS BARATA / ENTREGA MÁS RÁPIDA y el tope de la barra comparativa.
 */
export function agruparCotizaciones(g, verVencidas, ahora = hoy()) {
  const visibles = g.cotizaciones.filter((c) => verVencidas || vigente(c, ahora) || c.estado === 'SELECCIONADA');
  const monedas = [...new Set(visibles.map((c) => c.moneda))].sort();
  return monedas.map((moneda) => {
    const cs = visibles
      .filter((c) => c.moneda === moneda)
      .sort((a, b) => (vigente(b, ahora) - vigente(a, ahora)) || (a.total - b.total));
    const vig = cs.filter((c) => vigente(c, ahora) && c.estado !== 'DESCARTADA');
    const min = vig.length ? Math.min(...vig.map((c) => c.total)) : null;
    const conEntrega = vig.filter((c) => c.entregaEstimada);
    const minEnt = conEntrega.length ? Math.min(...conEntrega.map((c) => +c.entregaEstimada)) : null;
    const tope = Math.max(...cs.map((c) => c.total), moneda === g.monedaEstimada ? g.precioEstimado : 0) * 1.08;
    return {
      moneda,
      tope,
      filas: cs.map((c) => ({
        c,
        barata: vig.length > 1 && c.total === min && vigente(c, ahora),
        rapida: vig.length > 1 && Boolean(c.entregaEstimada) && +c.entregaEstimada === minEnt && vigente(c, ahora),
      })),
    };
  });
}

/** Por qué no se puede comprar todavía (texto del mock). '' si se puede. */
export function motivoSinCompra(g, cadena, esMio) {
  if (!esMio) return 'Solo puede comprar quien tiene el ítem asignado.';
  if (g.precioTotal == null) return 'Primero fijá el precio total.';
  if (g.estadoAprobacion !== 'APROBADA') {
    const quien = quienesActivos(cadena);
    return `Se habilita cuando aprueben todos.${quien ? ` Ahora le toca a ${quien}.` : ''}`;
  }
  return '';
}

/* ---------- Errores del backend ---------- */
const MENSAJES = {
  COTIZACION_VENCIDA: 'La cotización venció. Cargá una nueva o elegí otra vigente.',
  APROBACION_PENDIENTE: 'Todavía faltan aprobaciones: no se puede comprar hasta que aprueben todos.',
  FALTA_PRECIO_TOTAL: 'Falta el precio total. Elegí una cotización o fijalo a mano.',
  GESTION_ESTADO_INVALIDO: 'El ítem ya no está en cotización o no lo tenés asignado.',
  PROVEEDOR_INACTIVO: 'Ese proveedor está dado de baja.',
};

export const esConflicto = (e) => e?.status === 409 && e?.codigo !== 'CUIT_DUPLICADO' && e?.codigo !== 'YA_ASIGNADO';

/** { titulo, texto, codigo } para mostrar un error de acción. */
export function explicarError(e) {
  return {
    titulo: e?.status === 422 ? 'No se pudo hacer' : 'No pudimos completar la acción',
    texto: MENSAJES[e?.codigo] ?? e?.mensaje ?? 'Probá de nuevo en un momento.',
    codigo: e?.codigo && !String(e.codigo).startsWith('HTTP_') ? e.codigo : null,
  };
}

export const MOTIVOS_RAPIDOS = ['Hay stock en depósito', 'Fuera de presupuesto', 'No hay proveedor que lo cotice', 'Pedido duplicado'];

export const tamanioLegible = (bytes) => (bytes == null ? '' : `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB`);
