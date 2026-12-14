import { NF } from '../../utils/gestion';

const Monto = ({ valor, moneda }) => <><span className="precio__mon">{moneda}</span>{NF.format(valor)}</>;

/** Precio estimado por el solicitante vs. total fijado (elegido o a mano), con la diferencia si es la misma moneda. */
export default function PreciosLadoALado({ item, elegida }) {
  const { precioEstimado, monedaEstimada, precioTotal, monedaTotal } = item;
  const d = precioTotal != null && monedaTotal === monedaEstimada ? precioTotal - precioEstimado : null;
  return (
    <dl className="precios-lado" style={{ margin: 0 }}>
      <div><dt>Estimado</dt><dd><Monto valor={precioEstimado} moneda={monedaEstimada} /></dd></div>
      <div>
        <dt>Total</dt>
        {precioTotal == null ? <dd className="falta">Sin fijar</dd> : (
          <dd>
            <Monto valor={precioTotal} moneda={monedaTotal} />
            <span className="origen">
              {elegida ? `de ${elegida.proveedor ?? 'la cotización elegida'}` : 'fijado a mano'}
              {d != null && d !== 0 && <> · <span className={`dif dif--${d > 0 ? 'arriba' : 'abajo'}`}>{d > 0 ? '+' : '−'}{NF.format(Math.abs(d))}</span></>}
            </span>
          </dd>
        )}
      </div>
    </dl>
  );
}
