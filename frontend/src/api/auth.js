import { api } from './cliente.js'

export function iniciarSesion(email, password) {
  return api('/auth/login', { method: 'POST', body: { email, password }, autenticado: false })
}

export function identificar(token, signal) {
  return api('/auth/identificate', { token, signal })
}
