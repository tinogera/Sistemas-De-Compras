import { api } from './cliente.js'

export function obtenerGasto(params , { signal } = {}) {
  return api('/reportes/gasto', { params, signal })
}

export function obtenerTiemposResolucion(params, { signal } = {}) {
  return api('/reportes/tiempos-resolucion', { params, signal })
}
