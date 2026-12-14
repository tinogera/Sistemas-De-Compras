import { useEffect, useState } from 'react';
import Icon from '../ordenes/Icon';
import { useDialogo } from '../../hooks/useDialogo';
import { NF, fmtF } from '../../utils/formato';
import { URGENCIAS } from '../../utils/bandeja';

/**
 * Confirmación de "Pasármelo". `item` null = cerrado.
 * onConfirmar(id) debe devolver { ok } | { ok:false, error }.
 */
export default function ReasignarModal({ item, onCerrar, onConfirmar }) {
  const ref = useDialogo(Boolean(item), onCerrar);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se reinicia al cambiar de ítem
    setEnviando(false);
    setError(null);
  }, [item?.itemId]);

  async function confirmar() {
    setEnviando(true);
    const res = await onConfirmar(item.itemId);
    setEnviando(false);
    if (!res.ok) setError(res.error);
  }

  return (
    <dialog ref={ref} className="modal" aria-labelledby="mr-titulo">
      {item && (
        <>
          <div className="modal__cab"><h2 id="mr-titulo">¿Pasar este ítem a vos?</h2></div>

          <div className="modal__cuerpo">
            <p>
              Lo tiene <strong style={{ color: 'var(--texto)' }}>{item.encargadoNombre ?? 'otro Encargado'}</strong>.
              Si lo pasás a vos, deja de verlo en sus ítems.
            </p>
            <dl className="resumen-modal">
              <dt>Ítem</dt><dd>{item.detalle} × {NF.format(item.cantidad)}</dd>
              <dt>Solicitud</dt><dd className="num">#{item.solicitudId}</dd>
              <dt>Urgencia</dt>
              <dd>{URGENCIAS[item.urgencia]?.etiqueta} · necesaria {fmtF(item.fechaNecesaria)}</dd>
            </dl>
            <p style={{ fontSize: 13, color: 'var(--apagado)' }}>
              Las cotizaciones que ya cargó se mantienen. Va a quedar registrado en el historial del ítem.
            </p>

            {error && (
              <div className="aviso aviso--error" role="alert">
                <Icon name="error" />
                <div className="aviso__cuerpo">
                  <strong>No pudimos pasarlo a vos</strong>
                  {error.mensaje ?? error.message ?? 'Intentá de nuevo en un momento.'}
                </div>
              </div>
            )}
          </div>

          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="btn btn--primario" disabled={enviando} onClick={confirmar}>
              {enviando ? (<><span className="girador" />Pasando…</>) : 'Sí, pasármelo'}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
