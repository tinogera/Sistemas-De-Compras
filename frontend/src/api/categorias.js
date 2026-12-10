import { api } from './cliente.js'

export function listarCategorias(params) {
  return api('/categorias', { params })
}
