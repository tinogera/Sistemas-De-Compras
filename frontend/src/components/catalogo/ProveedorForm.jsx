import Campo from './Campo';
import SelectorCategorias from './SelectorCategorias';
import Icon from '../ordenes/Icon';
import { cx } from '../../utils/formato';

/** Lo que pasa al guardar los cambios de un proveedor ya cargado (baja, reactivación, categorías que deja). */
// eslint-disable-next-line react-refresh/only-export-components -- helper que comparte con Proveedores.jsx
export function consecuenciasProveedor(proveedor, valores, categorias) {
  if (!proveedor) return [];
  const nombre = (id) => categorias.find((c) => c.id === id)?.nombre ?? `#${id}`;
  const li = [];
  if (proveedor.activo && !valores.activo) {
    li.push(<>Deja de aparecer en los proveedores sugeridos.</>);
    li.push(<>Las órdenes ya emitidas lo siguen mostrando.</>);
    if (proveedor.cotizAbiertas) {
      li.push(
        <>
          Tiene <b>{proveedor.cotizAbiertas} {proveedor.cotizAbiertas === 1 ? 'cotización vigente' : 'cotizaciones vigentes'}</b>:
          si alguna está elegida, la compra va a fallar (<span className="codigo">PROVEEDOR_INACTIVO</span>) y hay que elegir otra.
        </>,
      );
    }
  }
  if (!proveedor.activo && valores.activo) li.push(<>Vuelve a aparecer en sugeridos.</>);
  const sacadas = proveedor.categoriaIds.filter((id) => !valores.categoriaIds.includes(id));
  if (sacadas.length && valores.categoriaIds.length) {
    li.push(<>Deja de sugerirse para {sacadas.map((id, i) => <span key={id}>{i > 0 && ', '}<b>{nombre(id)}</b></span>)}.</>);
  }
  return li;
}

/** Cuadro "Al guardar" (también se usa dentro de la confirmación de baja). */
export function CuadroConsecuencias({ items, titulo = 'Al guardar' }) {
  if (!items.length) return null;
  return (
    <div className="consecuencia">
      <strong>{titulo}</strong>
      <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

/**
 * Formulario de alta / edición de proveedor. `form` viene de useFormProveedor.
 * parecido: proveedor ya cargado con nombre similar (solo en el alta).
 */
export default function ProveedorForm({
  form, categorias, deshabilitado, parecido, onGuardar, onCancelar, onCerrarMovil, onAbrirParecido,
}) {
  const { valores: v, editando, proveedor: p, guardando } = form;
  const bloqueado = guardando;
  const e = form.mostrarError;
  const items = editando ? consecuenciasProveedor(p, v, categorias) : [];
  const nCats = p?.categoriaIds.length ?? 0;

  if (deshabilitado) {
    return (
      <div className="form__cuerpo">
        <p className="nota"><Icon name="info" />El formulario se habilita cuando carga la lista.</p>
      </div>
    );
  }

  return (
    <form
      noValidate
      id="form-proveedor"
      aria-labelledby="form-titulo"
      onSubmit={(ev) => { ev.preventDefault(); onGuardar(); }}
      onKeyDown={(ev) => { if (ev.key === 'Escape' && !ev.defaultPrevented) { ev.preventDefault(); onCancelar(); } }}
    >
      <div className="form__cab">
        <div>
          <span className={cx('form__modo', editando && 'form__modo--editar')}>
            {editando ? (p.activo ? 'EDITANDO' : 'EDITANDO · DADO DE BAJA') : 'NUEVO'}
          </span>
          <h2 id="form-titulo">{editando ? p.razonSocial : 'Nuevo proveedor'}</h2>
          <p>
            {editando
              ? `${p.cotizAbiertas ? `${p.cotizAbiertas} ${p.cotizAbiertas === 1 ? 'cotización vigente' : 'cotizaciones vigentes'} · ` : ''}${nCats} ${nCats === 1 ? 'categoría' : 'categorías'}`
              : 'Solo la razón social y una categoría son obligatorias.'}
          </p>
        </div>
        <button className="btn btn--fantasma btn--icono form__cerrar-movil" type="button" aria-label="Cerrar" onClick={onCerrarMovil}>✕</button>
      </div>

      <div className="form__cuerpo">
        {form.errorServidor && (
          <div className="aviso" role="alert">
            <Icon name="aviso" />
            <div className="aviso__cuerpo">
              <strong>{form.cuitRepetido ? 'Ese CUIT ya está cargado' : 'No pudimos guardar el proveedor'}</strong>
              {form.cuitRepetido
                ? <>Otro proveedor ya tiene el CUIT {v.cuit}. Buscalo en la lista. </>
                : <>{form.errorServidor.mensaje ?? 'Probá de nuevo en un momento.'} </>}
              {form.errorServidor.codigo && (
                <span className="codigo">{[form.errorServidor.codigo, form.errorServidor.status || null].filter(Boolean).join(' · ')}</span>
              )}
            </div>
          </div>
        )}

        <Campo
          etiqueta="Razón social"
          error={e('razonSocial')}
          ayuda={parecido && !e('razonSocial') && (
            <div className="campo__pie">
              <span className="campo__ayuda" style={{ color: 'var(--aviso)' }}>
                ¿Es <b>{parecido.razonSocial}</b>? Ya está cargado.{' '}
                <button type="button" className="enlace" onClick={() => onAbrirParecido(parecido)}>Abrirlo</button>
              </span>
            </div>
          )}
        >
          {(props) => (
            <input {...props} className="input" maxLength={220} autoComplete="off" placeholder="Ej: Tecno Insumos SA"
              value={v.razonSocial} disabled={bloqueado} onChange={(ev) => form.cambiar('razonSocial', ev.target.value)} />
          )}
        </Campo>

        <Campo etiqueta="CUIT" opcional error={e('cuit')}>
          {(props) => (
            <input {...props} className="input num" inputMode="numeric" autoComplete="off" placeholder="30-12345678-9"
              value={v.cuit} disabled={bloqueado} onChange={(ev) => form.cambiar('cuit', ev.target.value)} />
          )}
        </Campo>

        <div className="campo">
          <span className="campo__titulo">Categorías</span>
          <SelectorCategorias
            categorias={categorias}
            seleccion={v.categoriaIds}
            invalido={Boolean(e('categorias'))}
            deshabilitado={bloqueado}
            onAgregar={form.agregarCategoria}
            onQuitar={form.quitarCategoria}
            onQuitarUltima={form.quitarUltimaCategoria}
          />
          {e('categorias')
            ? <div className="campo__pie"><span className="campo__error"><Icon name="error" />{e('categorias')}</span></div>
            : <span className="campo__ayuda">Te lo sugerimos al cotizar ítems de estas categorías.</span>}
        </div>

        <div className="seccion">
          <span className="seccion__tit">Contacto · opcional</span>
          <Campo etiqueta="Persona de contacto">
            {(props) => (
              <input {...props} className="input" maxLength={150} placeholder="Ej: Gabriela Sosa"
                value={v.contacto} disabled={bloqueado} onChange={(ev) => form.cambiar('contacto', ev.target.value)} />
            )}
          </Campo>
          <div className="dos">
            <Campo etiqueta="Teléfono">
              {(props) => (
                <input {...props} className="input num" type="tel" maxLength={50} placeholder="11 4567-8901"
                  value={v.telefono} disabled={bloqueado} onChange={(ev) => form.cambiar('telefono', ev.target.value)} />
              )}
            </Campo>
            <Campo etiqueta="Email" error={e('email')}>
              {(props) => (
                <input {...props} className="input" type="email" maxLength={255} placeholder="ventas@…"
                  value={v.email} disabled={bloqueado} onChange={(ev) => form.cambiar('email', ev.target.value)} />
              )}
            </Campo>
          </div>
        </div>

        {editando && (
          <div className="seccion">
            <span className="seccion__tit">Estado</span>
            <div className="interruptor-fila">
              <span className="interruptor-fila__txt">
                {v.activo ? 'Activo' : 'Dado de baja'}
                <small>{v.activo ? 'Aparece en sugeridos y se le puede comprar.' : 'No aparece al cotizar ni se le puede comprar.'}</small>
              </span>
              <label className="interruptor" aria-label="Proveedor activo">
                <input type="checkbox" checked={v.activo} disabled={bloqueado} onChange={(ev) => form.cambiar('activo', ev.target.checked)} />
                <span className="interruptor__pista" aria-hidden="true" />
              </label>
            </div>
            <CuadroConsecuencias items={items} />
          </div>
        )}
      </div>

      <div className="form__pie">
        {(editando || form.sucio) && (
          <button className="btn btn--fantasma" type="button" onClick={onCancelar}>{editando ? 'Cancelar' : 'Limpiar'}</button>
        )}
        {form.sucio && editando && <span className="sin-guardar">Sin guardar</span>}
        <button className="btn btn--primario" type="submit" disabled={guardando} aria-busy={guardando || undefined}>
          {guardando ? <><span className="girador" />Guardando…</> : editando ? 'Guardar cambios' : 'Crear proveedor'}
        </button>
      </div>
    </form>
  );
}
