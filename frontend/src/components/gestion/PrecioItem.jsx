import { useId, useState } from 'react';
import PreciosLadoALado from './PreciosLadoALado';
import { NF, parseNum, vigente } from '../../utils/gestion';

/**
 * Bloque "1 · Precio" del lateral: estimado vs. total, y (si se puede editar) fijar a mano / cambiar / quitar.
 * `onFijar(total, moneda)` y `onQuitar()` los resuelve la pantalla (ahí vive la confirmación de "reinicia la aprobación").
 */
export default function PrecioItem({ item, elegida, editable, ahora, onFijar, onQuitar }) {
  const [abierto, setAbierto] = useState(false);
  const [moneda, setMoneda] = useState(item.monedaTotal ?? item.monedaEstimada ?? 'ARS');
  const [valor, setValor] = useState('');
  const [error, setError] = useState('');
  const id = useId();

  const aMano = item.precioTotal != null && !elegida;
  const hayVigente = item.cotizaciones.some((c) => vigente(c, ahora) && c.estado !== 'DESCARTADA');

  function abrir() {
    setMoneda(item.monedaTotal ?? item.monedaEstimada ?? 'ARS');
    setValor(aMano ? NF.format(item.precioTotal) : '');
    setError('');
    setAbierto(true);
  }

  function enviar(e) {
    e.preventDefault();
    const v = parseNum(valor);
    if (!(v > 0)) {
      setError('Escribí un precio mayor a cero.');
      return;
    }
    setAbierto(false);
    onFijar(v, moneda);
  }

  return (
    <>
      <div>
        <div className="sub">1 · Precio</div>
        <PreciosLadoALado item={item} elegida={elegida} />
        {item.montoEnvio != null && (
          <div className="campo__ayuda" style={{ marginTop: 8 }}>Envío: <span className="num">{item.monedaTotal} {NF.format(item.montoEnvio)}</span></div>
        )}
      </div>

      {editable && item.precioTotal == null && !abierto && (
        <p style={{ fontSize: 13, color: 'var(--apagado)' }}>
          {hayVigente ? <>Tocá <b style={{ color: 'var(--texto-2)' }}>Elegir</b> en una cotización vigente</> : 'Cargá una cotización'} o fijalo a mano.
          {' '}Con el precio se arma la cadena de aprobación.
        </p>
      )}

      {editable && (abierto ? (
        <form className="manual" onSubmit={enviar} noValidate>
          <div className="campo">
            <label htmlFor={id}>Precio total a mano</label>
            <div className="monto-campo">
              <select className="select" aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
                <option>ARS</option><option>USD</option>
              </select>
              <input id={id} className="input input--num" inputMode="decimal" placeholder="0,00" autoFocus value={valor}
                aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined}
                onChange={(e) => { setValor(e.target.value); setError(''); }} />
            </div>
            {error && <span className="campo__error" id={`${id}-e`}>{error}</span>}
            <span className="campo__ayuda">
              Para cuando no hay cotización formal (ej: precio de lista). Después vas a tener que indicar el proveedor al comprar.
            </span>
          </div>
          <div className="manual__acciones">
            <button type="button" className="btn btn--fantasma btn--chico" onClick={() => setAbierto(false)}>Cancelar</button>
            <button type="submit" className="btn btn--primario btn--chico">Fijar precio</button>
          </div>
        </form>
      ) : (
        <div className="enlaces">
          <button type="button" className="enlace" onClick={abrir}>{aMano ? 'Cambiar el precio' : 'Fijar a mano'}</button>
          {item.precioTotal != null && <button type="button" className="enlace" onClick={onQuitar}>Quitar el precio</button>}
        </div>
      ))}
    </>
  );
}
