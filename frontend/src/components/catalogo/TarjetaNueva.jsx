import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../ordenes/Icon';
import { TIPOS, choca, otroTipoIgual, parecidas, proveedoresDe } from '../../utils/catalogo';
import { cx, hace } from '../../utils/formato';

const tipoCorto = (t) => (t === 'PRODUCTO' ? 'PROD' : 'SERV');
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Tarjeta de una categoría NUEVA por revisar: quién la escribió, dónde y cuándo.
 * Acción principal: "Unificar en X" si se parece a una conocida; si no, "Confirmar así".
 * onConfirmar(cat, nombre?) → { ok } | { ok:false, duplicado, error }
 * onUnificar(cat, destinoId?) abre el modal de unificar.
 */
export default function TarjetaNueva({ categoria: c, categorias, proveedores, ahora, ocupada, saliendo, onConfirmar, onUnificar }) {
  const [renombrando, setRenombrando] = useState(false);
  const [valor, setValor] = useState(c.nombre);
  const [error, setError] = useState(null); // { texto, chocaCon? , codigo? }

  const par = parecidas(c, categorias);
  const otro = !par.length && otroTipoIgual(c, categorias);

  async function enviarNombre(e) {
    e.preventDefault();
    const nombre = valor.trim().replace(/\s+/g, ' ');
    setValor(nombre);
    if (!nombre) return setError({ texto: 'Escribí el nombre.' });
    const existente = choca(c, nombre, categorias);
    if (existente) return setError({ texto: `Ya existe "${existente.nombre}".`, chocaCon: existente });
    const res = await onConfirmar(c, nombre);
    if (res.ok) return;
    if (res.duplicado) {
      // 409 DUPLICADO: el backend dice que ya existe una; si no sabemos cuál, se ofrece elegirla en el modal
      setError({ texto: 'Ya existe una categoría con ese nombre.', chocaCon: choca(c, nombre, categorias) ?? null, codigo: 'DUPLICADO · 409', sinDestino: true });
    } else {
      setError({ texto: res.error?.mensaje ?? 'No pudimos confirmarla. Probá de nuevo.' });
    }
  }

  return (
    <article className={cx('nueva', saliendo && 'is-saliendo')} aria-label={`Categoría nueva ${c.nombre}`}>
      <div className="nueva__cab">
        <div>
          <div className="nueva__nombre">{c.nombre}</div>
          <div className="nueva__origen">
            {c.por ? <>La escribió {c.por}</> : 'La escribió un solicitante'}
            {c.solicitudId != null && <> en <Link to={`/solicitudes/${c.solicitudId}`}>#{c.solicitudId}</Link></>}
            {c.creadaEn && <> · {hace(c.creadaEn, ahora)}</>}
            {c.items != null && <> · {plural(c.items, 'ítem', 'ítems')}</>}
          </div>
        </div>
        <span className="tipo">{tipoCorto(c.tipo)}</span>
      </div>

      {par.length > 0 && (
        <div className="parecida">
          <span>
            Se parece a <b>{par[0].nombre}</b>
            <small>{plural(proveedoresDe(proveedores, par[0].id).length, 'proveedor', 'proveedores')}{par[0].items != null && ` · ${par[0].items} ítems`}</small>
          </span>
          <button type="button" className="btn btn--primario btn--chico" disabled={ocupada} onClick={() => onUnificar(c, par[0].id)}>
            Unificar en {par[0].nombre}
          </button>
        </div>
      )}
      {otro && (
        <p className="nota-tipo">Existe "{otro.nombre}" pero es de {TIPOS[otro.tipo]}: no se pueden unificar categorías de distinto tipo.</p>
      )}

      {renombrando ? (
        <form className="renombrar" noValidate onSubmit={enviarNombre}>
          <label className="campo__titulo" htmlFor={`ren-${c.id}`}>Confirmar con otro nombre</label>
          <div className="renombrar__fila">
            <input id={`ren-${c.id}`} className="input" maxLength={140} value={valor} autoFocus
              aria-invalid={error ? true : undefined} aria-describedby={error ? `ren-e-${c.id}` : undefined}
              onChange={(e) => { setValor(e.target.value); setError(null); }}
              onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn--fantasma" onClick={() => { setRenombrando(false); setError(null); setValor(c.nombre); }}>Cancelar</button>
            <button type="submit" className="btn btn--primario" disabled={ocupada}>Confirmar</button>
          </div>
          {error ? (
            <span className="campo__error" id={`ren-e-${c.id}`}>
              <Icon name="error" />
              <span>
                {error.texto}{' '}
                {(error.chocaCon || error.sinDestino) && (
                  <button type="button" className="enlace" onClick={() => onUnificar(c, error.chocaCon?.id)}>
                    {error.chocaCon ? `Unificar en ${error.chocaCon.nombre}` : 'Unificar en otra…'}
                  </button>
                )}{' '}
                {error.codigo && <span className="codigo">{error.codigo}</span>}
              </span>
            </span>
          ) : (
            <span className="campo__ayuda">Corregí tildes o mayúsculas. Si ya existe, te ofrecemos unificar.</span>
          )}
        </form>
      ) : (
        <div className="nueva__acciones">
          <button type="button" className={cx('btn', par.length ? 'btn--secundario' : 'btn--primario', 'btn--chico')}
            disabled={ocupada} onClick={() => onConfirmar(c)}>
            {ocupada ? <><span className="girador" />Confirmando…</> : 'Confirmar así'}
          </button>
          <button type="button" className="btn btn--secundario btn--chico" disabled={ocupada} onClick={() => setRenombrando(true)}>Confirmar con otro nombre</button>
          <button type="button" className="enlace" disabled={ocupada} onClick={() => onUnificar(c)}>Unificar en otra…</button>
        </div>
      )}
    </article>
  );
}
