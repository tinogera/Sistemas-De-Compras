import Icon from '../ordenes/Icon';
import { NF, pasoDelRecorrido } from '../../utils/gestion';

/** En celular: barra fija abajo con el total y la acción del momento. Solo para el Encargado dueño del ítem. */
export default function BarraAccionMovil({ item, editable, onCargar, onComprar }) {
  if (item.estado !== 'EN_COTIZACION' || !editable) return null;
  const paso = pasoDelRecorrido(item);
  const cantidad = item.cotizaciones.length;
  return (
    <div className="barra-movil">
      <div className="barra-movil__txt">
        {item.precioTotal != null
          ? <><span>Total</span><b>{item.monedaTotal} {NF.format(item.precioTotal)}</b></>
          : <><span>{cantidad} {cantidad === 1 ? 'cotización' : 'cotizaciones'}</span><b>Sin precio</b></>}
      </div>
      {paso === 'comprar' && <button type="button" className="btn btn--acento" onClick={onComprar}>Registrar la compra</button>}
      {paso === 'aprobacion' && (
        <button type="button" className="btn btn--secundario" disabled>
          <span style={{ display: 'inline-flex', width: 14, height: 14 }}><Icon name="candado" /></span>Esperando aprobación
        </button>
      )}
      {(paso === 'cotizar' || paso === 'precio') && <button type="button" className="btn btn--primario" onClick={() => onCargar(null)}>+ Cotización</button>}
    </div>
  );
}
