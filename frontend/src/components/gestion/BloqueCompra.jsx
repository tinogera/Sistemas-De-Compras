import { useId, useState } from 'react';
import { Link } from 'react-router';
import Icon from '../ordenes/Icon';
import { NF, motivoSinCompra, parseNum, vigente } from '../../utils/gestion';

/**
 * "3 · Compra" antes de comprar: botón "Registrar la compra" habilitado solo con la cadena APROBADA y precio total;
 * si no, deshabilitado con el motivo escrito abajo.
 */
export function BloqueComprar({ item, cadena, esMio, conflicto, elegida, ahora, onComprar }) {
  const sinPermiso = !esMio || conflicto;
  const motivo = motivoSinCompra(item, cadena, esMio);
  const venceElegida = elegida && !vigente(elegida, ahora);
  const listo = item.precioTotal != null && item.estadoAprobacion === 'APROBADA' && !sinPermiso && !venceElegida;
  return (
    <div>
      <div className="sub">3 · Compra</div>
      {venceElegida && (
        <div className="aviso aviso--error" style={{ marginBottom: 10 }}>
          <Icon name="error" />
          <div className="aviso__cuerpo"><strong>La cotización elegida venció</strong>
            Cargá una nueva antes de comprar. <span className="codigo">COTIZACION_VENCIDA</span></div>
        </div>
      )}
      <button type="button" className="btn btn--acento btn--grande" disabled={!listo} aria-disabled={!listo || undefined} onClick={onComprar}>
        {!listo && <span style={{ display: 'inline-flex', width: 16, height: 16 }}><Icon name="candado" /></span>}
        Registrar la compra
      </button>
      <p className="comprar__motivo">
        <Icon name={motivo ? 'info' : 'check'} />
        {motivo || (
          <>Aprobado por todos. {elegida ? `Se compra a ${elegida.proveedor}.` : 'Vas a indicar el proveedor al confirmar.'}</>
        )}
      </p>
    </div>
  );
}

/**
 * Después de comprar: resultado + formulario "Corregir precio" y "Monto de envío" (PATCH compra, T10.8).
 * `onGuardar({ precioTotal?, montoEnvio? })` devuelve { ok, error? }.
 */
export function BloqueComprado({ item, proveedor, puedeCorregir, onGuardar }) {
  const [abierto, setAbierto] = useState(false);
  const [total, setTotal] = useState('');
  const [envio, setEnvio] = useState('');
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState('');
  const [guardando, setGuardando] = useState(false);
  const id = useId();

  function abrir() {
    setTotal(NF.format(item.precioTotal));
    setEnvio(item.montoEnvio != null ? NF.format(item.montoEnvio) : '');
    setErrores({});
    setErrorServidor('');
    setAbierto(true);
  }

  async function enviar(e) {
    e.preventDefault();
    const v = parseNum(total);
    const env = envio.trim() === '' ? null : parseNum(envio);
    const nuevos = {};
    if (!(v > 0)) nuevos.total = 'Tiene que ser mayor a cero.';
    if (env != null && !(env >= 0)) nuevos.envio = 'Escribí un monto válido (0 o más).';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    const datos = {};
    if (v !== item.precioTotal) datos.precioTotal = v;
    if (env !== item.montoEnvio && env != null) datos.montoEnvio = env;
    if (!Object.keys(datos).length) {
      setAbierto(false);
      return;
    }
    setGuardando(true);
    setErrorServidor('');
    const res = await onGuardar(datos);
    setGuardando(false);
    if (res.ok) setAbierto(false);
    else if (!res.conflicto) setErrorServidor(res.error?.mensaje ?? 'No pudimos guardar el cambio.');
  }

  return (
    <>
      <div>
        <div className="sub">3 · Compra</div>
        <div className="resultado resultado--ok">
          <strong>Comprado a {proveedor ?? 'el proveedor'}</strong>
          <span>
            {item.ordenNumero
              ? <>Se sumó a la orden <Link to="/ordenes" className="num">{item.ordenNumero}</Link>. </>
              : <>Se sumó a una orden (la ves en <Link to="/ordenes">Órdenes</Link>). </>}
            La marcás como Enviada desde Órdenes.
          </span>
        </div>
      </div>
      {puedeCorregir && (abierto ? (
        <form className="manual" onSubmit={enviar} noValidate>
          <div className="fila-campos">
            <div className="campo">
              <label htmlFor={`${id}-t`}>Precio total final</label>
              <input id={`${id}-t`} className="input input--num" inputMode="decimal" autoFocus value={total}
                aria-invalid={errores.total ? true : undefined} onChange={(e) => setTotal(e.target.value)} />
              {errores.total && <span className="campo__error">{errores.total}</span>}
            </div>
            <div className="campo">
              <label htmlFor={`${id}-e`}>Monto de envío</label>
              <input id={`${id}-e`} className="input input--num" inputMode="decimal" placeholder="0" value={envio}
                aria-invalid={errores.envio ? true : undefined} onChange={(e) => setEnvio(e.target.value)} />
              {errores.envio && <span className="campo__error">{errores.envio}</span>}
            </div>
          </div>
          <span className="campo__ayuda">En {item.monedaTotal}. El cambio queda en el historial con el valor anterior.</span>
          {errorServidor && <span className="campo__error" role="alert">{errorServidor}</span>}
          <div className="manual__acciones">
            <button type="button" className="btn btn--fantasma btn--chico" onClick={() => setAbierto(false)}>Cancelar</button>
            <button type="submit" className="btn btn--primario btn--chico" disabled={guardando}>
              {guardando ? <><span className="girador" />Guardando…</> : 'Guardar'}
            </button>
          </div>
        </form>
      ) : (
        <div className="enlaces"><button type="button" className="enlace" onClick={abrir}>Corregir precio o cargar envío</button></div>
      ))}
    </>
  );
}
