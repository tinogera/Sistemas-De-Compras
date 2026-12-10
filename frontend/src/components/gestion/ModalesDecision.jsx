import { useId, useState } from 'react';
import Icon from '../ordenes/Icon';
import SelectorProveedor from './SelectorProveedor';
import { useDialogo } from '../../hooks/useDialogo';
import { MOTIVOS_RAPIDOS, NF, explicarError, fmtDM } from '../../utils/gestion';

const Aviso = ({ error }) => error && (
  <div className="aviso aviso--error" role="alert">
    <Icon name="error" />
    <div className="aviso__cuerpo"><strong>{error.titulo}</strong>{error.texto} {error.codigo && <span className="codigo">{error.codigo}</span>}</div>
  </div>
);

/* ---------- Registrar la compra ---------- */
function CuerpoComprar({ item, cadena, elegida, sugeridos, otros, onCerrar, onConfirmar }) {
  const id = useId();
  const [proveedorId, setProveedorId] = useState('');
  const [errorCampo, setErrorCampo] = useState('');
  const [errorServidor, setErrorServidor] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const aprobaron = cadena ? cadena.pasos.flatMap((p) => p.grupo.map((g) => g.quien)).join(', ') : '';

  async function confirmar() {
    if (!elegida && !proveedorId) {
      setErrorCampo('Indicá el proveedor: no hay una cotización elegida.');
      return;
    }
    setOcupado(true);
    setErrorServidor(null);
    const res = await onConfirmar(elegida ? undefined : Number(proveedorId));
    setOcupado(false);
    if (!res.ok && !res.conflicto) setErrorServidor(explicarError(res.error));
  }

  return (
    <>
      <div className="modal__cab">
        <h2 id={`${id}-t`}>Registrar la compra</h2>
        <p>El ítem queda Comprado, se descartan las otras cotizaciones y se suma a una orden.</p>
      </div>
      <div className="modal__cuerpo">
        <dl className="resumen-modal">
          <dt>Ítem</dt><dd>{item.detalle} × {item.cantidad}</dd>
          <dt>Total</dt><dd className="num">{item.monedaTotal} {NF.format(item.precioTotal)}</dd>
          {elegida && (<><dt>Proveedor</dt><dd>{elegida.proveedor}</dd><dt>Cotización</dt><dd>válida hasta {fmtDM(elegida.fechaValidez)}</dd></>)}
          {aprobaron && (<><dt>Aprobó</dt><dd>{aprobaron}</dd></>)}
        </dl>
        {!elegida && (
          <div className="campo">
            <label htmlFor={`${id}-p`}>Proveedor</label>
            <SelectorProveedor id={`${id}-p`} sugeridos={sugeridos} otros={otros} categoria={item.categoriaNombre}
              value={proveedorId} onChange={(x) => { setProveedorId(x); setErrorCampo(''); }}
              aria-invalid={errorCampo ? true : undefined} aria-describedby={errorCampo ? `${id}-e` : undefined} />
            <span className="campo__ayuda">El precio se fijó a mano: indicá a quién le comprás.</span>
            {errorCampo && <span className="campo__error" id={`${id}-e`}>{errorCampo}</span>}
          </div>
        )}
        <Aviso error={errorServidor} />
      </div>
      <div className="modal__pie">
        <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Volver</button>
        <button type="button" className="btn btn--acento" disabled={ocupado} aria-busy={ocupado || undefined} onClick={confirmar}>
          {ocupado ? <><span className="girador" />Registrando…</> : 'Confirmar compra'}
        </button>
      </div>
    </>
  );
}

export function ComprarModal({ abierto, ...resto }) {
  const ref = useDialogo(abierto, resto.onCerrar);
  return <dialog ref={ref} className="modal">{abierto && <CuerpoComprar {...resto} />}</dialog>;
}

/* ---------- Rechazar el ítem ---------- */
function CuerpoRechazar({ item, onCerrar, onConfirmar }) {
  const id = useId();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [errorServidor, setErrorServidor] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (!motivo.trim()) {
      setError('Escribí el motivo: el solicitante lo va a ver.');
      return;
    }
    setOcupado(true);
    setErrorServidor(null);
    const res = await onConfirmar(motivo.trim());
    setOcupado(false);
    if (!res.ok && !res.conflicto) setErrorServidor(explicarError(res.error));
  }

  return (
    <form onSubmit={enviar} noValidate>
      <div className="modal__cab">
        <h2>Rechazar el ítem</h2>
        <p>{item.solicitante ?? 'El solicitante'} va a ver el motivo en su solicitud. No se puede deshacer.</p>
      </div>
      <div className="modal__cuerpo">
        <div className="coti__chips">
          {MOTIVOS_RAPIDOS.map((m) => (
            <button key={m} type="button" className="btn btn--secundario btn--chico"
              onClick={() => { setMotivo(`${m}. `); setError(''); }}>{m}</button>
          ))}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-m`}>Motivo</label>
          <textarea id={`${id}-m`} className="textarea" maxLength={1000} autoFocus value={motivo}
            placeholder="Contale al solicitante por qué no se compra"
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined}
            onChange={(e) => { setMotivo(e.target.value); setError(''); }} />
          {error && <span className="campo__error" id={`${id}-e`}>{error}</span>}
        </div>
        <Aviso error={errorServidor} />
      </div>
      <div className="modal__pie">
        <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Volver</button>
        <button type="submit" className="btn btn--peligro-lleno" disabled={ocupado} aria-busy={ocupado || undefined}>
          {ocupado ? <><span className="girador" />Rechazando…</> : 'Rechazar ítem'}
        </button>
      </div>
    </form>
  );
}

export function RechazarModal({ abierto, ...resto }) {
  const ref = useDialogo(abierto, resto.onCerrar);
  return <dialog ref={ref} className="modal">{abierto && <CuerpoRechazar {...resto} />}</dialog>;
}

/* ---------- Cambiar el precio con pasos ya aprobados ---------- */
export function ReinicioModal({ abierto, texto, onCerrar, onConfirmar }) {
  const ref = useDialogo(abierto, onCerrar);
  return (
    <dialog ref={ref} className="modal">
      {abierto && (
        <>
          <div className="modal__cab"><h2>¿Cambiar el precio?</h2></div>
          <div className="modal__cuerpo">
            <div className="aviso">
              <Icon name="aviso" />
              <div className="aviso__cuerpo">
                <strong>La aprobación vuelve a empezar</strong>
                {texto} Las aprobaciones que ya se dieron se pierden y la cadena se vuelve a armar con el monto nuevo.
              </div>
            </div>
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Volver</button>
            <button type="button" className="btn btn--primario" onClick={onConfirmar}>Sí, cambiar el precio</button>
          </div>
        </>
      )}
    </dialog>
  );
}
