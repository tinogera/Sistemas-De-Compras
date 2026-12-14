import { cx } from '../../utils/formato';

const DATOS = [
  ['sin-tomar', 'Sin tomar', 'sinTomar', (n) => (n ? 'esperan que alguien los tome' : 'nada esperando')],
  ['mios', 'Míos', 'mios', () => 'asignados a vos'],
  ['listos', 'Listos para comprar', 'listos', () => 'tuyos, ya aprobados'],
  ['alertas', 'Para atender', 'paraAtender', () => 'fecha vencida o cotizaciones vencidas'],
];

/** Cuatro números que también son atajos: onIr('sin-tomar' | 'mios' | 'listos' | 'alertas'). */
export default function ResumenBandeja({ resumen, cargando, onIr }) {
  return (
    <div className="resumen-datos" aria-label="Resumen de la bandeja">
      {DATOS.map(([atajo, etiqueta, campo, pie]) => {
        const n = resumen[campo];
        return (
          <button
            key={atajo}
            type="button"
            className={cx('dato', atajo === 'alertas' && n > 0 && 'dato--alerta')}
            disabled={cargando}
            onClick={() => onIr(atajo)}
          >
            <span className="dato__et">{etiqueta}</span>
            <span className="dato__num">
              {cargando ? <span className="esq" style={{ width: 40, height: 24 }} /> : n}
            </span>
            <span className="dato__pie">{pie(n)}</span>
          </button>
        );
      })}
    </div>
  );
}
