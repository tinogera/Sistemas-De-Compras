import { useEffect, useEffectEvent, useState } from 'react'
import { leerToken, vencerSesion } from '../../auth/token.js'

export default function useActualizacionesSolicitud(habilitado, actualizar) {
  const [enVivo, setEnVivo] = useState(false)
  const refrescar = useEffectEvent(actualizar)

  useEffect(() => {
    if (!habilitado) return
    let conexion
    let reintento
    let sondeo
    let demora = 1000
    let conectado = false
    let fallos = 0

    function desconectar() {
      conexion?.abort()
      clearTimeout(reintento)
      clearInterval(sondeo)
      conectado = false
    }

    async function conectar() {
      if (document.hidden) return
      const token = leerToken()
      if (!token) return
      const controlador = new AbortController()
      conexion = controlador
      const timeout = setTimeout(() => controlador.abort('timeout'), 12000)
      try {
        const respuesta = await fetch('/api/v1/tiempo-real', {
          headers: { Authorization: 'Bearer ' + token, Accept: 'text/event-stream' },
          signal: controlador.signal,
        })
        if (controlador.signal.aborted) return
        if (respuesta.status === 401) {
          vencerSesion(token)
          return
        }
        if (!respuesta.ok || !respuesta.headers.get('content-type')?.includes('text/event-stream')) {
          await respuesta.body?.cancel()
          return
        }
        clearTimeout(timeout)
        conectado = true
        setEnVivo(true)
        demora = 1000
        fallos = 0
        refrescar()
        let buffer = ''
        for await (const texto of respuesta.body.pipeThrough(new TextDecoderStream())) {
          if (controlador.signal.aborted) break
          buffer = (buffer + texto).replaceAll('\r\n', '\n').replace(/\r(?!$)/g, '\n')
          const eventos = buffer.split('\n\n')
          buffer = eventos.pop()
          for (const evento of eventos) {
            const datos = evento.split('\n').filter((linea) => linea.startsWith('data:')).map((linea) => linea.slice(5).trimStart())
            if (!datos.length) continue
            let senal
            try { senal = JSON.parse(datos.join('\n')) } catch { continue }
            refrescar(senal)
          }
        }
      } catch {
        // El sondeo cubre las interrupciones del stream.
      } finally {
        clearTimeout(timeout)
        if (conexion === controlador && (!controlador.signal.aborted || controlador.signal.reason === 'timeout')) {
          setEnVivo(false)
          conectado = false
          if (++fallos < 3) reintento = setTimeout(conectar, demora)
          demora = Math.min(demora * 2, 30000)
        }
      }
    }

    function iniciarSondeo() {
      sondeo = setInterval(() => { if (!conectado && !document.hidden) refrescar() }, 15000)
    }

    function visibilidad() {
      desconectar()
      if (document.hidden) setEnVivo(false)
      else {
        fallos = 0
        demora = 1000
        refrescar()
        iniciarSondeo()
        conectar()
      }
    }

    iniciarSondeo()
    conectar()
    document.addEventListener('visibilitychange', visibilidad)
    return () => {
      desconectar()
      document.removeEventListener('visibilitychange', visibilidad)
    }
  }, [habilitado])

  return enVivo && habilitado
}
