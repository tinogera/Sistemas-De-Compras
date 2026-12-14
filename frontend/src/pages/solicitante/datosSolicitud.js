const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' })

export const estadosSolicitud = {
  EN_REVISION: ['◷', 'En revisión', 'Todavía hay ítems sin resolver.'],
  LISTA: ['✓', 'Lista', 'Todos los ítems están resueltos y falta enviar alguna orden.'],
  CERRADA: ['✓', 'Cerrada', 'Todos los ítems están resueltos y las órdenes se enviaron.'],
  CANCELADA: ['⊘', 'Cancelada', 'La solicitud fue cancelada.'],
}

export function etiqueta(codigo) {
  return estadosSolicitud[codigo]?.[1] ??
    (codigo ? codigo[0] + codigo.slice(1).toLowerCase().replaceAll('_', ' ') : '—')
}

export function hoyLocal(fecha = new Date()) {
  return [fecha.getFullYear(), String(fecha.getMonth() + 1).padStart(2, '0'),
    String(fecha.getDate()).padStart(2, '0')].join('-')
}

export function fechaCorta(valor) {
  return valor ? formatoFecha.format(new Date(valor.length === 10 ? valor + 'T00:00:00' : valor)) : '—'
}

export function diasHasta(valor, hoy = new Date()) {
  return (Date.parse(valor) - Date.parse(hoyLocal(hoy))) / 86400000
}
