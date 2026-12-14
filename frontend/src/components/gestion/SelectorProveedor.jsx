/**
 * <select> de proveedores: arriba los de la categoría del ítem, abajo "Otros".
 * Recibe las props del input (id, aria-*) para enlazarlo con <Campo> o un <label>.
 */
export default function SelectorProveedor({ sugeridos, otros, categoria, value, onChange, ...aria }) {
  const idsSugeridos = new Set(sugeridos.map((p) => p.id));
  const resto = otros.filter((p) => !idsSugeridos.has(p.id));
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} {...aria}>
      <option value="">Elegí un proveedor…</option>
      {sugeridos.length > 0 && (
        <optgroup label={`De ${categoria}`}>
          {sugeridos.map((p) => <option key={p.id} value={p.id}>{p.razonSocial}</option>)}
        </optgroup>
      )}
      {resto.length > 0 && (
        <optgroup label="Otros">
          {resto.map((p) => <option key={p.id} value={p.id}>{p.razonSocial}</option>)}
        </optgroup>
      )}
    </select>
  );
}
