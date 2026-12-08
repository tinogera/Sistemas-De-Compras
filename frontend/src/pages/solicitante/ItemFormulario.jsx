import AutocompletarCategoria from '../../components/AutocompletarCategoria.jsx'

export function Campo({ id, etiqueta, error, ayuda, children }) {
  return (
    <div className="sc-campo">
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && <small id={id + '-ayuda'}>{ayuda}</small>}
      {error && <span className="sc-error" id={id + '-error'}>{error}</span>}
    </div>
  )
}

export default function ItemFormulario({ prefijo, item, onChange, errores, editando }) {
  const id = (campo) => prefijo + '-' + campo
  const campoTexto = (campo, ayuda = false) => ({
    id: id(campo),
    value: item[campo],
    onChange: (evento) => onChange({ [campo]: evento.target.value }),
    'aria-invalid': Boolean(errores[campo]),
    'aria-describedby': [ayuda ? id(campo) + '-ayuda' : '', errores[campo] ? id(campo) + '-error' : ''].filter(Boolean).join(' ') || undefined,
  })

  return (
    <div className="sc-campos-item">
      {editando ? <p>Tipo <strong>{item.tipo === 'PRODUCTO' ? 'Producto' : 'Servicio'}</strong></p> : (
        <Campo id={id('tipo')} etiqueta="Tipo" error={errores.tipo}>
          <select {...campoTexto('tipo')} onChange={(evento) => onChange({
            tipo: evento.target.value, categoria: '', categoriaId: null, categoriaNueva: '',
          })}>
            <option value="PRODUCTO">Producto</option>
            <option value="SERVICIO">Servicio</option>
          </select>
        </Campo>
      )}
      <Campo id={id('categoria')} etiqueta="Categoría" error={errores.categoria}>
        <AutocompletarCategoria id={id('categoria')} tipo={item.tipo} valor={item.categoria} elegida={item.categoriaId}
          error={errores.categoria} onChange={(categoria, categoriaId) => onChange({
            categoria, categoriaId, categoriaNueva: categoriaId ? '' : categoria,
          })} />
      </Campo>
      <Campo id={id('cantidad')} etiqueta="Cantidad" error={errores.cantidad}>
        <input {...campoTexto('cantidad')} inputMode="decimal" placeholder="1,50" />
      </Campo>
      <div className="sc-ancho">
        <Campo id={id('detalle')} etiqueta="Detalle" error={errores.detalle}>
          <textarea {...campoTexto('detalle')} rows={2}
            placeholder={item.tipo === 'PRODUCTO' ? 'Ej. Notebook de 14 pulgadas' : 'Ej. Mantenimiento de equipos'} />
        </Campo>
      </div>
      <div className="sc-ancho sc-campos-monto">
        <Campo id={id('precioEstimado')} etiqueta="Precio estimado" error={errores.precioEstimado}
          ayuda="Precio total estimado del ítem. Averiguá y consultalo con tu jefe antes de cargarlo">
          <input {...campoTexto('precioEstimado', true)} inputMode="decimal" placeholder="0,00" />
        </Campo>
        <Campo id={id('monedaEstimada')} etiqueta="Moneda" error={errores.monedaEstimada}>
          <select {...campoTexto('monedaEstimada')}><option>ARS</option><option>USD</option></select>
        </Campo>
      </div>
    </div>
  )
}
