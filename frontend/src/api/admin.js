import { api } from './cliente.js'

export function listarUsuarios({ q, rol, page } = {}, opciones) {
  return api('/admin/usuarios', { ...opciones, params: { q: q || undefined, rol: rol || undefined, page } })
}

export function crearUsuario(datos) {
  return api('/admin/usuarios', { method: 'POST', body: datos })
}

export function editarUsuario(id, datos) {
  return api(`/admin/usuarios/${id}`, { method: 'PATCH', body: datos })
}

export function cambiarPasswordUsuario(id, datos) {
  return api(`/admin/usuarios/${id}/password`, { method: 'POST', body: datos })
}

export function listarSectores(params) {
  return api('/admin/sectores', { params })
}

export function crearSector(datos) {
  return api('/admin/sectores', { method: 'POST', body: datos })
}

export function editarSector(id, datos) {
  return api(`/admin/sectores/${id}`, { method: 'PATCH', body: datos })
}

export function listarReglas(params) {
  return api('/admin/reglas', { params })
}

export function obtenerRegla(id) {
  return api(`/admin/reglas/${id}`)
}

export function simularReglas(datos) {
  return api('/admin/reglas/simular', { method: 'POST', body: datos })
}

export function crearRegla(datos) {
  return api('/admin/reglas', { method: 'POST', body: datos })
}

export function editarRegla(id, datos) {
  return api(`/admin/reglas/${id}`, { method: 'PUT', body: datos })
}

export function activarRegla(id) {
  return api(`/admin/reglas/${id}/activar`, { method: 'POST' })
}

export function desactivarRegla(id) {
  return api(`/admin/reglas/${id}/desactivar`, { method: 'POST' })
}
