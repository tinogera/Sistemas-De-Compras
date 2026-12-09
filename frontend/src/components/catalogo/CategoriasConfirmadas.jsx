import Resaltado from './Resaltado';
import { proveedoresDe } from '../../utils/catalogo';
import { cx, fmtF } from '../../utils/formato';

const tipoCorto = (t) => (t === 'PRODUCTO' ? 'PROD' : 'SERV');
const SEGMENTOS = [['', 'Todas'], ['PRODUCTO', 'Productos'], ['SERVICIO', 'Servicios']];

/** Tabla de categorías CONOCIDAS con buscador, filtro por tipo y "Unificar en…". */
export function CategoriasConfirmadas({ categorias, proveedores, buscar, onBuscar, tipo, onTipo, flashId, onUnificar }) {
  return (
    <section className="panel">
      <div className="lista__barra">
        <div className="buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></svg>
          <input className="input" type="search" placeholder="Buscar categoría" aria-label="Buscar categoría"
            value={buscar} onChange={(e) => onBuscar(e.target.value)} />
        </div>
        <div className="segmentos" role="group" aria-label="Tipo">
          {SEGMENTOS.map(([k, t]) => (
            <button key={k || 'todas'} type="button" aria-pressed={tipo === k} onClick={() => onTipo(k)}>{t}</button>
          ))}
        </div>
      </div>
      <table className="tabla">
        <thead>
          <tr>
            <th scope="col">Categoría</th>
            <th scope="col">Tipo</th>
            <th scope="col" className="der" data-c="sec">Proveedores</th>
            <th scope="col" className="der" data-c="sec">Ítems pedidos</th>
            <th scope="col"><span className="sr">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          {categorias.length ? categorias.map((c) => (
            <tr key={c.id} className={cx(flashId === c.id && 'is-flash')}>
              <td><b style={{ fontWeight: 600 }}><Resaltado texto={c.nombre} q={buscar.trim()} /></b></td>
              <td><span className="tipo">{tipoCorto(c.tipo)}</span></td>
              <td className="der num" data-c="sec">{proveedoresDe(proveedores, c.id).length}</td>
              <td className="der num" data-c="sec">{c.items ?? '—'}</td>
              <td className="celda-accion">
                <button type="button" className="btn btn--fantasma btn--chico" onClick={() => onUnificar(c)}>Unificar en…</button>
              </td>
            </tr>
          )) : (
            <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--apagado)', padding: 28 }}>Ninguna categoría con ese nombre.</td></tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

/** Historial plegado de categorías UNIFICADAS: origen tachado → destino. */
export function CategoriasUnificadas({ unificadas, categorias }) {
  if (!unificadas.length) return null;
  return (
    <details className="unificadas">
      <summary>Unificadas ({unificadas.length}) · historial</summary>
      <section className="panel" style={{ marginTop: 8 }}>
        <table className="tabla">
          <tbody>
            {unificadas.map((c) => (
              <tr key={c.id} className="is-unificada">
                <td>
                  <span className="flecha-unif">
                    <s>{c.nombre}</s><span aria-hidden="true">→</span>
                    <b style={{ color: 'var(--texto)', fontWeight: 600 }}>{categorias.find((x) => x.id === c.unificadaEn)?.nombre ?? 'otra categoría'}</b>
                  </span>
                </td>
                <td><span className="tipo">{tipoCorto(c.tipo)}</span></td>
                <td className="der num" data-c="sec">{c.items != null ? `${c.items} ítems viejos la siguen mostrando` : 'Los ítems viejos la siguen mostrando'}</td>
                <td className="der" style={{ fontSize: 12, color: 'var(--tenue)' }}>{c.cuando ? fmtF(c.cuando) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </details>
  );
}
