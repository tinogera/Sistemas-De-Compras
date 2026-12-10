const ICONOS = {
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  grafico: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
}

export function Icono({ nombre }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS[nombre]}</svg>
}

export function SkeletonGasto() {
  return (
    <div aria-busy="true" aria-label="Cargando gasto">
      <div className="tiles">
        {[1, 2, 3, 4].map((n) => (
          <div className="card tile" key={n}>
            <span className="esq" style={{ width: '60%' }} />
            <span className="esq" style={{ width: '80%', height: 24, marginTop: 6 }} />
          </div>
        ))}
      </div>
      <div className="card grafico">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 14, margin: '12px 0' }}>
            <span className="esq" style={{ width: '70%' }} />
            <span className="esq" style={{ width: `${85 - i * 12}%`, height: 20 }} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function SkeletonTiempos() {
  return (
    <div className="tiempos" aria-busy="true" aria-label="Cargando tiempos de resolución">
      <div className="card hero">
        <span className="esq" style={{ width: '50%' }} />
        <span className="esq" style={{ width: '70%', height: 48, marginTop: 8 }} />
      </div>
      <div className="card grafico">
        {[1, 2, 3].map((n) => <span key={n} className="esq" style={{ height: 20, margin: '14px 0' }} />)}
      </div>
    </div>
  )
}

// accionPrimaria / accionSecundaria: { texto, onClick }
export function EstadoVacioReporte({ titulo, descripcion, accionPrimaria, accionSecundaria }) {
  return (
    <div className="card">
      <div className="estado">
        <div className="estado__icono"><Icono nombre="grafico" /></div>
        <h3>{titulo}</h3>
        {descripcion && <p>{descripcion}</p>}
        {(accionPrimaria || accionSecundaria) && (
          <div className="acciones">
            {accionPrimaria && <button className="btn btn--primario" type="button" onClick={accionPrimaria.onClick}>{accionPrimaria.texto}</button>}
            {accionSecundaria && <button className="btn btn--secundario" type="button" onClick={accionSecundaria.onClick}>{accionSecundaria.texto}</button>}
          </div>
        )}
      </div>
    </div>
  )
}

export function EstadoErrorReporte({ titulo, descripcion, codigo, onReintentar }) {
  return (
    <div className="card">
      <div className="estado" role="alert">
        <div className="estado__icono estado__icono--error"><Icono nombre="error" /></div>
        <h3>{titulo}</h3>
        {(descripcion || codigo) && (
          <p>{descripcion} {codigo && <span className="codigo">{codigo}</span>}</p>
        )}
        <div className="acciones">
          <button className="btn btn--primario" type="button" onClick={onReintentar}>Reintentar</button>
        </div>
      </div>
    </div>
  )
}

export function EstadoPeriodoInvalido() {
  return (
    <div className="card">
      <div className="estado">
        <div className="estado__icono"><Icono nombre="info" /></div>
        <h3>Corregí el período</h3>
        <p>La fecha desde tiene que ser anterior o igual a la fecha hasta.</p>
      </div>
    </div>
  )
}
