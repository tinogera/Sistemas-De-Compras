import { useCallback, useEffect, useRef, useState } from 'react';

const DURACION_MS = 6000;

/**
 * Estado de los avisos temporales: `toast(tipo, titulo, texto)` muestra uno y se va solo a los 6 s.
 * tipo: 'info' | 'exito' | 'error' | 'nuevo'. Se dibujan con <Toasts toasts={toasts} onCerrar={cerrar} />.
 */
export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const contador = useRef(0);
  const temporizadores = useRef(new Set());

  useEffect(() => {
    const activos = temporizadores.current;
    return () => activos.forEach(clearTimeout);
  }, []);

  const cerrar = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (tipo, titulo, texto) => {
      const id = ++contador.current;
      setToasts((t) => [...t, { id, tipo, titulo, texto }]);
      const temporizador = setTimeout(() => {
        temporizadores.current.delete(temporizador);
        cerrar(id);
      }, DURACION_MS);
      temporizadores.current.add(temporizador);
    },
    [cerrar],
  );

  return { toasts, toast, cerrar };
}
