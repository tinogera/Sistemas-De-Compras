import './aprobaciones.css'
import './TablaPaginada.css'

function paginasVisibles(actual, total) {
  const inicio = Math.max(0, Math.min(actual - 2, total - 5))
  return Array.from({ length: Math.min(5, total) }, (_, i) => inicio + i)
}

/**
 * Tabla con paginación del servidor (página base 0) y vista de tarjetas en celular.
 * columnas: [{ clave, titulo, alinear?: 'der', celda: (fila) => nodo, clase? }]  (clave → data-c para el diseño móvil)
 */
export default function TablaPaginada({
  columnas, filas, total, pagina, tamanio, onPagina, cargando, error, onReintentar,
  vacio, nota, onFila, etiquetaFila, claveFila, claseFila, idPanel, etiquetaPanel,
}) {
  const paginas = Math.max(1, Math.ceil(total / tamanio))
  const desde = pagina * tamanio

  function cuerpo() {
    if (cargando) {
      return (
        <>
          <table className="ap-tabla" aria-busy="true">
            <thead><tr>{columnas.map((c) => <th key={c.clave} scope="col" className={c.alinear === 'der' ? 'ap-der' : undefined}>{c.titulo}</th>)}</tr></thead>
            <tbody>
              {Array.from({ length: 5 }, (_, i) => (
                <tr key={i}>{columnas.map((c) => <td key={c.clave}><span className="ap-esq" style={{ width: '80%' }} /></td>)}</tr>
              ))}
            </tbody>
          </table>
          <span className="ap-sr" role="status">Cargando…</span>
        </>
      )
    }
    if (error) {
      return (
        <div className="ap-estado">
          <div className="ap-estado__icono ap-estado__icono--error"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg></div>
          <h3>{error.titulo ?? 'No pudimos cargar la lista'}</h3>
          <p>{error.mensaje ?? 'Puede ser un problema de conexión. Si sigue pasando, avisá a Sistemas.'}</p>
          <div className="ap-acciones"><button type="button" className="ap-btn ap-btn--secundario" onClick={onReintentar}>Reintentar</button></div>
          {error.codigo && <span className="ap-codigo">{error.codigo}{error.status ? ` · ${error.status}` : ''}</span>}
        </div>
      )
    }
    if (!filas.length) {
      return (
        <div className="ap-estado">
          <div className={`ap-estado__icono ${vacio?.tono ? `ap-estado__icono--${vacio.tono}` : ''}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{vacio?.icono}</svg>
          </div>
          <h3>{vacio?.titulo ?? 'No hay resultados'}</h3>
          {vacio?.texto && <p>{vacio.texto}</p>}
        </div>
      )
    }
    return (
      <>
        <table className="ap-tabla">
          <thead>
            <tr>
              {columnas.map((c) => (
                <th key={c.clave} scope="col" className={c.alinear === 'der' ? 'ap-der' : undefined}>
                  {c.titulo || <span className="ap-sr">Acción</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr
                key={claveFila(fila)} tabIndex={0} aria-label={etiquetaFila?.(fila)} className={claseFila?.(fila)}
                onClick={() => onFila?.(fila)}
                onKeyDown={(evento) => {
                  if (evento.target === evento.currentTarget && (evento.key === 'Enter' || evento.key === ' ')) {
                    evento.preventDefault()
                    onFila?.(fila)
                  }
                }}
              >
                {columnas.map((c) => (
                  <td key={c.clave} data-c={c.clave} className={[c.alinear === 'der' && 'ap-der', c.clase].filter(Boolean).join(' ') || undefined}>
                    {c.celda(fila)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <nav className="ap-paginacion" aria-label="Paginación">
          <span>Mostrando <b className="ap-num" style={{ color: 'var(--texto-2)' }}>{desde + 1}–{Math.min(desde + tamanio, total)}</b> de <b className="ap-num" style={{ color: 'var(--texto-2)' }}>{total}</b></span>
          {paginas > 1 && (
            <div className="ap-paginas">
              <button type="button" disabled={pagina === 0} aria-label="Página anterior" onClick={() => onPagina(pagina - 1)}>←</button>
              {paginasVisibles(pagina, paginas).map((p) => (
                <button key={p} type="button" aria-current={p === pagina ? 'page' : undefined} aria-label={`Página ${p + 1}`} onClick={() => onPagina(p)}>{p + 1}</button>
              ))}
              <button type="button" disabled={pagina + 1 >= paginas} aria-label="Página siguiente" onClick={() => onPagina(pagina + 1)}>→</button>
            </div>
          )}
        </nav>
      </>
    )
  }

  return (
    <div className="ap-panel" id={idPanel} role={idPanel ? 'tabpanel' : undefined} aria-label={etiquetaPanel}>
      {!error && (
        <div className="ap-panel__cab">
          <span>{cargando ? <span className="ap-esq" style={{ width: 120, display: 'inline-block' }} /> : <><b className="ap-num">{total}</b> {total === 1 ? 'ítem' : 'ítems'}</>}</span>
          {nota}
        </div>
      )}
      {cuerpo()}
    </div>
  )
}
