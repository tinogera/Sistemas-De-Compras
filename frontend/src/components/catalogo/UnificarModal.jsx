import { useEffect, useRef, useState } from 'react';
import { useDialogo } from '../../hooks/useDialogo';
import Icon from '../ordenes/Icon';
import { TIPOS, norm, parecidas, proveedoresDe, vigentes } from '../../utils/catalogo';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Modal de unificar: origen tachado → destino. Solo ofrece categorías CONOCIDAS del mismo tipo (las parecidas primero).
 * Explica qué pasa con proveedores e ítems y que no se puede deshacer.
 * `origen` null = cerrado. onConfirmar(origen, destino) → { ok } | { ok:false, error }
 */
export default function UnificarModal({ origen, destinoInicialId, categorias, proveedores, onCerrar, onConfirmar }) {
  const ref = useDialogo(Boolean(origen), onCerrar);
  const [destinoId, setDestinoId] = useState(null);
  const [busca, setBusca] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const busqueda = useRef(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se reinicia al abrir con otra categoría
    setDestinoId(destinoInicialId ?? null);
    setBusca('');
    setEnviando(false);
    setError(null);
  }, [origen?.id, destinoInicialId]);

  const o = origen;
  const d = o && categorias.find((c) => c.id === destinoId);
  const sug = o ? parecidas(o, categorias).map((x) => x.id) : [];
  const ops = o
    ? vigentes(categorias, o.tipo)
      .filter((c) => c.id !== o.id && c.estado === 'CONOCIDA' && (!busca || norm(c.nombre).includes(norm(busca))))
      .sort((a, b) => (sug.includes(b.id) - sug.includes(a.id)) || a.nombre.localeCompare(b.nombre, 'es'))
    : [];
  const provO = o ? proveedoresDe(proveedores, o.id) : [];
  const yaTienen = d ? provO.filter((p) => p.categoriaIds.includes(d.id)).length : 0;

  async function confirmar() {
    setEnviando(true);
    setError(null);
    const res = await onConfirmar(o, d);
    setEnviando(false);
    if (!res.ok) setError(res.error);
  }

  return (
    <dialog ref={ref} className="modal modal--ancho" aria-labelledby="mu-titulo">
      {o && (
        <>
          <div className="modal__cab"><h2 id="mu-titulo">Unificar categoría</h2></div>
          <div className="modal__cuerpo">
            <div className="unif">
              <div className="unif__caja unif__caja--origen">
                <div className="unif__et">DEJA DE USARSE</div>
                <div className="unif__nombre">{o.nombre}</div>
                <div className="unif__dato">
                  {TIPOS[o.tipo]} · {plural(provO.length, 'prov.', 'prov.')}{o.items != null && ` · ${plural(o.items, 'ítem', 'ítems')}`}
                </div>
              </div>
              <div className="unif__flecha" aria-hidden="true">→</div>
              <div className={`unif__caja ${d ? 'unif__caja--destino' : ''}`}>
                <div className="unif__et">QUEDA</div>
                <div className="unif__nombre">{d ? d.nombre : <span style={{ color: 'var(--tenue)', fontWeight: 500 }}>Elegí abajo</span>}</div>
                {d && <div className="unif__dato">{proveedoresDe(proveedores, d.id).length} prov.{d.items != null && ` · ${d.items} ítems`}</div>}
              </div>
            </div>

            <div className="campo">
              <label htmlFor="mu-busca">
                Categoría que queda <span style={{ fontWeight: 400, color: 'var(--tenue)' }}>(solo {TIPOS[o.tipo].toLowerCase()}s confirmadas)</span>
              </label>
              <input ref={busqueda} id="mu-busca" className="input" type="search" placeholder="Buscar…" autoComplete="off"
                value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>

            <ul className="destinos" role="listbox" aria-label="Categoría que queda">
              {ops.length ? ops.map((c) => (
                <li
                  key={c.id}
                  className="destino"
                  role="option"
                  tabIndex={0}
                  aria-selected={d?.id === c.id}
                  onClick={() => setDestinoId(c.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDestinoId(c.id); } }}
                >
                  <span>{c.nombre} {sug.includes(c.id) && <span className="chip-sug">PARECIDA</span>}</span>
                  <small>{proveedoresDe(proveedores, c.id).length} prov.{c.items != null && ` · ${c.items} ítems`}</small>
                </li>
              )) : <li style={{ color: 'var(--apagado)', fontSize: 13, padding: 8 }}>No hay otra con ese nombre.</li>}
            </ul>

            {d && (
              <div className="consecuencia" style={{ '--c': 'var(--info)' }}>
                <strong>Qué pasa</strong>
                <ul className="pasa">
                  <li>
                    {provO.length
                      ? <><b>{plural(provO.length, 'proveedor pasa', 'proveedores pasan')}</b> a {d.nombre}{yaTienen ? ` (${yaTienen} ya la tenía${yaTienen === 1 ? '' : 'n'})` : ''}.</>
                      : 'No tiene proveedores para mover.'}
                  </li>
                  <li>
                    {o.items == null
                      ? <>Los <b>ítems</b> ya pedidos siguen</>
                      : o.items === 1 ? <>El <b>ítem</b> ya pedido sigue</> : <>Los <b>{o.items} ítems</b> ya pedidos siguen</>}
                    {' '}mostrando "{o.nombre}": no se reescribe el pasado.
                  </li>
                  <li>"{o.nombre}" desaparece de las búsquedas y del autocompletado.</li>
                  <li><b>No se puede deshacer.</b></li>
                </ul>
              </div>
            )}

            {error && (
              <div className="aviso aviso--error" role="alert">
                <Icon name="error" />
                <div className="aviso__cuerpo">
                  <strong>No pudimos unificarla</strong>
                  {error.mensaje ?? error.message ?? 'Probá de nuevo en un momento.'}
                </div>
              </div>
            )}
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="btn btn--primario" disabled={!d || enviando} onClick={confirmar}>
              {enviando ? <><span className="girador" />Unificando…</> : d ? `Unificar en ${d.nombre}` : 'Unificar'}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
