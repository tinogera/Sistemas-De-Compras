import { Icono } from './EstadosReporte.jsx'
import { PRESETS, fmtFechaCorta } from './reportesUtil.js'

export default function FiltroPeriodo({
  desde, hasta, desdeIso, hastaIso, preset, periodoValido, dias, onPreset, onDesde, onHasta,
}) {
  return (
    <form className="card periodo" onSubmit={(e) => e.preventDefault()} aria-label="Período">
      <div className="campo">
        <span className="campo__titulo" id="t-per">Período</span>
        <div className="segmentos" role="group" aria-labelledby="t-per">
          {PRESETS.map(([clave, texto]) => (
            <button key={clave} type="button" aria-pressed={preset === clave} onClick={() => onPreset(clave)}>{texto}</button>
          ))}
        </div>
      </div>
      <div className="campo">
        <span className="campo__titulo">Desde / hasta</span>
        <div className="fechas">
          <input className="input" type="date" aria-label="Desde" value={desde ? desdeIso : ''}
            aria-invalid={!periodoValido} onChange={(e) => onDesde(e.target.value)} />
          <span>a</span>
          <input className="input" type="date" aria-label="Hasta" value={hasta ? hastaIso : ''}
            aria-invalid={!periodoValido} onChange={(e) => onHasta(e.target.value)} />
        </div>
      </div>
      {periodoValido && (
        <span className="periodo__nota">
          {fmtFechaCorta(desde)} → {fmtFechaCorta(hasta)} · <span className="num">{dias}</span> días
          <br />Días completos, hora de Argentina
        </span>
      )}
      {!periodoValido && (
        <span className="periodo__error" role="alert">
          <Icono nombre="error" />La fecha desde no puede ser posterior a la fecha hasta.
        </span>
      )}
    </form>
  )
}
