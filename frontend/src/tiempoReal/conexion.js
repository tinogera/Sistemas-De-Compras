import { fetchEventSource } from '@microsoft/fetch-event-source'
import { leerToken, vencerSesion } from '../auth/token.js'

export const URL_TIEMPO_REAL = '/api/v1/tiempo-real'
/** Fallos seguidos antes de pasar al plan B (consultar cada tanto). */
export const FALLOS_ANTES_DE_CONSULTAR = 3
export const CONSULTA_CADA_MS = 15_000
const ESPERA_MAXIMA_MS = 30_000

/** Señal que no viene del backend: "volvé a pedir todo" (al reconectar, o en cada consulta del plan B). */
export const RECARGAR = 'RECARGAR'

class SinReintento extends Error {}

/** 1 s, 2 s, 4 s... hasta 30 s. */
export function esperaDeReconexion(fallos) {
  return Math.min(1000 * 2 ** Math.max(fallos - 1, 0), ESPERA_MAXIMA_MS)
}

/**
 * Abre la conexión de tiempo real (una sola para toda la app). Devuelve la función que la cierra.
 *
 * alSenal({ tipo, itemId, solicitudId }) se llama por cada señal; alEstado(estado) cuando cambia:
 * 'conectando' | 'en-vivo' | 'consultando' (plan B: el stream no anda y se avisa RECARGAR cada 15 s).
 * Mientras consulta sigue intentando reconectar; cuando lo logra, deja de consultar.
 */
export function abrirTiempoReal({ alSenal, alEstado }) {
  const control = new AbortController()
  const token = leerToken()
  let fallos = 0
  let yaConecto = false
  let consulta = null

  function consultar() {
    if (consulta) return
    alEstado('consultando')
    consulta = setInterval(() => {
      if (!document.hidden) alSenal({ tipo: RECARGAR })
    }, CONSULTA_CADA_MS)
  }

  function dejarDeConsultar() {
    clearInterval(consulta)
    consulta = null
  }

  alEstado('conectando')
  fetchEventSource(URL_TIEMPO_REAL, {
    headers: { Authorization: 'Bearer ' + token },
    signal: control.signal,
    // Con la pestaña oculta se cierra; al volver, reabre (y avisa RECARGAR por lo que se haya perdido).
    openWhenHidden: false,
    async onopen(respuesta) {
      if (respuesta.status === 401) {
        vencerSesion(token)
        throw new SinReintento()
      }
      if (!respuesta.ok || !respuesta.headers.get('content-type')?.includes('text/event-stream')) {
        throw new Error('El stream respondió ' + respuesta.status)
      }
      fallos = 0
      dejarDeConsultar()
      alEstado('en-vivo')
      if (yaConecto) alSenal({ tipo: RECARGAR })
      yaConecto = true
    },
    onmessage(mensaje) {
      if (!mensaje.data) return
      try {
        alSenal(JSON.parse(mensaje.data))
      } catch {
        // Un mensaje mal formado no corta la conexión.
      }
    },
    onclose() {
      // El servidor la cerró (vence a los 30 min): se reconecta.
      throw new Error('Conexión cerrada por el servidor')
    },
    onerror(error) {
      if (error instanceof SinReintento) throw error
      fallos += 1
      if (fallos >= FALLOS_ANTES_DE_CONSULTAR) consultar()
      else alEstado('conectando')
      return esperaDeReconexion(fallos)
    },
  }).catch(() => {
    // Terminó para siempre (401 o se cerró la sesión): no hay nada más que hacer.
  })

  return () => {
    control.abort()
    dejarDeConsultar()
  }
}
