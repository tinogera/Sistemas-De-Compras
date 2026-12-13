import { api } from './cliente.js'

// Endpoints de T23.3 (ABM) y T23.7 (simulador). Todos son solo para ADMIN.
// `opciones` admite `signal` para cancelar la petición al salir de la pantalla.

export function listarReglas(opciones) {
  return api('/admin/reglas', opciones)
}

export function obtenerRegla(id, opciones) {
  return api(`/admin/reglas/${id}`, opciones)
}

export function crearRegla(cuerpo) {
  return api('/admin/reglas', { method: 'POST', body: cuerpo })
}

/** Reemplaza la regla completa. El cuerpo lleva `version`: si cambió, el backend responde 409. */
export function editarRegla(id, cuerpo) {
  return api(`/admin/reglas/${id}`, { method: 'PUT', body: cuerpo })
}

export function activarRegla(id) {
  return api(`/admin/reglas/${id}/activar`, { method: 'POST' })
}

export function desactivarRegla(id) {
  return api(`/admin/reglas/${id}/desactivar`, { method: 'POST' })
}

/** `{ monto, moneda }` → `{ regla: { id, nombre }, automatica, pasos: [{ orden, aprobadorNombre }] }`. No guarda nada. */
export function simularRegla(datos) {
  return api('/admin/reglas/simular', { method: 'POST', body: datos })
}

/** Sectores para el selector de aprobadores. */
export function listarSectoresParaReglas(opciones) {
  return api('/admin/sectores', opciones)
}
