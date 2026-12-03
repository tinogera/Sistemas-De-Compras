import { api } from './cliente.js'

export function listarHistorial(params) {
  return api('/historial', { params })
}
