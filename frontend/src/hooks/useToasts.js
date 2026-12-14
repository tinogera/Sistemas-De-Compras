import { useCallback, useState } from 'react';

let siguienteId = 1;

export function useToasts() {
  const [toasts, setToasts] = useState([]);

  const cerrar = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (tipo, titulo, texto) => {
      const id = siguienteId++;
      setToasts((t) => [...t, { id, tipo, titulo, texto }]);
      setTimeout(() => cerrar(id), 6000);
    },
    [cerrar],
  );

  return { toasts, toast, cerrar };
}
