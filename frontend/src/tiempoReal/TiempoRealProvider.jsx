import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { abrirTiempoReal } from './conexion.js'
import { TiempoRealContext } from './useTiempoReal.js'

/** Mantiene una sola conexión de tiempo real mientras haya sesión y la reparte entre las pantallas. */
export default function TiempoRealProvider({ children }) {
  const oyentes = useRef(new Set())
  const [estado, setEstado] = useState('conectando')

  useEffect(() => abrirTiempoReal({
    alSenal: (senal) => oyentes.current.forEach((oyente) => oyente(senal)),
    alEstado: setEstado,
  }), [])

  const suscribir = useCallback((oyente) => {
    oyentes.current.add(oyente)
    return () => oyentes.current.delete(oyente)
  }, [])

  const valor = useMemo(() => ({ estado, suscribir }), [estado, suscribir])
  return <TiempoRealContext value={valor}>{children}</TiempoRealContext>
}
