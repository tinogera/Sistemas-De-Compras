import { useCallback, useState } from 'react'

/** Avisos efímeros (toasts) que se cierran solos a los 6 segundos. */
export function useAvisos() {
  const [avisos, setAvisos] = useState([])

  const quitar = useCallback((id) => setAvisos((actuales) => actuales.filter((aviso) => aviso.id !== id)), [])
  const avisar = useCallback((tipo, titulo, texto) => {
    const id = crypto.randomUUID()
    setAvisos((actuales) => [...actuales, { id, tipo, titulo, texto }])
    setTimeout(() => quitar(id), 6000)
  }, [quitar])

  return { avisos, avisar, quitar }
}
