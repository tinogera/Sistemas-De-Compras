import { NF, cx } from '../../utils/formato';

export default function Resumen({ resumen, onIr }) {
  const { sinEnviar, demoradas, enviadas7d, ordenesDelMes, mesARS, mesUSD } = resumen;
  return (
    <div className="resumen-datos" aria-label="Resumen de órdenes">
      <button
        type="button"
        className={cx('dato', demoradas > 0 && 'dato--aviso')}
        onClick={() => onIr('GENERADA')}
      >
        <span className="dato__et">Sin enviar</span>
        <span className="dato__num">{sinEnviar}</span>
        <span className="dato__pie">
          {demoradas
            ? `${demoradas} ${demoradas === 1 ? 'lleva' : 'llevan'} más de 48 h`
            : 'Ninguna demorada'}
        </span>
      </button>

      <button type="button" className="dato" onClick={() => onIr('ENVIADA')}>
        <span className="dato__et">Enviadas · 7 días</span>
        <span className="dato__num">{enviadas7d}</span>
        <span className="dato__pie">Ver las enviadas</span>
      </button>

      <div className="dato dato--fijo">
        <span className="dato__et">Comprado este mes · con envío</span>
        <span className="dato__montos">
          <span className="dato__num"><small>ARS</small>{NF.format(mesARS)}</span>
          <span className="dato__num"><small>USD</small>{NF.format(mesUSD)}</span>
        </span>
        <span className="dato__pie">{ordenesDelMes} órdenes · el detalle está en Reportes</span>
      </div>
    </div>
  );
}
