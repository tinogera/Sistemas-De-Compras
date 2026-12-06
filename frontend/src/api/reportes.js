import { api } from './cliente.js'

export function obtenerGasto(params) {
  return api('/reportes/gasto', { params })
}

export function obtenerTiemposResolucion(params) {
  return api('/reportes/tiempos-resolucion', { params })
}
