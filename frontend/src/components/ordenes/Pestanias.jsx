import { cx } from '../../utils/formato';

const TABS = [
  ['GENERADA', 'Sin enviar'],
  ['ENVIADA', 'Enviadas'],
  ['', 'Todas'],
];

/** conteos: { GENERADA, ENVIADA, todas } */
export default function Pestanias({ tab, conteos, onCambiar }) {
  return (
    <div className="pestanias" role="tablist" aria-label="Estado de la orden">
      {TABS.map(([clave, titulo]) => {
        const n = clave ? conteos[clave] : conteos.todas;
        return (
          <button
            key={clave || 'todas'}
            type="button"
            role="tab"
            aria-selected={tab === clave}
            onClick={() => onCambiar(clave)}
          >
            {titulo}{' '}
            <span className={cx('contador', !(clave === 'GENERADA' && n) && 'contador--gris')}>{n}</span>
          </button>
        );
      })}
    </div>
  );
}
