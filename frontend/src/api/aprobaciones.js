import { api } from './cliente.js'

export function listarAprobaciones(params) {
  return api('/aprobaciones', { params })
}

export function obtenerAprobacion(itemId, signal) {
  return api(`/aprobaciones/items/${itemId}`, { signal })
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
