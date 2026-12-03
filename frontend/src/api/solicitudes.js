import { api, apiArchivo } from './cliente.js'
import { adjunto } from '../utils/adjunto.js'

export function crearSolicitud(datos, clave) {
  return api('/solicitudes', { method: 'POST', body: datos, headers: clave ? { "Idempotency-Key": clave } : undefined })
}

export function listarSolicitudes(params) {
  return api('/solicitudes', { params })
}

export function obtenerSolicitud(id) {
  return api(`/solicitudes/${id}`)
}

export function editarItem(id, itemId, datos) {
  return api(`/solicitudes/${id}/items/${itemId}`, { method: 'PATCH', body: datos })
}

export function cancelarItem(id, itemId, version) {
  return api(`/solicitudes/${id}/items/${itemId}`, { method: 'DELETE', params: { version } })
}

export function cancelarSolicitud(id, version) {
  return api(`/solicitudes/${id}/cancelar`, { method: 'POST', body: { version } })
}

export function subirAdjuntoItem(itemId, archivo) {
  return apiArchivo(`/items/${itemId}/adjuntos`, { method: 'POST', body: adjunto(archivo) })
}

export function listarAdjuntosItem(itemId) {
  return api(`/items/${itemId}/adjuntos`)
}

export function descargarAdjuntoItem(id) {
  return apiArchivo(`/adjuntos-item/${id}`)
}
