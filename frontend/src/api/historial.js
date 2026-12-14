import { api } from './cliente.js'

export function listarHistorial(params) {
  return api('/historial', { params })
}

export function obtenerHistorial({ entidad, id, incluirItems = false, signal } = {}) {
  return api('/historial', { params: { entidad, id, incluirItems: Boolean(incluirItems) }, signal })
      .then((datos) => (Array.isArray(datos) ? datos : []))
}