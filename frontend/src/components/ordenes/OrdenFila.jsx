import EstadoBadge from '../EstadoBadge';
import Icon from '../Icon';
import { NF, cx, fmtF, hace } from '../../utils/formato';
import { demorada } from '../../utils/ordenes';

export default function OrdenFila({
  orden: o,
  ahora,
  abierta,
  flash,
  onAbrir,
  onEnviar,
  onPdf,
  onSolicitud,
}) {
  const dem = demorada(o, ahora);
  const parar = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  return (
    <tr
      tabIndex={0}
      className={cx(abierta && 'is-abierta', flash && 'is-flash')}
      aria-label={`Orden OC-${o.numero}, ${o.detalle}`}
      onClick={() => onAbrir(o.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onAbrir(o.id);
        }
      }}
    >
      <td data-c="oc">
        <span className="oc"><span className="oc__pre">OC-</span>{o.numero}</span>
      </td>

      <td data-c="item" className="celda-item">
        <strong>
          {o.detalle}
          <span className="cant">× {NF.format(o.cantidad)}</span>
        </strong>
        <span className="celda-sub">
          <span className="tipo">{o.tipo === 'PRODUCTO' ? 'PROD' : 'SERV'}</span>
          <a
            href={`/solicitudes/${o.solicitudId}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSolicitud(o.solicitudId);
            }}
          >
            #{o.solicitudId}
          </a>
          <span className="punto">·</span>
          {o.solicitanteSector}
        </span>
      </td>

      <td data-c="prov">
        <span className="prov" title={o.proveedorRazonSocial}>{o.proveedorRazonSocial}</span>
      </td>

      <td data-c="total" className="der">
        <span className="monto monto--total">
          <span className="monto__mon">{o.moneda}</span>
          {NF.format(o.precioTotal)}
        </span>
        {o.montoEnvio ? <span className="monto__envio">+ envío {NF.format(o.montoEnvio)}</span> : null}
      </td>

      <td data-c="emi">
        <span className="fecha">{fmtF(o.emitidaEn)}</span>
        <span className={cx('fecha__hint', dem && 'fecha__hint--pronto')}>
          {hace(o.emitidaEn, ahora)}
          {dem ? ' · sin enviar' : ''}
        </span>
      </td>

      <td data-c="est">
        <div className="estado-celda">
          <EstadoBadge tipo="orden" valor={o.estado} />
          {o.estado === 'ENVIADA' && (
            <span className="enviada-por">{o.enviadaPorNombre} · {fmtF(o.enviadaEn)}</span>
          )}
        </div>
      </td>

      <td className="celda-accion">
        <span className="acciones-fila">
          <button
            type="button"
            className="btn-pdf"
            aria-label={`Descargar PDF de OC-${o.numero}`}
            title="Descargar PDF"
            onClick={parar(() => onPdf(o))}
          >
            <Icon name="pdf" />
          </button>
          {o.estado === 'GENERADA' && (
            <button
              type="button"
              className="btn btn--secundario btn--chico"
              onClick={parar(() => onEnviar(o.id))}
            >
              Marcar enviada
            </button>
          )}
        </span>
      </td>
    </tr>
  );
}
