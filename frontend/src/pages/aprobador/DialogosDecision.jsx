import { useEffect, useId, useRef, useState } from 'react'
import { AvisoAprobacion } from '../../components/InsigniasAprobacion.jsx'
import { formatearMonto } from '../../utils/aprobacion.js'

const MOTIVOS_RAPIDOS = [
  ['Precio muy alto', 'El precio es muy alto para lo que se pide.'],
  ['Hay stock', 'Ya tenemos stock disponible en depósito.'],
  ['Fuera de presupuesto', 'No está en el presupuesto de este trimestre.'],
]
const MAX_MOTIVO = 1000

/** <dialog> modal controlado: se abre y cierra según `abierto`; Esc llama a `onCerrar` salvo que esté enviando. */
function Dialogo({ abierto, enviando, onCerrar, titulo, children }) {
  const ref = useRef(null)
  const tituloId = useId()

  useEffect(() => {
    const dialogo = ref.current
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  return (
    <dialog
      ref={ref} className="ap-modal" aria-labelledby={tituloId}
      onCancel={(evento) => { evento.preventDefault(); if (!enviando) onCerrar() }}
    >
      <div className="ap-modal__cab"><h2 id={tituloId}>{titulo}</h2></div>
      {abierto && children}
    </dialog>
  )
}

const Girando = () => <span className="ap-spinner" aria-hidden="true" />

export function DialogoAprobar({ abierto, paso, grupo, detalle, enviando, error, onCerrar, onConfirmar }) {
  const enParalelo = grupo.length > 1
  const total = detalle.precioTotal ?? detalle.precioEstimado
  const moneda = detalle.precioTotal !== null ? detalle.monedaTotal : detalle.monedaEstimada
  return (
    <Dialogo abierto={abierto} enviando={enviando} onCerrar={onCerrar} titulo={`¿Aprobar el paso ${paso?.orden}?`}>
      <form onSubmit={(evento) => { evento.preventDefault(); if (!enviando) onConfirmar() }}>
        <div className="ap-modal__cuerpo">
          <p>
            Aprobás como <b style={{ color: 'var(--texto)' }}>{paso?.aprobadorNombre}</b>.{' '}
            {enParalelo ? 'Como el paso es en paralelo, la cadena avanza cuando todos los del paso hayan aprobado.' : 'Con tu aprobación la cadena avanza al siguiente paso.'}
          </p>
          <dl className="ap-resumen-modal">
            <dt>Ítem</dt><dd>{detalle.detalle} × {detalle.cantidad}</dd>
            <dt>Precio total</dt><dd className="ap-num">{total === null ? '—' : `${moneda} ${formatearMonto(total)}`}</dd>
            {detalle.proveedor && <><dt>Proveedor</dt><dd>{detalle.proveedor}</dd></>}
            <dt>Solicitud</dt><dd className="ap-num">#{detalle.solicitudId} · {detalle.solicitante}</dd>
          </dl>
          {error && <AvisoAprobacion tipo="error" titulo="No se pudo aprobar" codigo={error.codigo}>{error.mensaje}</AvisoAprobacion>}
        </div>
        <div className="ap-modal__pie">
          <button type="button" className="ap-btn ap-btn--secundario" onClick={onCerrar} disabled={enviando}>Volver</button>
          <button type="submit" className="ap-btn ap-btn--acento" disabled={enviando} autoFocus>
            {enviando ? <><Girando />Aprobando…</> : 'Sí, aprobar'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}

function FormularioRechazo({ enviando, error, onCerrar, onConfirmar }) {
  const [motivo, setMotivo] = useState('')
  const [falta, setFalta] = useState(false)
  const area = useRef(null)
  const ayudaId = useId()
  const errorId = useId()

  useEffect(() => {
    const cuadro = requestAnimationFrame(() => area.current?.focus())
    return () => cancelAnimationFrame(cuadro)
  }, [])

  function enviar(evento) {
    evento.preventDefault()
    if (enviando) return
    if (!motivo.trim()) { setFalta(true); area.current?.focus(); return }
    onConfirmar(motivo.trim())
  }

  return (
    <form onSubmit={enviar} noValidate>
      <div className="ap-modal__cuerpo">
        <p>
          Si rechazás, el ítem queda <b style={{ color: 'var(--peligro)' }}>Rechazado</b> y la cadena termina: los pasos que faltan quedan Omitidos. El solicitante ve tu motivo.
        </p>
        <div className="ap-campo">
          <label htmlFor="ap-motivo">Motivo <span style={{ color: 'var(--naranja)' }} aria-hidden="true">*</span></label>
          <div className="ap-chips-motivo" role="group" aria-label="Motivos frecuentes">
            {MOTIVOS_RAPIDOS.map(([nombre, texto]) => (
              <button key={nombre} type="button" onClick={() => { setMotivo(texto); setFalta(false); area.current?.focus() }}>{nombre}</button>
            ))}
          </div>
          <textarea
            id="ap-motivo" ref={area} className="ap-textarea" maxLength={MAX_MOTIVO} value={motivo}
            placeholder="Explicá por qué. El solicitante y Compras lo van a leer."
            aria-invalid={falta ? 'true' : undefined} aria-describedby={`${falta ? `${errorId} ` : ''}${ayudaId}`}
            onChange={(evento) => { setMotivo(evento.target.value); if (evento.target.value.trim()) setFalta(false) }}
          />
          {falta && <span className="ap-campo__error" id={errorId}>Escribí el motivo para poder rechazar.</span>}
          <span className="ap-campo__ayuda" id={ayudaId}><span>Obligatorio.</span><span className="ap-num">{motivo.length} / {MAX_MOTIVO}</span></span>
        </div>
        {error && <AvisoAprobacion tipo="error" titulo="No se pudo rechazar" codigo={error.codigo}>{error.mensaje}</AvisoAprobacion>}
      </div>
      <div className="ap-modal__pie">
        <button type="button" className="ap-btn ap-btn--secundario" onClick={onCerrar} disabled={enviando}>Volver</button>
        <button type="submit" className="ap-btn ap-btn--peligro" disabled={enviando}>
          {enviando ? <><Girando />Rechazando…</> : 'Rechazar ítem'}
        </button>
      </div>
    </form>
  )
}

export function DialogoRechazar({ abierto, enviando, error, onCerrar, onConfirmar }) {
  return (
    <Dialogo abierto={abierto} enviando={enviando} onCerrar={onCerrar} titulo="Rechazar el ítem">
      <FormularioRechazo enviando={enviando} error={error} onCerrar={onCerrar} onConfirmar={onConfirmar} />
    </Dialogo>
  )
}
