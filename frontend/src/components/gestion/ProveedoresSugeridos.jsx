import Icon from '../ordenes/Icon';

/**
 * Proveedores de la categoría del ítem. "Cargar" abre el formulario de cotización con el proveedor ya elegido.
 * Si no hay ninguno, ofrece "Dar de alta proveedor" (abre el formulario con el alta rápida a la vista).
 */
export default function ProveedoresSugeridos({ sugeridos, categoria, cotizados, onCargar }) {
  const sinCotizar = sugeridos.filter((p) => !cotizados.has(p.id)).length;

  if (!sugeridos.length) {
    return (
      <div className="sugeridos">
        <div className="sub">Proveedores de {categoria}</div>
        <p style={{ fontSize: 13, color: 'var(--apagado)', marginBottom: 10 }}>
          Todavía no hay proveedores cargados para esta categoría.
        </p>
        <button type="button" className="btn btn--secundario btn--chico" onClick={() => onCargar({ altaNueva: true })}>
          Dar de alta proveedor
        </button>
      </div>
    );
  }

  return (
    <div className="sugeridos">
      <div className="sub">Proveedores de {categoria} · {sinCotizar} sin cotizar</div>
      <div className="sugeridos__lista">
        {sugeridos.map((p) => (cotizados.has(p.id)
          ? <span key={p.id} className="sugerido sugerido--hecho"><Icon name="check" /> {p.razonSocial}</span>
          : (
            <span key={p.id} className="sugerido">
              {p.razonSocial}
              <button type="button" aria-label={`Cotizar con ${p.razonSocial}`} onClick={() => onCargar({ proveedorId: p.id })}>Cargar</button>
            </span>
          )))}
      </div>
    </div>
  );
}
