import { api, apiArchivo } from './cliente.js'

export function listarOrdenes(params) {
  return api('/ordenes', { params })
}

export function obtenerOrden(id) {
  return api(`/ordenes/${id}`)
}

export function descargarOrdenPdf(id) {
  return apiArchivo(`/ordenes/${id}/pdf`)
}

export function marcarOrdenEnviada(id) {
  return api(`/ordenes/${id}/marcar-enviada`, { method: 'POST' })
}
