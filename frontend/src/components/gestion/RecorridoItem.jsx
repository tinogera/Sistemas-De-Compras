import Icon from '../ordenes/Icon';
import { NF, pasoActivo, pasoDelRecorrido, quienesActivos } from '../../utils/gestion';

const ORDEN = ['cotizar', 'precio', 'aprobacion', 'comprar'];

/**
 * Recorrido de 4 pasos: Cotizar → Fijar precio → Aprobación → Comprar, con el actual en naranja.
 * Reutilizable (por ejemplo en Órdenes): solo necesita el ítem y, si hay, su cadena.
 */
export default function RecorridoItem({ item, cadena }) {
  const paso = pasoDelRecorrido(item);
  const cantidad = item.cotizaciones.filter((c) => c.estado !== 'DESCARTADA' || item.estado !== 'EN_COTIZACION').length;
  const indice = paso === 'comprado' ? 4 : paso === 'rechazado' ? -1 : ORDEN.indexOf(paso);

  const textos = [
    ['Cotizar', cantidad ? `${cantidad} ${cantidad === 1 ? 'cotización' : 'cotizaciones'}` : 'Sin cotizaciones'],
    ['Fijar precio', item.precioTotal != null ? `${item.monedaTotal} ${NF.format(item.precioTotal)}` : 'Elegí una o fijalo a mano'],
    ['Aprobación', item.estadoAprobacion === 'APROBADA' ? 'Aprobada'
      : pasoActivo(cadena) ? `Le toca a ${quienesActivos(cadena)}` : 'Se arma al fijar el precio'],
    ['Comprar', item.estado === 'COMPRADO' ? `Comprado${item.ordenNumero ? ` · ${item.ordenNumero}` : ''}`
      : item.estadoAprobacion === 'APROBADA' ? 'Listo para comprar' : 'Bloqueado hasta aprobar'],
  ];

  return (
    <ol className="recorrido" aria-label="Recorrido del ítem">
      {textos.map(([titulo, sub], i) => {
        let clase = i < indice ? 'is-hecho' : i === indice ? 'is-actual' : '';
        if (paso === 'rechazado') clase = i === 0 ? 'is-mal' : '';
        return (
          <li key={titulo} className={clase} aria-current={clase === 'is-actual' ? 'step' : undefined}>
            <span className="recorrido__nodo">
              {clase === 'is-hecho' ? <Icon name="check" /> : clase === 'is-mal' ? <Icon name="x" /> : i + 1}
            </span>
            <span className="recorrido__txt">
              <strong>{titulo}</strong>
              <span>{paso === 'rechazado' && i === 0 ? 'Rechazado por el Encargado' : sub}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
