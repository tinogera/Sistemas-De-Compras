import { useCallback, useEffect, useRef, useState } from 'react'
import { Icono } from './InsigniasAprobacion.jsx'

const ICONO = { exito: 'check', info: 'info', error: 'error' }

/** Avisos temporales. Devuelve `avisar(tipo, titulo, texto)` y el nodo `toasts` para renderizar. */
export function useToastsAprobacion() {
  const [toasts, setToasts] = useState([])
  const contador = useRef(0)
  const temporizadores = useRef(new Set())

  useEffect(() => {
    const activos = temporizadores.current
    return () => activos.forEach(clearTimeout)
  }, [])

  const quitar = useCallback((id) => setToasts((actuales) => actuales.filter((t) => t.id !== id)), [])
  const avisar = useCallback((tipo, titulo, texto) => {
    const id = ++contador.current
    setToasts((actuales) => [...actuales, { id, tipo, titulo, texto }])
    const temporizador = setTimeout(() => { temporizadores.current.delete(temporizador); quitar(id) }, 6000)
    temporizadores.current.add(temporizador)
  }, [quitar])

  const nodo = (
    <div className="ap-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`ap-toast ap-toast--${t.tipo}`} role="status">
          <Icono nombre={ICONO[t.tipo]} />
          <div><strong>{t.titulo}</strong>{t.texto && <span>{t.texto}</span>}</div>
          <button type="button" className="ap-toast__cerrar" aria-label="Cerrar" onClick={() => quitar(t.id)}>×</button>
        </div>
      ))}
    </div>
  )
  return { avisar, toasts: nodo }
}
