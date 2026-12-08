import { api } from './cliente.js'

export function listarProveedores(params) {
  return api('/proveedores', { params })
}

export function obtenerProveedor(id) {
  return api(`/proveedores/${id}`)
}

export function crearProveedor(datos) {
  return api('/proveedores', { method: 'POST', body: datos })
}

export function editarProveedor(id, datos) {
  return api(`/proveedores/${id}`, { method: 'PATCH', body: datos })
}

export function listarCategorias(params, signal) {
  return api('/categorias', { params, signal })
}

export function confirmarCategoria(id, datos) {
  return api(`/categorias/${id}`, { method: 'PATCH', body: datos })
}

export function unificarCategoria(id, destinoId) {
  return api(`/categorias/${id}/unificar`, { method: 'POST', body: { destinoId } })
}
