import { api, apiArchivo } from './cliente.js'
import { adjunto } from '../utils/adjunto.js'

export function listarBandeja(params, signal) {
  return api('/bandeja', { params, signal })
}

export function obtenerGestionItem(itemId) {
  return api(`/bandeja/${itemId}`)
}

export function sugerirProveedores(itemId) {
  return api(`/bandeja/${itemId}/proveedores-sugeridos`)
}

export function tomarItem(itemId) {
  return api(`/bandeja/${itemId}/tomar`, { method: 'POST' })
}

export function reasignarItem(itemId) {
  return api(`/bandeja/${itemId}/reasignar`, { method: 'POST' })
}

export function cargarCotizacion(itemId, datos) {
  return api(`/bandeja/${itemId}/cotizaciones`, { method: 'POST', body: datos })
}

export function elegirCotizacion(itemId, cotizacionId, version) {
  return api(`/bandeja/${itemId}/cotizaciones/${cotizacionId}/elegir`, { method: 'POST', body: { version } })
}

export function fijarPrecioTotal(itemId, datos) {
  return api(`/bandeja/${itemId}/precio-total`, { method: 'PUT', body: datos })
}

export function quitarPrecioTotal(itemId, version) {
  return api(`/bandeja/${itemId}/precio-total`, { method: 'DELETE', params: { version } })
}

export function rechazarItem(itemId, motivo, version) {
  return api(`/bandeja/${itemId}/rechazar`, { method: 'POST', body: { motivo, version } })
}

export function comprarItem(itemId, datos) {
  return api(`/bandeja/${itemId}/comprar`, { method: 'POST', body: datos })
}

export function editarCompra(itemId, datos) {
  return api(`/bandeja/${itemId}/compra`, { method: 'PATCH', body: datos })
}

export function subirAdjuntoCotizacion(id, archivo) {
  return apiArchivo(`/cotizaciones/${id}/adjuntos`, { method: 'POST', body: adjunto(archivo) })
}

export function listarAdjuntosCotizacion(id) {
  return api(`/cotizaciones/${id}/adjuntos`)
}

export function descargarAdjuntoCotizacion(id) {
  return apiArchivo(`/adjuntos-cotizacion/${id}`)
}
