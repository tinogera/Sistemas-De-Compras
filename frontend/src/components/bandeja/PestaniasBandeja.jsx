import { useRef } from 'react';

const TABS = [
  [false, 'Sin resolver', 'sinResolver'],
  [true, 'Para comprar', 'paraComprar'],
];

/** `paraComprar` es la pestaña activa (false = "Sin resolver"). conteos: { sinResolver, paraComprar } o null mientras carga. */
export default function PestaniasBandeja({ paraComprar, conteos, onCambiar }) {
  const refs = useRef([]);

  function alTeclear(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const siguiente = paraComprar ? 0 : 1;
    onCambiar(Boolean(siguiente));
    refs.current[siguiente]?.focus();
  }

  return (
    <div className="pestanias" role="tablist" aria-label="Vista de la bandeja" onKeyDown={alTeclear}>
      {TABS.map(([valor, titulo, campo], i) => (
        <button
          key={campo}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="tab"
          aria-selected={paraComprar === valor}
          aria-controls="panel-bandeja"
          tabIndex={paraComprar === valor ? 0 : -1}
          onClick={() => onCambiar(valor)}
        >
          {valor && <span className="pestanias__punto" style={{ '--c': 'var(--exito)' }} aria-hidden="true" />}
          {titulo}
          {conteos && <span className="contador contador--gris">{conteos[campo]}</span>}
        </button>
      ))}
    </div>
  );
}
