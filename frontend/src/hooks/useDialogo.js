import { useEffect, useRef } from 'react';

/**
 * Sincroniza un <dialog> nativo con un booleano.
 * Esc y el click en el backdrop llaman a onCerrar; al cerrar, el foco vuelve a donde estaba.
 */
export function useDialogo(abierto, onCerrar) {
  const ref = useRef(null);
  const previo = useRef(null);
  const alCerrar = useRef(onCerrar);
  useEffect(() => {
    alCerrar.current = onCerrar;
  });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      previo.current = document.activeElement;
      d.showModal();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    const alEvento = () => {
      alCerrar.current?.();
      previo.current?.focus?.();
    };
    d.addEventListener('close', alEvento);
    return () => d.removeEventListener('close', alEvento);
  }, []);

  return ref;
}
