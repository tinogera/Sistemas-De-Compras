import { fmtF, fmtH, hace } from '../../utils/formato';

const cuando = (d) => `${fmtF(d)} ${fmtH(d)}`;

/** Compra → orden → envío */
export default function Recorrido({ orden: o, ahora }) {
  return (
    <ol className="linea">
      <li>
        <span className="linea__punto linea__punto--ok" />
        <span className="linea__txt">
          <b>Compra registrada</b> {o.conCotizacion ? 'con la cotización elegida' : 'con precio fijado a mano'}
          <small>{cuando(o.emitidaEn)}</small>
        </span>
      </li>
      <li>
        <span className="linea__punto linea__punto--ok" />
        <span className="linea__txt">
          <b>Orden generada</b> N° {o.numero}
          <small>{cuando(o.emitidaEn)}</small>
        </span>
      </li>
      {o.estado === 'ENVIADA' ? (
        <li>
          <span className="linea__punto linea__punto--ok" />
          <span className="linea__txt">
            <b>Enviada al proveedor</b> · marcada por {o.enviadaPorNombre}
            <small>{cuando(o.enviadaEn)}</small>
          </span>
        </li>
      ) : (
        <li>
          <span className="linea__punto linea__punto--espera" />
          <span className="linea__txt">
            <b>Falta enviarla al proveedor</b>
            <small>{hace(o.emitidaEn, ahora)}</small>
          </span>
        </li>
      )}
    </ol>
  );
}
