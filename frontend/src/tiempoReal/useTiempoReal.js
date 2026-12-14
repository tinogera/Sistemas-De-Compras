import { createContext, useContext, useEffect, useRef } from 'react'
import { RECARGAR } from './conexion.js'

export const TiempoRealContext = createContext(null)

/**
 * Escucha las señales de tiempo real. alRecibir(senal) recibe { tipo, itemId, solicitudId };
 * tipo RECARGAR significa "pudieron perderse señales: volvé a pedir todo".
 * Devuelve el estado de la conexión: 'conectando' | 'en-vivo' | 'consultando' | 'desconectado'.
 */
export function useTiempoReal(alRecibir) {
  const contexto = useContext(TiempoRealContext)
  const oyente = useRef(alRecibir)
  useEffect(() => {
    oyente.current = alRecibir
  })
  const suscribir = contexto?.suscribir
  useEffect(() => suscribir?.((senal) => oyente.current?.(senal)), [suscribir])
  return contexto?.estado ?? 'desconectado'
}

/**
 * Llama a recargar() cuando llega una señal que le importa a la pantalla (o RECARGAR).
 * Junta las señales que llegan casi juntas (una acción puede generar varias) en una sola recarga.
 */
export function useRecargaEnVivo(leImporta, recargar, esperaMs = 250) {
  const pendiente = useRef(null)
  const ultima = useRef(null)
  useEffect(() => () => clearTimeout(pendiente.current), [])
  return useTiempoReal((senal) => {
    if (senal.tipo !== RECARGAR && !leImporta(senal)) return
    ultima.current = senal
    clearTimeout(pendiente.current)
    pendiente.current = setTimeout(() => recargar(ultima.current), esperaMs)
  })
}
