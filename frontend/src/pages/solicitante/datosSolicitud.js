const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' })
const formatoFechaHora = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' })
const formatoNumero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })

export const urgencias = ['BAJA', 'MEDIA', 'ALTA']
export const monedas = ['ARS', 'USD']

export const estadosSolicitud = {
  EN_REVISION: ['◷', 'En revisión', 'Todavía hay ítems sin resolver.'],
  LISTA: ['✓', 'Lista', 'Todos los ítems están resueltos y falta enviar alguna orden.'],
  CERRADA: ['✓', 'Cerrada', 'Todos los ítems están resueltos y las órdenes se enviaron.'],
  CANCELADA: ['⊘', 'Cancelada', 'La solicitud fue cancelada.'],
}

export const estadosItem = {
  PENDIENTE: ['◷', 'Pendiente'],
  EN_COTIZACION: ['◷', 'En gestión'],
  COMPRADO: ['✓', 'Comprado'],
  RECHAZADO: ['×', 'Rechazado'],
  CANCELADO: ['⊘', 'Cancelado'],
}

export function etiqueta(codigo) {
  return estadosSolicitud[codigo]?.[1] ?? estadosItem[codigo]?.[1] ??
    (codigo ? codigo[0] + codigo.slice(1).toLowerCase().replaceAll('_', ' ') : '—')
}

export function hoyLocal(fecha = new Date()) {
  return [fecha.getFullYear(), String(fecha.getMonth() + 1).padStart(2, '0'),
    String(fecha.getDate()).padStart(2, '0')].join('-')
}

export function fechaCorta(valor) {
  return valor ? formatoFecha.format(new Date(valor.length === 10 ? valor + 'T00:00:00' : valor)) : '—'
}

export function fechaHora(valor) {
  return valor ? formatoFechaHora.format(new Date(valor)) : '—'
}

export function diasHasta(valor) {
  return (Date.parse(valor) - Date.parse(hoyLocal())) / 86400000
}

export function decimal(texto) {
  const valor = String(texto ?? '').trim()
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(valor)) return null
  return valor.replaceAll('.', '').replace(',', '.')
}

export function numero(valor) {
  return valor == null ? '' : formatoNumero.format(valor)
}

export function monto(valor, moneda) {
  return valor == null || !moneda ? '—' : moneda + ' ' + valor.toLocaleString('es-AR', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })
}

export function totales(items, campo, moneda) {
  const centavos = new Map()
  for (const item of items) {
    if (item[campo] == null || !monedas.includes(item[moneda])) continue
    const divisa = item[moneda]
    const [entero, fraccion = ''] = String(item[campo]).split('.')
    const valor = BigInt(entero) * 100n + BigInt(fraccion.padEnd(2, '0').slice(0, 2))
    centavos.set(divisa, (centavos.get(divisa) ?? 0n) + valor)
  }
  return monedas.filter((divisa) => centavos.has(divisa)).map((divisa) => {
    const total = centavos.get(divisa)
    return divisa + ' ' + (total / 100n).toLocaleString('es-AR') + ',' + String(total % 100n).padStart(2, '0')
  })
}

export function camposItem(item, { editando = false, detalleOpcional = false } = {}) {
  const errores = {}
  const cantidad = decimal(item.cantidad)
  const precioEstimado = decimal(item.precioEstimado)
  if (!item.tipo) errores.tipo = 'El tipo es obligatorio'
  if (!item.categoriaId && !item.categoriaNueva.trim()) errores.categoria = 'Indicá una categoría'
  if (item.categoriaNueva.trim().length > 120) errores.categoria = 'El nombre de la categoría no puede pasar los 120 caracteres'
  if (!item.cantidad.trim()) errores.cantidad = 'La cantidad es obligatoria'
  else if (cantidad === null) errores.cantidad = 'La cantidad admite hasta 10 enteros y 2 decimales'
  else if (Number(cantidad) === 0) errores.cantidad = 'La cantidad debe ser mayor a 0'
  else if (cantidad.split('.')[0].replace(/^0+/, '').length > 10) errores.cantidad = 'La cantidad admite hasta 10 enteros y 2 decimales'
  if (!item.detalle.trim() && !detalleOpcional) errores.detalle = 'El detalle es obligatorio'
  if (!item.precioEstimado.trim()) errores.precioEstimado = 'El precio estimado es obligatorio'
  else if (precioEstimado === null) errores.precioEstimado = 'El precio estimado tiene demasiados dígitos o un formato inválido'
  else if (Number(precioEstimado) === 0) errores.precioEstimado = 'El precio estimado debe ser mayor a 0'
  else if (precioEstimado.split('.')[0].replace(/^0+/, '').length > 14) errores.precioEstimado = 'El precio estimado tiene demasiados dígitos'
  if (!monedas.includes(item.monedaEstimada)) errores.monedaEstimada = 'La moneda del precio estimado es obligatoria'
  return {
    errores,
    datos: {
      ...(editando ? {} : { tipo: item.tipo }),
      ...(item.categoriaId ? { categoriaId: item.categoriaId } : { categoriaNueva: item.categoriaNueva.trim() }),
      cantidad, detalle: item.detalle.trim(), precioEstimado, monedaEstimada: item.monedaEstimada,
    },
  }
}

export function nombreCampo(campo) {
  return ['categoriaValida', 'categoriaNueva', 'categoriaId'].includes(campo) ? 'categoria' : campo
}
