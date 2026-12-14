import { api } from './cliente.js'

export function listarAprobaciones(params, opciones) {
  return api('/aprobaciones', { ...opciones, params })
}

export function obtenerAprobacion(itemId, opciones) {
  return api(`/aprobaciones/items/${itemId}`, opciones)
}

export function resumenAprobaciones() {
  return api('/aprobaciones/resumen')
}

export function aprobarPaso(pasoId, version) {
  return api(`/aprobaciones/pasos/${pasoId}/aprobar`, { method: 'POST', body: { version } })
}

export function rechazarPaso(pasoId, motivo, version) {
  return api(`/aprobaciones/pasos/${pasoId}/rechazar`, { method: 'POST', body: { motivo, version } })
}
