import Icon from '../ordenes/Icon';
import Urgencia from './Urgencia';

const OPCIONES = [
  ['', 'Todas'],
  ['ALTA', 'Alta'],
  ['MEDIA', 'Media'],
  ['BAJA', 'Baja'],
];

export default function FiltrosBandeja({ urgencia, mios, onCambiar }) {
  return (
    <form className="filtros" onSubmit={(e) => e.preventDefault()}>
      <div className="campo">
        <span className="campo__titulo" id="t-urg">Urgencia</span>
        <div className="segmentos" role="group" aria-labelledby="t-urg">
          {OPCIONES.map(([valor, etiqueta]) => (
            <button
              key={valor || 'todas'}
              type="button"
              aria-pressed={urgencia === valor}
              onClick={() => onCambiar({ urgencia: valor })}
            >
              {valor && <Urgencia nivel={valor} sinTexto />}
              {etiqueta}
            </button>
          ))}
        </div>
      </div>

      <label className="interruptor" htmlFor="f-mios">
        <input
          id="f-mios"
          type="checkbox"
          checked={mios}
          onChange={(e) => onCambiar({ mios: e.target.checked })}
        />
        <span className="interruptor__pista" aria-hidden="true" />
        Solo los míos
      </label>

      <div className="filtros__fin">
        <span className="orden-fijo">
          <Icon name="orden" />
          Ordenado por urgencia y fecha necesaria
        </span>
      </div>
    </form>
  );
}
