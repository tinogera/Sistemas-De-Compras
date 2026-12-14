import { useId, useRef, useState } from 'react';
import Icon from '../ordenes/Icon';
import AltaRapidaProveedor from './AltaRapidaProveedor';
import SelectorProveedor from './SelectorProveedor';
import { useDialogo } from '../../hooks/useDialogo';
import { NF, aISO, explicarError, hoy, parseNum, redondear, sumarDias, tamanioLegible } from '../../utils/gestion';

function Formulario({ item, sugeridos, otros, inicial, onCerrar, onGuardar, onAltaRapida }) {
  const id = useId();
  const minimo = aISO(hoy());
  const [proveedorId, setProveedorId] = useState(inicial?.proveedorId ? String(inicial.proveedorId) : '');
  const [altaAbierta, setAltaAbierta] = useState(Boolean(inicial?.altaNueva));
  const [moneda, setMoneda] = useState(item.monedaEstimada ?? 'ARS');
  const [unitario, setUnitario] = useState('');
  const [valida, setValida] = useState(aISO(sumarDias(hoy(), 7)));
  const [entrega, setEntrega] = useState('');
  const [obs, setObs] = useState('');
  const [archivo, setArchivo] = useState(null);
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const refs = useRef({});

  const v = parseNum(unitario);
  const total = v > 0 ? `${moneda} ${NF.format(redondear(v * item.cantidad))}` : '—';

  const quitarError = (campo) => setErrores((e) => ({ ...e, [campo]: undefined }));
  const aria = (campo) => ({
    'aria-invalid': errores[campo] ? true : undefined,
    'aria-describedby': errores[campo] ? `${id}-${campo}` : undefined,
    // eslint-disable-next-line react-hooks/refs -- callback ref: solo se ejecuta al montar el campo, no durante el render
    ref: (el) => { refs.current[campo] = el; },
  });
  const error = (campo) => errores[campo] && <span className="campo__error" id={`${id}-${campo}`}>{errores[campo]}</span>;

  async function enviar(e) {
    e.preventDefault();
    const nuevos = {};
    if (!proveedorId) nuevos.proveedor = 'Elegí el proveedor.';
    if (!(v > 0)) nuevos.unitario = 'El precio unitario tiene que ser mayor a cero.';
    if (!valida) nuevos.valida = 'Indicá hasta cuándo vale.';
    else if (valida < minimo) nuevos.valida = 'La cotización no puede estar vencida: revisá la fecha de validez.';
    if (entrega && entrega < minimo) nuevos.entrega = 'La entrega no puede ser en el pasado.';
    setErrores(nuevos);
    const primero = ['proveedor', 'unitario', 'valida', 'entrega'].find((k) => nuevos[k]);
    if (primero) {
      refs.current[primero]?.focus();
      return;
    }

    setGuardando(true);
    setErrorServidor(null);
    const res = await onGuardar({
      proveedorId: Number(proveedorId),
      moneda,
      precioUnitario: redondear(v),
      fechaValidez: valida,
      ...(entrega ? { entregaEstimada: entrega } : {}),
      ...(obs.trim() ? { observaciones: obs.trim() } : {}),
    }, archivo);
    setGuardando(false);
    if (res.ok) return;
    const delServidor = {};
    for (const [campo, msg] of Object.entries(res.error?.campos ?? {})) {
      const clave = { proveedorId: 'proveedor', precioUnitario: 'unitario', fechaValidez: 'valida', entregaEstimada: 'entrega' }[campo];
      if (clave) delServidor[clave] = msg;
    }
    if (Object.keys(delServidor).length) setErrores(delServidor);
    else setErrorServidor(explicarError(res.error));
  }

  async function crearProveedor(datos) {
    const res = await onAltaRapida(datos);
    if (res.ok) {
      setProveedorId(String(res.proveedor.id));
      quitarError('proveedor');
      setAltaAbierta(false);
    }
    return res;
  }

  return (
    <form onSubmit={enviar} noValidate>
      <div className="modal__cab">
        <h2 id={`${id}-t`}>Cargar cotización</h2>
        <p>{item.detalle} · cantidad <b className="num">{item.cantidad}</b>. El total se calcula solo.</p>
      </div>
      <div className="modal__cuerpo">
        {errorServidor && (
          <div className="aviso aviso--error" role="alert">
            <Icon name="error" />
            <div className="aviso__cuerpo"><strong>{errorServidor.titulo}</strong>{errorServidor.texto}{' '}
              {errorServidor.codigo && <span className="codigo">{errorServidor.codigo}</span>}</div>
          </div>
        )}

        <div className="campo">
          <label htmlFor={`${id}-p`}>Proveedor</label>
          <SelectorProveedor id={`${id}-p`} sugeridos={sugeridos} otros={otros} categoria={item.categoriaNombre}
            value={proveedorId} onChange={(x) => { setProveedorId(x); quitarError('proveedor'); }} {...aria('proveedor')} />
          {error('proveedor')}
          <span className="campo__ayuda">
            Arriba los de la categoría <b>{item.categoriaNombre}</b>. ¿No está?{' '}
            <button type="button" className="enlace" onClick={() => setAltaAbierta(true)}>Dar de alta uno nuevo</button>
          </span>
        </div>

        {altaAbierta && (
          <AltaRapidaProveedor categoria={item.categoriaNombre} onCrear={crearProveedor} onCancelar={() => setAltaAbierta(false)} />
        )}

        <div className="fila-campos">
          <div className="campo">
            <label htmlFor={`${id}-u`}>Precio unitario</label>
            <div className="monto-campo">
              <select className="select" aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
                <option>ARS</option><option>USD</option>
              </select>
              <input id={`${id}-u`} className="input input--num" inputMode="decimal" placeholder="0,00" value={unitario}
                onChange={(e) => { setUnitario(e.target.value); quitarError('unitario'); }} {...aria('unitario')} />
            </div>
            {error('unitario')}
          </div>
          <div className="campo">
            <span className="campo__titulo">Total (× {item.cantidad})</span>
            <div className="total-vivo"><span>se guarda así</span><b>{total}</b></div>
          </div>
        </div>

        <div className="fila-campos">
          <div className="campo">
            <label htmlFor={`${id}-v`}>Válida hasta</label>
            <input id={`${id}-v`} className="input num" type="date" min={minimo} value={valida}
              onChange={(e) => { setValida(e.target.value); quitarError('valida'); }} {...aria('valida')} />
            {error('valida')}
          </div>
          <div className="campo">
            <label htmlFor={`${id}-e`}>Entrega estimada <span className="campo__opc">(opcional)</span></label>
            <input id={`${id}-e`} className="input num" type="date" min={minimo} value={entrega}
              onChange={(e) => { setEntrega(e.target.value); quitarError('entrega'); }} {...aria('entrega')} />
            {error('entrega')}
          </div>
        </div>

        <div className="campo">
          <label htmlFor={`${id}-o`}>Observaciones <span className="campo__opc">(opcional)</span></label>
          <textarea id={`${id}-o`} className="textarea" maxLength={2000} value={obs} onChange={(e) => setObs(e.target.value)}
            placeholder="Ej: incluye envío, garantía 3 años, precio con IVA" />
        </div>

        <label className="subida">
          <Icon name="clip" />
          <span>
            {archivo
              ? <><b style={{ color: 'var(--texto)' }}>{archivo.name}</b> · {tamanioLegible(archivo.size)}</>
              : <>Adjuntar presupuesto (PDF o imagen) <span className="campo__opc">· opcional</span></>}
          </span>
          <input type="file" accept=".pdf,image/*" onChange={(e) => setArchivo(e.target.files[0] ?? null)} />
        </label>
      </div>
      <div className="modal__pie">
        <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Cancelar</button>
        <button type="submit" className="btn btn--primario" disabled={guardando} aria-busy={guardando || undefined}>
          {guardando ? <><span className="girador" />Guardando…</> : 'Guardar cotización'}
        </button>
      </div>
    </form>
  );
}

/** Modal "Cargar cotización": proveedor (los de la categoría arriba), moneda + unitario con total en vivo, fechas y presupuesto. */
export default function ModalCotizacion({ abierto, ...resto }) {
  const ref = useDialogo(abierto, resto.onCerrar);
  return (
    <dialog ref={ref} className="modal">
      {abierto && <Formulario {...resto} />}
    </dialog>
  );
}
