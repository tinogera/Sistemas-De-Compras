import { useId, useState } from 'react';
import { limpiar, mascaraCuit } from '../../utils/catalogo';

/**
 * Alta rápida de proveedor dentro del modal de cotización: razón social, CUIT opcional con formato y email.
 * Queda asociado a la categoría del ítem (lo hace `onCrear`). Un CUIT repetido (409) se marca en su campo.
 */
export default function AltaRapidaProveedor({ categoria, onCrear, onCancelar }) {
  const [razon, setRazon] = useState('');
  const [cuit, setCuit] = useState('');
  const [mail, setMail] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const id = useId();

  async function crear() {
    const nuevos = {};
    if (!limpiar(razon)) nuevos.razon = 'Escribí la razón social.';
    if (cuit && !/^\d{2}-\d{8}-\d$/.test(cuit)) nuevos.cuit = 'Formato: 30-12345678-9';
    if (mail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim())) nuevos.mail = 'Ese email no parece válido.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    const res = await onCrear({ razonSocial: limpiar(razon), cuit: cuit.trim(), email: mail.trim() });
    setGuardando(false);
    if (res.ok) return;
    if (res.error?.status === 409) setErrores({ cuit: res.error.mensaje ?? 'Ya hay un proveedor con ese CUIT.' });
    else setErrores({ general: res.error?.mensaje ?? 'No pudimos crear el proveedor.' });
  }

  const campo = (clave) => ({
    'aria-invalid': errores[clave] ? true : undefined,
    'aria-describedby': errores[clave] ? `${id}-${clave}` : undefined,
  });

  return (
    <div className="alta-rapida">
      <div className="alta-rapida__cab">
        Proveedor nuevo
        <button type="button" className="btn btn--fantasma btn--chico" onClick={onCancelar}>Cancelar</button>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-r`}>Razón social</label>
        <input id={`${id}-r`} className="input" placeholder="Ej: Infocentro SRL" autoFocus value={razon}
          onChange={(e) => setRazon(e.target.value)} {...campo('razon')} />
        {errores.razon && <span className="campo__error" id={`${id}-razon`}>{errores.razon}</span>}
      </div>
      <div className="fila-campos">
        <div className="campo">
          <label htmlFor={`${id}-c`}>CUIT <span className="campo__opc">(opcional)</span></label>
          <input id={`${id}-c`} className="input num" placeholder="30-12345678-9" inputMode="numeric" value={cuit}
            onChange={(e) => setCuit(mascaraCuit(e.target.value))} {...campo('cuit')} />
          {errores.cuit && <span className="campo__error" id={`${id}-cuit`}>{errores.cuit}</span>}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-m`}>Email <span className="campo__opc">(opcional)</span></label>
          <input id={`${id}-m`} className="input" type="email" placeholder="ventas@proveedor.com" value={mail}
            onChange={(e) => setMail(e.target.value)} {...campo('mail')} />
          {errores.mail && <span className="campo__error" id={`${id}-mail`}>{errores.mail}</span>}
        </div>
      </div>
      <span className="campo__ayuda">Queda asociado a <b>{categoria}</b>. El resto de los datos se completa después en Catálogo.</span>
      {errores.general && <span className="campo__error" role="alert">{errores.general}</span>}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn--primario btn--chico" disabled={guardando} onClick={crear}>
          {guardando ? <><span className="girador" />Creando…</> : 'Crear y usar'}
        </button>
      </div>
    </div>
  );
}
