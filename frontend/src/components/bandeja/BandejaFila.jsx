import { Link } from 'react-router';
import Icon from '../ordenes/Icon';
import EstadoBadge from './EstadoBadge';
import Urgencia from './Urgencia';
import { NF, cx, fmtF, iniciales } from '../../utils/formato';
import { esMio, listoParaComprar, pistaFecha } from '../../utils/bandeja';

const Monto = ({ moneda, valor }) => (
  <>
    <span className="monto__mon">{moneda}</span>
    {NF.format(valor)}
  </>
);

function Aprobacion({ item }) {
  if (item.estado === 'PENDIENTE') return null;
  if (item.estadoAprobacion) return <EstadoBadge tipo="aprobacion" valor={item.estadoAprobacion} chico />;
  return <span className="monto--falta">Falta fijar el precio</span>;
}

function Encargado({ item, mio, yo }) {
  if (item.encargadoId == null) {
    return (
      <span className="encargado">
        <span className="mini-avatar mini-avatar--vacio" aria-hidden="true">?</span>
        <span className="encargado__sin">Sin asignar</span>
      </span>
    );
  }
  const nombre = item.encargadoNombre ?? (mio ? yo.nombre : 'Otro Encargado');
  return (
    <span className="encargado">
      <span className="mini-avatar" aria-hidden="true">{iniciales(nombre)}</span>
      {nombre}
      {mio && <span className="vos">VOS</span>}
    </span>
  );
}

/**
 * Una fila de la bandeja (en celular se ve como tarjeta).
 * Botón según el caso: Tomar (sin asignar) · Gestionar/Comprar (mío) · Pasármelo (de otro).
 */
export default function BandejaFila({
  item,
  yo,
  ahora,
  nueva,
  resaltada,
  tomando,
  onTomar,
  onAbrir,
  onReasignar,
}) {
  const mio = esMio(item, yo.id);
  const fecha = pistaFecha(item.fechaNecesaria, ahora);
  const parar = (fn) => (e) => {
    e.stopPropagation();
    fn(item);
  };

  let accion;
  if (tomando) {
    accion = (
      <button type="button" className="btn btn--secundario btn--chico" disabled>
        <span className="girador" aria-hidden="true" />Tomando…
      </button>
    );
  } else if (item.encargadoId == null) {
    accion = (
      <button type="button" className="btn btn--secundario btn--chico" onClick={parar(onTomar)}>Tomar</button>
    );
  } else if (mio) {
    accion = (
      <button type="button" className="btn btn--secundario btn--chico" onClick={parar(onAbrir)}>
        {listoParaComprar(item) ? 'Comprar →' : 'Gestionar →'}
      </button>
    );
  } else {
    accion = (
      <button type="button" className="btn btn--fantasma btn--chico" onClick={parar(onReasignar)}>Pasármelo</button>
    );
  }

  return (
    <tr
      tabIndex={0}
      className={cx(nueva && 'is-nueva', mio && 'is-mia', resaltada && 'is-resaltada')}
      aria-label={`${item.detalle}, urgencia ${item.urgencia.toLowerCase()}`}
      onClick={() => onAbrir(item)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onAbrir(item);
        }
      }}
    >
      <td data-c="b-item" className="celda-item">
        <strong title={item.detalle}>
          {item.detalle}
          <span className="cant">× {NF.format(item.cantidad)}</span>
        </strong>
        <span className="celda-sub">
          {nueva && <span className="badge badge--nueva">Nuevo</span>}
          <span className="tipo">{item.tipo === 'PRODUCTO' ? 'PROD' : 'SERV'}</span>
          {item.categoriaNombre}
          <span className="punto">·</span>
          <Link to={`/solicitudes/${item.solicitudId}`} onClick={(e) => e.stopPropagation()}>
            #{item.solicitudId}
          </Link>
        </span>
      </td>

      <td data-c="b-urg"><Urgencia nivel={item.urgencia} /></td>

      <td data-c="b-fecha">
        <span className="fecha">{fmtF(item.fechaNecesaria)}</span>
        <span className={cx('fecha__hint', fecha.tono && `fecha__hint--${fecha.tono}`)}>{fecha.texto}</span>
      </td>

      <td data-c="b-precio" className="der">
        <span className="monto">
          <span className="monto__et">Est.</span>
          <Monto moneda={item.monedaEstimada} valor={item.precioEstimado} />
        </span>
        {item.precioTotal != null ? (
          <span className="monto monto--total">
            <span className="monto__et">Total</span>
            <Monto moneda={item.monedaTotal} valor={item.precioTotal} />
          </span>
        ) : (
          <span className="monto monto--falta">Total sin fijar</span>
        )}
      </td>

      <td data-c="b-est">
        <div className="estado-celda">
          <EstadoBadge valor={item.estado} />
          <Aprobacion item={item} />
          {item.todasVencidas && (
            <span className="vencidas"><Icon name="aviso" />Cotizaciones vencidas</span>
          )}
        </div>
      </td>

      <td data-c="b-enc"><Encargado item={item} mio={mio} yo={yo} /></td>

      <td className="celda-accion">{accion}</td>
    </tr>
  );
}
