import { useEffect, useState } from 'react';

/** Devuelve `valor` con retraso: sirve para no pedir al backend en cada tecla. */
export function useDebounce(valor, ms = 300) {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setRetrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return retrasado;
}
