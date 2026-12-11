// Formato y normalización de los datos de aprobaciones (GET /aprobaciones y GET /aprobaciones/items/{itemId}).
// Los nombres de campos de la API se leen SOLO acá: si el backend usa otros, se ajusta este archivo.

const formatoMonto = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const formatoFechaHora = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
const formatoFecha = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' })
const DIA = 86400000

export const formatearMonto = (numero) => formatoMonto.format(numero)
export const hayValor = (valor) => valor !== null && valor !== undefined && valor !== ''
export const aNumero = (valor) => (hayValor(valor) ? Number(valor) : null)

/** "24/11 10:32" a partir de un instante ISO. */
export function fechaHora(iso) {
  return iso ? formatoFechaHora.format(new Date(iso)).replace(',', '') : ''
}

/** "24/11/26" a partir de "2026-11-24" o de un instante ISO. */
export function fechaCorta(iso) {
  if (!iso) return '—'
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso)
  return formatoFecha.format(fecha)
}

/** "hace 3 h", "hace 1 día", "recién". */
export function hace(iso, ahora = Date.now()) {
  if (!iso) return ''
  const ms = Math.max(0, ahora - new Date(iso).getTime())
  const min = Math.floor(ms / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const horas = Math.floor(min / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.floor(horas / 24)
  return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`
}

/** Espera larga: dos días o más desde que el paso quedó activo. */
export const esperaLarga = (iso, ahora = Date.now()) => Boolean(iso) && ahora - new Date(iso).getTime() >= 2 * DIA

/** Días de atraso de una fecha ("2026-11-24") respecto de hoy; 0 si no está vencida. */
export function diasVencida(fechaISO, ahora = new Date()) {
  if (!fechaISO) return 0
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const limite = new Date(`${fechaISO}T00:00:00`)
  return Math.max(0, Math.round((hoy - limite) / DIA))
}

export const URGENCIAS = { ALTA: ['alta', 'Alta'], MEDIA: ['media', 'Media'], BAJA: ['baja', 'Baja'] }

/** Fila de GET /aprobaciones?vista= */
export function normalizarFila(f) {
  return {
    itemId: f.itemId ?? f.id,
    solicitudId: f.solicitudId,
    solicitante: f.solicitanteNombre ?? f.solicitante,
    sector: f.sectorNombre ?? f.sector,
    categoria: f.categoriaNombre ?? f.categoria,
    detalle: f.detalle,
    cantidad: f.cantidad,
    urgencia: f.urgencia,
    precioEstimado: aNumero(f.precioEstimado),
    monedaEstimada: f.monedaEstimada,
    precioTotal: aNumero(f.precioTotal),
    monedaTotal: f.monedaTotal ?? f.monedaEstimada,
    regla: f.reglaNombre ?? f.regla,
    estado: f.estado,
    pasoActivo: f.pasoActivoNombre ?? f.pasoActivo ?? f.aprobadorActivo,
    activoDesde: f.activoDesde ?? null,
    puedoDecidir: Boolean(f.puedoDecidir),
    miDecision: f.miDecision ?? null,
    decididoEn: f.decididoEn ?? f.miDecisionEn ?? null,
  }
}

/** Detalle de GET /aprobaciones/items/{itemId} */
export function normalizarDetalle(d) {
  const estadoCadena = d.estado ?? d.estadoCadena
  const pendientes = (d.pasos ?? []).filter((p) => p.estado === 'PENDIENTE').map((p) => p.orden)
  const ordenActivo = pendientes.length && estadoCadena === 'EN_CURSO' ? Math.min(...pendientes) : null
  const pasos = (d.pasos ?? []).map((p) => ({
    id: p.id,
    orden: p.orden,
    aprobadorNombre: p.aprobadorNombre ?? p.aprobador,
    tipo: p.tipo ?? p.tipoAprobador,
    estado: p.estado,
    decididoPorId: p.decididoPorId ?? null,
    decididoPorNombre: p.decididoPorNombre ?? p.decididoPor ?? null,
    decididoEn: p.decididoEn ?? null,
    motivo: p.motivo ?? null,
    activo: p.activo ?? (p.estado === 'PENDIENTE' && p.orden === ordenActivo),
    puedoDecidir: Boolean(p.puedoDecidir),
    activoDesde: p.activoDesde ?? p.desde ?? null,
    mio: Boolean(p.mio ?? p.esMio ?? p.puedoDecidir),
    version: p.version ?? d.version,
  }))
  return {
    itemId: d.itemId ?? d.id,
    solicitudId: d.solicitudId,
    solicitanteId: d.solicitanteId ?? null,
    solicitante: d.solicitanteNombre ?? d.solicitante,
    sector: d.sectorNombre ?? d.sector,
    tipo: d.tipo,
    categoria: d.categoriaNombre ?? d.categoria,
    detalle: d.detalle,
    cantidad: d.cantidad,
    urgencia: d.urgencia,
    fechaNecesaria: d.fechaNecesaria ?? d.necesaria ?? null,
    encargado: d.encargadoNombre ?? d.encargado ?? null,
    precioEstimado: aNumero(d.precioEstimado),
    monedaEstimada: d.monedaEstimada,
    precioTotal: aNumero(d.precioTotal),
    monedaTotal: d.monedaTotal ?? d.monedaEstimada,
    proveedor: d.proveedorNombre ?? d.proveedor ?? null,
    cotizaciones: Array.isArray(d.cotizaciones) ? d.cotizaciones : [],
    reglaNombre: d.reglaNombre ?? d.regla,
    condicion: d.condicion ?? d.condicionRegla ?? null,
    estado: estadoCadena,
    esPedidoPropio: Boolean(d.esPedidoPropio ?? d.propio),
    motivoNoDecide: d.motivoNoPuedeDecidir ?? null,
    pasos,
  }
}

/** Agrupa los pasos por orden: los que comparten orden se aprueban en paralelo. */
export function agruparPasos(pasos) {
  const grupos = new Map()
  for (const paso of [...pasos].sort((a, b) => a.orden - b.orden)) {
    if (!grupos.has(paso.orden)) grupos.set(paso.orden, [])
    grupos.get(paso.orden).push(paso)
  }
  return [...grupos.values()]
}

/** Estado visible de un paso: ACTIVO / ESPERA cuando sigue pendiente. */
export const estadoPaso = (paso) => (paso.estado === 'PENDIENTE' ? (paso.activo ? 'ACTIVO' : 'ESPERA') : paso.estado)

export function estadoGrupo(grupo) {
  if (grupo.some((p) => p.estado === 'RECHAZADO')) return 'rechazado'
  if (grupo.every((p) => p.estado === 'APROBADO')) return 'hecho'
  if (grupo.some((p) => p.activo)) return 'activo'
  if (grupo.every((p) => p.estado === 'OMITIDO')) return 'omitido'
  if (grupo.every((p) => p.estado === 'CANCELADO')) return 'cancelado'
  return 'espera'
}
