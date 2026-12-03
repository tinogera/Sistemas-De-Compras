const CLAVE_TOKEN = 'compras.token'

export const SESION_VENCIDA = 'compras:sesion-vencida'

export function leerToken() {
  return sessionStorage.getItem(CLAVE_TOKEN)
}

export function guardarToken(token) {
  sessionStorage.setItem(CLAVE_TOKEN, token)
}

export function quitarToken() {
  sessionStorage.removeItem(CLAVE_TOKEN)
}

export function vencerSesion(token) {
  if (leerToken() !== token) return
  quitarToken()
  const evento = new Event(SESION_VENCIDA, { cancelable: true })
  if (window.dispatchEvent(evento)) window.location.replace('/login?expirada=1')
}
