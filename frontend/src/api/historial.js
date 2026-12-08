import { api } from './cliente.js'

export function listarHistorial(params, signal) {
  return api('/historial', { params, signal })
}
