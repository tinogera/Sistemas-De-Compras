import EstadoVacio from '../ordenes/EstadoVacio';
import Paginacion from '../ordenes/Paginacion';
import Resaltado from './Resaltado';
import { ORDEN_TIPOS, TIPOS, vigentes } from '../../utils/catalogo';
import { cx } from '../../utils/formato';

function Fila({ p, categorias, q, seleccionado, flash, nuevo, onAbrir }) {
  const cs = p.categoriaIds.map((id) => categorias.find((c) => c.id === id)).filter(Boolean);
  return (
    <li
      className={cx('fila', 'fila-p', !p.activo && 'is-inactivo', flash && 'is-flash')}
      tabIndex={0}
      aria-current={seleccionado ? 'true' : undefined}
      aria-label={`${p.razonSocial}${p.activo ? '' : ', dado de baja'}. Editar`}
      onClick={() => onAbrir(p)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAbrir(p); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          (e.key === 'ArrowDown' ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling)?.focus();
        }
      }}
    >
      <span className="inicial" aria-hidden="true">{p.razonSocial[0]}</span>
      <span style={{ minWidth: 0 }}>
        <span className="fila__nombre">
          <Resaltado texto={p.razonSocial} q={q} />
          {nuevo && <> <span className="badge badge--nueva">Nuevo</span></>}
        </span>
        <span className="fila__sub">
          {p.cuit ? <span className="fila__cuit">{p.cuit}</span> : <span style={{ color: 'var(--tenue)' }}>Sin CUIT</span>}
          {!p.activo && <span className="estado-off">Dado de baja</span>}
        </span>
      </span>
      <span className="cats">
        {cs.slice(0, 2).map((c) => <span key={c.id} className={cx('cat', c.estado === 'NUEVA' && 'cat--nueva')}>{c.nombre}</span>)}
        {cs.length > 2 && <span className="cat cat--mas">+{cs.length - 2}</span>}
      </span>
      <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
    </li>
  );
}

function Esqueleto() {
  return (
    <ul className="filas" aria-busy="true">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i} className="fila fila-p" style={{ cursor: 'default' }}>
          <span className="esq" style={{ width: 36, height: 36, borderRadius: 6 }} />
          <span><span className="esq" style={{ width: 170 }} /><span className="esq" style={{ width: 110, marginTop: 6, height: 10 }} /></span>
          <span className="esq" style={{ width: 140 }} />
          <span />
        </li>
      ))}
    </ul>
  );
}

/**
 * Panel izquierdo del patrón lista + formulario: buscador, filtros y filas.
 * `proveedores` ya viene filtrado por el backend (q, activo, página); el filtro de categoría se aplica acá.
 */
export default function ProveedorLista({
  proveedores, total, paginas, pagina, estado, error, categorias,
  buscar, onBuscar, categoriaId, onCategoria, mostrarBajas, onMostrarBajas,
  seleccionId, flashId, nuevos, onAbrir, onCrearDesdeBusqueda, onLimpiar, onReintentar, onPagina,
}) {
  const visibles = categoriaId ? proveedores.filter((p) => p.categoriaIds.includes(Number(categoriaId))) : proveedores;
  const q = buscar.trim();

  let cuerpo;
  if (estado === 'cargando') cuerpo = <Esqueleto />;
  else if (estado === 'error') {
    cuerpo = (
      <EstadoVacio icono="error" variante="error" titulo="No pudimos cargar los proveedores"
        texto="Revisá tu conexión e intentá de nuevo."
        codigo={error ? [error.codigo, error.status || null].filter(Boolean).join(' · ') : undefined}>
        <button className="btn btn--primario" type="button" onClick={onReintentar}>Reintentar</button>
      </EstadoVacio>
    );
  } else if (!visibles.length) {
    cuerpo = (
      <EstadoVacio icono="lupa" titulo="No hay proveedores con esos filtros" texto={q ? '¿Es nuevo? Dalo de alta.' : 'Probá con otra categoría.'}>
        {q && <button className="btn btn--primario" type="button" onClick={onCrearDesdeBusqueda}>+ Crear "{q}"</button>}
        <button className="btn btn--secundario" type="button" onClick={onLimpiar}>Quitar filtros</button>
      </EstadoVacio>
    );
  } else {
    cuerpo = (
      <>
        <ul className="filas">
          {[...visibles].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es')).map((p) => (
            <Fila key={p.id} p={p} categorias={categorias} q={q} seleccionado={seleccionId === p.id}
              flash={flashId === p.id} nuevo={nuevos.has(p.id)} onAbrir={onAbrir} />
          ))}
        </ul>
        {paginas > 1 && <Paginacion pagina={pagina} total={total} porPagina={Math.ceil(total / paginas)} onCambiar={onPagina} unidad="proveedores" />}
      </>
    );
  }

  return (
    <section className="panel" aria-label="Lista de proveedores">
      <div className="lista__barra">
        <div className="buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></svg>
          <input className="input" type="search" placeholder="Razón social o CUIT" aria-label="Buscar proveedor"
            value={buscar} onChange={(e) => onBuscar(e.target.value)} />
        </div>
        <span className="lista__total" aria-live="polite">{estado === 'ok' ? `${visibles.length} de ${total}` : ''}</span>
      </div>
      <div className="filtros-lista">
        <select className="select f-sel" aria-label="Categoría" value={categoriaId} onChange={(e) => onCategoria(e.target.value)}>
          <option value="">Todas las categorías</option>
          {ORDEN_TIPOS.map((t) => (
            <optgroup key={t} label={TIPOS[t]}>
              {vigentes(categorias, t).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </optgroup>
          ))}
        </select>
        <label className="check-inact">
          <input type="checkbox" checked={mostrarBajas} onChange={(e) => onMostrarBajas(e.target.checked)} /> Mostrar dados de baja
        </label>
      </div>
      {cuerpo}
    </section>
  );
}
