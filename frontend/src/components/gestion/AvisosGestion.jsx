import Icon from '../ordenes/Icon';

/** 409 CONFLICTO_VERSION: alguien tocó el ítem. Las acciones quedan bloqueadas hasta recargar. */
export function AvisoConflicto({ onRecargar, recargando }) {
  return (
    <div className="aviso aviso-pagina" role="alert">
      <Icon name="aviso" />
      <div className="aviso__cuerpo">
        <strong>Alguien modificó este ítem mientras lo tenías abierto</strong>
        Para no pisar sus cambios, recargá antes de seguir. <span className="codigo">CONFLICTO_VERSION · 409</span>
        <div className="aviso__acciones">
          <button type="button" className="btn btn--primario btn--chico" disabled={recargando} onClick={onRecargar}>
            Recargar el ítem
          </button>
        </div>
      </div>
    </div>
  );
}

/** El ítem es de otro Encargado (o nadie lo tomó): solo lectura, con atajo para quedárselo. */
export function AvisoAjeno({ item, onPasarmelo, ocupado }) {
  const sinTomar = item.estado === 'PENDIENTE' || item.encargadoId == null;
  return (
    <div className="aviso aviso--info aviso-pagina">
      <Icon name="info" />
      <div className="aviso__cuerpo">
        <strong>
          {sinTomar ? 'Nadie tomó este ítem todavía' : `Este ítem lo está gestionando ${item.encargadoNombre ?? 'otro Encargado'}`}
        </strong>
        {sinTomar
          ? 'Tomalo para cotizarlo, fijar el precio y comprarlo.'
          : 'Podés ver todo, pero solo quien lo tiene asignado puede cotizar, fijar el precio o comprar.'}
        <div className="aviso__acciones">
          <button type="button" className="btn btn--secundario btn--chico" aria-busy={ocupado || undefined}
            disabled={ocupado} onClick={onPasarmelo}>
            {ocupado ? <><span className="girador" />{sinTomar ? 'Tomando…' : 'Pasando…'}</> : sinTomar ? 'Tomarlo' : 'Pasármelo'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Error de una acción (por ejemplo 422 COTIZACION_VENCIDA o APROBACION_PENDIENTE). La pantalla ya recargó. */
export function AvisoError({ error, onCerrar }) {
  return (
    <div className="aviso aviso--error aviso-pagina" role="alert">
      <Icon name="error" />
      <div className="aviso__cuerpo">
        <strong>{error.titulo}</strong>
        {error.texto} {error.codigo && <span className="codigo">{error.codigo}</span>}
        <div className="aviso__acciones">
          <button type="button" className="btn btn--fantasma btn--chico" onClick={onCerrar}>Entendido</button>
        </div>
      </div>
    </div>
  );
}

/** Aviso "en vivo": cambió la aprobación (por ejemplo, la cadena pide más aprobaciones). */
export function AvisoCadena({ aviso, onCerrar }) {
  return (
    <div className="aviso aviso-pagina" role="status">
      <Icon name="aviso" />
      <div className="aviso__cuerpo">
        <strong>{aviso.titulo}</strong>
        {aviso.texto}
        <div className="aviso__acciones">
          <button type="button" className="btn btn--fantasma btn--chico" onClick={onCerrar}>Entendido</button>
        </div>
      </div>
    </div>
  );
}
