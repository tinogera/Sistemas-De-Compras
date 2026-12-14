import { api } from './cliente.js'

export function listarHistorial(params, signal) {
  return api('/historial', { params, signal })
}

export function obtenerHistorial({ entidad, id, incluirItems = false, signal } = {}) {
  return api('/historial', { params: { entidad, id, incluirItems: Boolean(incluirItems) }, signal })
      .then((datos) => (Array.isArray(datos) ? datos : []))
}