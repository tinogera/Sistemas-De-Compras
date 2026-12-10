import { useRef } from 'react';
import Icon from '../ordenes/Icon';
import { NF, diasEntre, fmtDM, vigente } from '../../utils/gestion';
import { cx } from '../../utils/formato';

const Monto = ({ valor, moneda }) => (
  <><span className="precio__mon">{moneda}</span>{NF.format(valor)}</>
);

/** Botón de clip: abre el selector de archivos y sube el presupuesto de esa cotización. */
function BotonAdjuntar({ proveedor, ocupado, onElegirArchivo }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" className="coti__clip coti__clip--falta" title="Adjuntar presupuesto"
        aria-label={`Adjuntar presupuesto de ${proveedor}`} aria-busy={ocupado || undefined} disabled={ocupado}
        onClick={() => ref.current?.click()}>
        <Icon name="clip" />
      </button>
      <input ref={ref} type="file" accept=".pdf,image/*" hidden
        onChange={(e) => {
          const archivo = e.target.files[0];
          e.target.value = '';
          if (archivo) onElegirArchivo(archivo);
        }} />
    </>
  );
}

/**
 * Una cotización: total grande + unitario × cantidad, barra comparativa con la marca del estimado,
 * % sobre/bajo el estimado (solo misma moneda), chips y acciones.
 */
export default function FilaCotizacion({
  fila, tope, item, ahora, editable, comprado, nueva, adjuntando,
  onElegir, onQuitar, onVerPresupuesto, onAdjuntar,
}) {
  const { c, barata, rapida } = fila;
  const proveedor = c.proveedor ?? `Proveedor #${c.proveedorId}`;
  const vig = vigente(c, ahora);
  const elegida = c.estado === 'SELECCIONADA';
  const descartada = c.estado === 'DESCARTADA';
  const diasValidez = diasEntre(c.fechaValidez, ahora);
  const mismaMoneda = c.moneda === item.monedaEstimada;

  const pct = mismaMoneda ? Math.round((c.total / item.precioEstimado - 1) * 100) : null;
  const dif = mismaMoneda
    ? (pct === 0
      ? <div className="coti__dif">En el precio estimado</div>
      : <div className={`coti__dif coti__dif--${pct > 0 ? 'arriba' : 'abajo'}`}>
          {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% {pct > 0 ? 'sobre' : 'bajo'} el estimado
        </div>)
    : <div className="coti__dif">Otra moneda: no se compara con el estimado</div>;

  let accion = null;
  if (editable && !descartada) {
    if (elegida) accion = <button type="button" className="btn btn--fantasma btn--chico" onClick={onQuitar}>Quitar</button>;
    else if (vig) {
      accion = (
        <button type="button" className="btn btn--secundario btn--chico" aria-label={`Elegir la cotización de ${proveedor}`}
          onClick={() => onElegir(c)}>Elegir</button>
      );
    } else {
      accion = (
        <button type="button" className="btn btn--secundario btn--chico" disabled title={`Venció el ${fmtDM(c.fechaValidez)}. Cargá una nueva.`}>
          Vencida
        </button>
      );
    }
  }

  let clip = null;
  if (c.tieneAdjunto) {
    clip = (
      <button type="button" className="coti__clip" title="Ver el presupuesto" aria-label={`Ver el presupuesto de ${proveedor}`}
        onClick={() => onVerPresupuesto(c)}>
        <Icon name="doc" />
      </button>
    );
  } else if (editable) {
    clip = <BotonAdjuntar proveedor={proveedor} ocupado={adjuntando} onElegirArchivo={(f) => onAdjuntar(c, f)} />;
  }

  return (
    <li className={cx('coti', elegida && 'is-elegida', !vig && 'is-vencida', barata && 'is-barata', descartada && 'is-descartada', nueva && 'is-nueva')}>
      <div className="coti__prov">
        <strong>{proveedor}</strong>
        <div className="coti__chips">
          {elegida && <span className="chip chip--elegida">{comprado ? 'COMPRADA' : 'ELEGIDA'}</span>}
          {descartada && <span className="chip chip--descartada">DESCARTADA</span>}
          {barata && !descartada && <span className="chip chip--barata">MÁS BARATA</span>}
          {rapida && !descartada && <span className="chip chip--rapida">ENTREGA MÁS RÁPIDA</span>}
          {!vig && !descartada && <span className="chip chip--vencida">VENCIDA</span>}
          {vig && diasValidez <= 3 && c.estado === 'CANDIDATA' && (
            <span className="chip chip--pronto">
              VENCE {diasValidez === 0 ? 'HOY' : `EN ${diasValidez} ${diasValidez === 1 ? 'DÍA' : 'DÍAS'}`}
            </span>
          )}
        </div>
      </div>
      <div className="coti__monto">
        <div className="coti__total"><Monto valor={c.total} moneda={c.moneda} /></div>
        <div className="coti__unit">{c.moneda} {NF.format(c.precioUnitario)} × {item.cantidad}</div>
        <div className="barra" aria-hidden="true">
          <span className="barra__relleno" style={{ width: `${(c.total / tope * 100).toFixed(1)}%` }} />
          {mismaMoneda && <i className="barra__estimado" style={{ left: `${(item.precioEstimado / tope * 100).toFixed(1)}%` }} title="Estimado" />}
        </div>
        {dif}
      </div>
      <div className="coti__fechas">
        {vig
          ? <>Válida hasta <b className={cx('num', diasValidez <= 3 && 'pronto')}>{fmtDM(c.fechaValidez)}</b></>
          : <span className="mal">Venció el <b className="num mal">{fmtDM(c.fechaValidez)}</b></span>}
        <br />
        Entrega {c.entregaEstimada
          ? <><b className="num">{fmtDM(c.entregaEstimada)}</b> <span>({diasEntre(c.entregaEstimada, ahora)} d)</span></>
          : <span>sin dato</span>}
      </div>
      <div className="coti__acciones">{clip}{accion}</div>
      {c.observaciones && <div className="coti__obs">{c.observaciones}</div>}
    </li>
  );
}
