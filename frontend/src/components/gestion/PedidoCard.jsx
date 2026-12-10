import { NF, tamanioLegible } from '../../utils/gestion';
import { fmtF, fmtH } from '../../utils/formato';

const esPdf = (a) => /pdf/i.test(a.tipo) || /\.pdf$/i.test(a.nombre ?? '');

/**
 * Lo que pidió el solicitante: tipo, detalle, cantidad, estimado, observaciones y adjuntos.
 * El backend todavía no manda observaciones ni adjuntos del ítem: si faltan, esas partes no se dibujan.
 */
export default function PedidoCard({ item, onVerAdjunto }) {
  return (
    <section className="card" aria-label="Lo que pidió el solicitante">
      <div className="card__cab">
        <h2>Lo que pidió el solicitante</h2>
        {item.creadaEn && <span className="card__cab-sub">Solicitado el {fmtF(item.creadaEn)} {fmtH(item.creadaEn)}</span>}
      </div>
      <div className={`card__cuerpo ${item.adjuntos.length ? 'pedido' : ''}`}>
        <div>
          <dl className="datos">
            <dt>Tipo</dt><dd>{item.tipo === 'SERVICIO' ? 'Servicio' : 'Producto'}</dd>
            <dt>Detalle</dt><dd>{item.detalle}</dd>
            <dt>Cantidad</dt><dd className="num">{item.cantidad}</dd>
            <dt>Estimado</dt>
            <dd className="precio">
              <span className="precio__mon">{item.monedaEstimada}</span>{NF.format(item.precioEstimado)}{' '}
              <span className="campo__opc" style={{ fontFamily: 'var(--sans)' }}>total</span>
            </dd>
          </dl>
          {item.observaciones && (
            <div className="obs"><strong>OBSERVACIONES DE LA SOLICITUD</strong>{item.observaciones}</div>
          )}
        </div>
        {item.adjuntos.length > 0 && (
          <div>
            <div className="sub">Adjuntos del solicitante</div>
            <ul className="adjuntos">
              {item.adjuntos.map((a) => (
                <li key={a.id ?? a.nombre} className="adjunto">
                  <span className={`adjunto__tipo adjunto__tipo--${esPdf(a) ? 'pdf' : 'img'}`}>{esPdf(a) ? 'PDF' : 'IMG'}</span>
                  <span className="adjunto__info"><strong>{a.nombre}</strong><span>{tamanioLegible(a.tamanio)}</span></span>
                  {onVerAdjunto && <button type="button" className="btn btn--fantasma btn--chico" onClick={() => onVerAdjunto(a)}>Ver</button>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
