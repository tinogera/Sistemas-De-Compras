import EstadoBadge from '../EstadoBadge';
import Icon from '../Icon';
import OrdenDocumento from './OrdenDocumento';
import Recorrido from './Recorrido';
import { useDialogo } from '../../hooks/useDialogo';
import { NF, fmtF, fmtH, hace } from '../../utils/formato';
import { demorada } from '../../utils/ordenes';

/** Panel lateral derecho con el detalle de la orden. `orden` null = cerrado. */
export default function OrdenDetalle({ orden: o, ahora, onCerrar, onEnviar, onPdf, onSolicitud, onItem }) {
  const ref = useDialogo(Boolean(o), onCerrar);

  return (
    <dialog
      ref={ref}
      className="cajon"
      aria-labelledby="cajon-titulo"
      onClick={(e) => e.target === e.currentTarget && onCerrar()}
    >
      {o && (
        <>
          <div className="cajon__cab">
            <div>
              <h2 id="cajon-titulo"><span>OC-</span>{o.numero}</h2>
              <div className="cajon__sub">
                <EstadoBadge tipo="orden" valor={o.estado} />
                <span>Emitida el {fmtF(o.emitidaEn)} a las {fmtH(o.emitidaEn)}</span>
              </div>
            </div>
            <button type="button" className="btn btn--fantasma btn--icono" aria-label="Cerrar" onClick={onCerrar}>✕</button>
          </div>

          <div className="cajon__cuerpo">
            {demorada(o, ahora) && (
              <div className="aviso">
                <Icon name="aviso" />
                <div className="aviso__cuerpo">
                  <strong>Lleva {hace(o.emitidaEn, ahora).replace('hace ', '')} sin enviar</strong>
                  Si ya se la mandaste a {o.proveedorRazonSocial}, marcala como enviada para que{' '}
                  {o.solicitanteNombre} lo vea.
                </div>
              </div>
            )}

            <div>
              <div className="sub">Así sale en el PDF</div>
              <OrdenDocumento orden={o} />
            </div>

            {o.corregida && (
              <p className="nota">
                <Icon name="info" />
                <span>
                  El total se corrigió después de comprar:{' '}
                  <span className="num">
                    {o.moneda} {NF.format(o.corregida.antes)} → {NF.format(o.corregida.despues)}
                  </span>
                  . La orden siempre muestra el monto actual, aunque ya esté enviada.
                </span>
              </p>
            )}

            <div>
              <div className="sub">Recorrido</div>
              <Recorrido orden={o} ahora={ahora} />
            </div>

            <div>
              <div className="sub">Relacionado</div>
              <div className="vinculos">
                <a
                  className="vinculo"
                  href={`/items/${o.itemId}`}
                  onClick={(e) => { e.preventDefault(); onItem(o.itemId); }}
                >
                  <span>Ítem <b className="num">#{o.itemId}</b> · cotizaciones y aprobación</span>
                  <span aria-hidden="true">→</span>
                </a>
                <a
                  className="vinculo"
                  href={`/solicitudes/${o.solicitudId}`}
                  onClick={(e) => { e.preventDefault(); onSolicitud(o.solicitudId); }}
                >
                  <span>
                    Solicitud <b className="num">#{o.solicitudId}</b> · {o.solicitanteNombre} ({o.solicitanteSector})
                  </span>
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </div>

          <div className="cajon__pie">
            <button type="button" className="btn btn--secundario" onClick={() => onPdf(o)}>
              <Icon name="descarga" />
              Descargar PDF
            </button>
            {o.estado === 'GENERADA' && (
              <button type="button" className="btn btn--acento" onClick={() => onEnviar(o.id)}>
                Marcar como enviada
              </button>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
