export default function Paginacion({ pagina, total, porPagina, onCambiar, unidad = 'órdenes' }) {
  const paginas = Math.ceil(total / porPagina);
  const desde = (pagina - 1) * porPagina;
  return (
    <div className="paginacion">
      <span>
        {desde + 1}–{Math.min(desde + porPagina, total)} de {total} {unidad}
      </span>
      <div className="paginas">
        <button type="button" disabled={pagina === 1} aria-label="Anterior" onClick={() => onCambiar(pagina - 1)}>‹</button>
        {Array.from({ length: paginas }, (_, i) => (
          <button
            key={i + 1}
            type="button"
            aria-current={i + 1 === pagina ? 'page' : undefined}
            onClick={() => onCambiar(i + 1)}
          >
            {i + 1}
          </button>
        ))}
        <button type="button" disabled={pagina === paginas} aria-label="Siguiente" onClick={() => onCambiar(pagina + 1)}>›</button>
      </div>
    </div>
  );
}
