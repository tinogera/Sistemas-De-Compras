import { api } from './cliente.js'

// GET /proveedores?q=&activo=&page=&size=  (T06.3)
export function listarProveedores(params, signal) {
  return api('/proveedores', { params, signal })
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

/** Dar de baja / reactivar: se desactiva, nunca se borra. */
export function cambiarActivoProveedor(id, activo) {
  return editarProveedor(id, { activo })
}

export function listarCategorias(params, signal) {
  return api('/categorias', { params, signal })
}

/** Confirma una categoría NUEVA (PATCH a CONOCIDA). `nombre` es opcional: permite corregirlo antes de confirmar (T06.6). */
export function confirmarCategoria(id, datos = { estado: 'CONOCIDA' }) {
  return api(`/categorias/${id}`, { method: 'PATCH', body: datos })
}

export function unificarCategoria(id, destinoId) {
  return api(`/categorias/${id}/unificar`, { method: 'POST', body: { destinoId } })
}
