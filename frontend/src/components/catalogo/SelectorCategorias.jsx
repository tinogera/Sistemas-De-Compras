import { useId, useRef, useState } from 'react';
import Resaltado from './Resaltado';
import { ORDEN_TIPOS, TIPOS, norm, vigentes } from '../../utils/catalogo';
import { cx } from '../../utils/formato';

/**
 * Selector múltiple con chips y autocompletado, agrupado por Producto / Servicio.
 * Ofrece las categorías vigentes (no UNIFICADAS) que todavía no están elegidas.
 * Teclado: ↑ ↓ mueven, Enter elige, Esc cierra, Retroceso en vacío quita la última.
 */
export default function SelectorCategorias({
  categorias, seleccion, invalido, deshabilitado, onAgregar, onQuitar, onQuitarUltima, onBlurCampo,
}) {
  const id = useId();
  const contenedor = useRef(null);
  const entrada = useRef(null);
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [idx, setIdx] = useState(0);

  const q = norm(texto);
  const ops = ORDEN_TIPOS.flatMap((t) =>
    vigentes(categorias, t)
      .filter((c) => !seleccion.includes(c.id) && (!q || norm(c.nombre).includes(q)))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  );
  const activa = Math.min(idx, Math.max(ops.length - 1, 0));
  const porId = (cid) => categorias.find((c) => c.id === cid);

  function elegir(cid) {
    onAgregar(cid);
    setTexto('');
    setIdx(0);
    entrada.current?.focus();
  }

  function alTeclear(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setIdx(Math.min(activa + 1, ops.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(Math.max(activa - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (abierto && ops[activa]) elegir(ops[activa].id); }
    else if (e.key === 'Backspace' && !texto && seleccion.length) onQuitarUltima();
    else if (e.key === 'Escape' && abierto) { e.preventDefault(); e.stopPropagation(); setAbierto(false); }
  }

  let grupo = '';
  return (
    <div
      ref={contenedor}
      onBlur={(e) => {
        if (contenedor.current?.contains(e.relatedTarget)) return;
        setAbierto(false);
        onBlurCampo?.();
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div className="multi" aria-invalid={invalido || undefined} onClick={() => entrada.current?.focus()}>
        {seleccion.map((cid) => {
          const c = porId(cid);
          return (
            <span key={cid} className={cx('cat', c?.estado === 'NUEVA' && 'cat--nueva')}>
              {c?.nombre ?? `Categoría #${cid}`}
              <button type="button" aria-label={`Quitar ${c?.nombre ?? cid}`} disabled={deshabilitado} onClick={() => onQuitar(cid)}>×</button>
            </span>
          );
        })}
        <input
          ref={entrada}
          role="combobox"
          aria-expanded={abierto}
          aria-controls={`${id}-ops`}
          aria-label="Categorías"
          aria-activedescendant={abierto && ops[activa] ? `${id}-op-${ops[activa].id}` : undefined}
          autoComplete="off"
          placeholder={seleccion.length ? 'Agregar otra…' : 'Buscá y elegí…'}
          value={texto}
          disabled={deshabilitado}
          onFocus={() => setAbierto(true)}
          onChange={(e) => { setTexto(e.target.value); setAbierto(true); setIdx(0); }}
          onKeyDown={alTeclear}
        />
      </div>

      {abierto && (
        <ul className="opciones" role="listbox" id={`${id}-ops`} aria-label="Categorías">
          {ops.length ? ops.map((c, i) => {
            const cabecera = c.tipo !== grupo;
            grupo = c.tipo;
            return (
              <li key={c.id} role="presentation" style={{ display: 'contents' }}>
                {cabecera && <div className="opciones__grupo">{TIPOS[c.tipo].toUpperCase()}</div>}
                <div
                  role="option"
                  id={`${id}-op-${c.id}`}
                  aria-selected={i === activa}
                  className="opciones__op"
                  onMouseDown={(e) => { e.preventDefault(); elegir(c.id); }}
                >
                  <span><Resaltado texto={c.nombre} q={texto} /></span>
                  {c.estado === 'NUEVA' && <small>nueva · sin revisar</small>}
                </div>
              </li>
            );
          }) : (
            <li className="opciones__vacio">No hay categorías con ese nombre. Se crean cuando alguien las pide.</li>
          )}
        </ul>
      )}
    </div>
  );
}
