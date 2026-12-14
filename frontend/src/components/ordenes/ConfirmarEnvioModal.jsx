import { useEffect, useState } from 'react';
import Icon from '../Icon';
import { useDialogo } from '../../hooks/useDialogo';
import { NF } from '../../utils/formato';
import { totalConEnvio } from '../../utils/ordenes';

/**
 * Confirmación de "Marcar enviada". Aclara que el sistema NO le manda nada al proveedor.
 * onConfirmar(id) debe devolver { ok } | { ok:false, yaEnviada, orden } | { ok:false, error }.
 * `orden` null = cerrado.
 */
export default function ConfirmarEnvioModal({ orden: o, onCerrar, onConfirmar }) {
  const ref = useDialogo(Boolean(o), onCerrar);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null); // { tipo: 'ya-enviada' | 'error', ... }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se reinicia al cambiar de orden
    setEnviando(false);
    setResultado(null);
  }, [o?.id]);

  async function confirmar() {
    setEnviando(true);
    const res = await onConfirmar(o.id);
    setEnviando(false);
    if (res.ok) return; // la página cierra el modal
    if (res.yaEnviada) {
      setResultado({ tipo: 'ya-enviada', quien: res.orden?.enviadaPorNombre });
    } else {
      setResultado({ tipo: 'error', mensaje: res.error?.message });
    }
  }

  const terminado = resultado?.tipo === 'ya-enviada';

  return (
    <dialog ref={ref} className="modal" aria-labelledby="me-titulo">
      {o && (
        <>
          <div className="modal__cab">
            <h2 id="me-titulo">¿Ya se la mandaste al proveedor?</h2>
          </div>

          <div className="modal__cuerpo">
            <dl className="resumen-modal">
              <dt>Orden</dt><dd className="num">OC-{o.numero}</dd>
              <dt>Proveedor</dt><dd>{o.proveedorRazonSocial}</dd>
              <dt>Ítem</dt><dd>{o.detalle} × {NF.format(o.cantidad)}</dd>
              <dt>Total</dt><dd className="num">{o.moneda} {NF.format(totalConEnvio(o))}</dd>
            </dl>

            <p>
              El sistema <b style={{ color: 'var(--texto)' }}>no le manda nada al proveedor</b>: marcarla
              registra que vos ya se la enviaste. Después:
            </p>
            <ul className="pasos-envio">
              <li>{o.solicitanteNombre} ve "Orden enviada" en la solicitud #{o.solicitudId}.</li>
              <li>Cuando todas las órdenes de la solicitud están enviadas, la solicitud se cierra.</li>
              <li>No se puede volver a "Sin enviar".</li>
            </ul>

            {resultado?.tipo === 'ya-enviada' && (
              <div className="aviso">
                <Icon name="aviso" />
                <div className="aviso__cuerpo">
                  <strong>Ya estaba enviada</strong>
                  {resultado.quien ? `${resultado.quien} la marcó` : 'Otro Encargado la marcó'} hace un
                  momento. No hace falta hacer nada. <span className="codigo">ORDEN_YA_ENVIADA</span>
                </div>
              </div>
            )}

            {resultado?.tipo === 'error' && (
              <div className="aviso aviso--error">
                <Icon name="error" />
                <div className="aviso__cuerpo">
                  <strong>No pudimos marcarla como enviada</strong>
                  {resultado.mensaje ?? 'Intentá de nuevo en un momento.'}
                </div>
              </div>
            )}
          </div>

          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" onClick={onCerrar}>
              {terminado ? 'Entendido' : 'Todavía no'}
            </button>
            {!terminado && (
              <button type="button" className="btn btn--acento" disabled={enviando} onClick={confirmar}>
                {enviando ? (<><span className="girador" />Marcando…</>) : 'Sí, marcar como enviada'}
              </button>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
