import { useEffect, useId, useState } from 'react'
import { obtenerHistorial } from '../api/historial.js'
import { etiquetaEstado } from '../utils/estados.js'
import './Historial.css'

const INTERVALO_VIVO_MS = 15000

const formatoFecha = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const formatoHora = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

const FRASES = {
  APROBACION: 'aprobó',
  RECHAZO: 'rechazó',
  EDICION: 'editó',
  REASIGNACION: 'reasignó',
  UNIFICACION: 'unificó',
  CAMBIO_ROL: 'cambió el rol',
}

function describir(e) {
  switch (e.accion) {
    case 'CREACION':
      if (e.entidad === 'SOLICITUD') return 'creó la solicitud'
      return e.entidad === 'ITEM' ? 'creó el ítem' : 'creó el registro'
    case 'CAMBIO_ESTADO':
      return e.estadoNuevo === 'COMPRADO' ? 'registró la compra' : 'cambió el estado'
    case 'ASIGNACION':
      return e.entidad === 'ITEM' ? 'tomó el ítem' : 'asignó'
    default:
      return FRASES[e.accion] ?? 'registró un cambio'
  }
}

// El orden importa: si un evento cumple más de una condición, gana rojo y después verde.
function colorPunto({ accion, estadoNuevo }) {
  if (accion === 'RECHAZO' || ['RECHAZADO', 'CANCELADO', 'CANCELADA'].includes(estadoNuevo)) return 'rojo'
  if (accion === 'CREACION' || ['COMPRADO', 'LISTA'].includes(estadoNuevo)) return 'verde'
  if (accion === 'APROBACION' || estadoNuevo === 'EN_COTIZACION') return 'naranja'
  return ''
}

const milisegundos = (valor) => Date.parse(valor) || 0

function Fecha({ valor }) {
  const ms = Date.parse(valor)
  if (Number.isNaN(ms)) return <span className="historial__fecha">—</span>
  return (
    <time className="historial__fecha" dateTime={valor}>
      {formatoFecha.format(ms)}<br />{formatoHora.format(ms)}
    </time>
  )
}

function Evento({ evento, items, mostrarItem }) {
  const color = colorPunto(evento)
  const indice = mostrarItem ? items.findIndex((it) => String(it.id) === String(evento.entidadId)) : -1

  return (
    <li>
      <Fecha valor={evento.ocurridoEn} />
      <span className={`historial__punto${color ? ` historial__punto--${color}` : ''}`} aria-hidden="true" />
      <div className="historial__texto">
        <b>{evento.usuarioNombre || 'Sistema'}</b> {describir(evento)}
        {mostrarItem && (
          <span className="historial__item">
            {indice >= 0 ? `ÍTEM ${indice + 1} · ${items[indice].detalle}` : `ÍTEM #${evento.entidadId}`}
          </span>
        )}
        {(evento.estadoAnterior != null || evento.estadoNuevo != null) && (
          <div className="historial__cambio">
            <del>{etiquetaEstado(evento.estadoAnterior)}</del> → <ins>{etiquetaEstado(evento.estadoNuevo)}</ins>
          </div>
        )}
        {evento.comentario?.trim() && <div className="historial__nota">“{evento.comentario}”</div>}
      </div>
    </li>
  )
}

function TarjetaHistorial({ entidad, id, incluirItems, items = [], activo = false }) {
  const [abierto, setAbierto] = useState(() => window.matchMedia('(min-width: 641px)').matches)
  const [pedido, setPedido] = useState(abierto) // pasa a true la primera vez que se despliega
  const [version, setVersion] = useState(0) // cada incremento vuelve a pedir los datos
  const [eventos, setEventos] = useState(null)
  const [error, setError] = useState(null)
  const [filtro, setFiltro] = useState('todo')
  const idTitulo = useId()
  const sinPermiso = error?.status === 403

  // `activo` está en las dependencias para traer el último movimiento cuando la entidad se cierra.
  useEffect(() => {
    if (!pedido) return undefined
    const controlador = new AbortController()
    const { signal } = controlador
    obtenerHistorial({ entidad, id, incluirItems, signal })
      .then((datos) => {
        if (signal.aborted) return
        setEventos(datos)
        setError(null)
      })
      .catch((fallo) => { if (!signal.aborted) setError(fallo) })
    return () => controlador.abort()
  }, [pedido, entidad, id, incluirItems, activo, version])

  useEffect(() => {
    if (!activo || !abierto || sinPermiso) return undefined
    const refrescar = () => { if (document.visibilityState === 'visible') setVersion((n) => n + 1) }
    const intervalo = setInterval(refrescar, INTERVALO_VIVO_MS)
    document.addEventListener('visibilitychange', refrescar)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', refrescar)
    }
  }, [activo, abierto, sinPermiso])

  if (sinPermiso) return null

  const filtros = entidad === 'SOLICITUD' && items.length > 0
    ? [['todo', 'Todo'], ['sol', 'Solicitud'], ...items.map((it, i) => [String(it.id), `Ítem ${i + 1}`])]
    : []
  const filtroVigente = filtros.some(([clave]) => clave === filtro) ? filtro : 'todo'
  const lista = (eventos ?? [])
    .filter((e) => {
      if (filtroVigente === 'todo') return true
      if (filtroVigente === 'sol') return e.entidad === 'SOLICITUD'
      return e.entidad === 'ITEM' && String(e.entidadId) === filtroVigente
    })
    .sort((a, b) => milisegundos(b.ocurridoEn) - milisegundos(a.ocurridoEn))

  let cuerpo
  if (eventos === null && error) {
    cuerpo = (
      <div className="hist-error" role="alert">
        <span>No se pudo cargar el historial.</span>
        <button type="button" onClick={() => { setError(null); setVersion((n) => n + 1) }}>Reintentar</button>
      </div>
    )
  } else if (eventos === null) {
    cuerpo = (
      <div className="hist-carga" role="status" aria-label="Cargando historial">
        <span className="esq" style={{ width: '90%' }} />
        <span className="esq" style={{ width: '70%' }} />
        <span className="esq" style={{ width: '80%' }} />
      </div>
    )
  } else if (lista.length === 0) {
    cuerpo = (
      <p className="texto-vacio">
        {filtroVigente === 'todo' ? 'Sin movimientos todavía.' : 'Sin movimientos para este filtro.'}
      </p>
    )
  } else {
    cuerpo = (
      <ol className="historial">
        {lista.map((e, i) => (
          <Evento
            key={`${e.ocurridoEn}|${e.entidad}|${e.entidadId}|${e.accion}|${lista.length - i}`}
            evento={e}
            items={items}
            mostrarItem={entidad === 'SOLICITUD' && e.entidad === 'ITEM'}
          />
        ))}
      </ol>
    )
  }

  return (
    <details
      className="card hist-card"
      aria-labelledby={idTitulo}
      open={abierto}
      onToggle={(e) => {
        const abiertoAhora = e.currentTarget.open
        setAbierto(abiertoAhora)
        if (abiertoAhora) setPedido(true)
      }}
    >
      <summary className="card__cab">
        <h2 id={idTitulo}>Historial</h2>
        {activo && <span className="envivo" title="Se actualiza solo"><i aria-hidden="true" />EN VIVO</span>}
        <svg className="hist-card__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="card__cuerpo">
        {filtros.length > 0 && (
          <div className="hist-filtro" role="group" aria-label="Filtrar historial">
            {filtros.map(([clave, texto]) => (
              <button key={clave} type="button" aria-pressed={filtroVigente === clave} onClick={() => setFiltro(clave)}>
                {texto}
              </button>
            ))}
          </div>
        )}
        {cuerpo}
      </div>
    </details>
  )
}

// La `key` descarta todo el estado (datos, error, filtro) cuando cambia lo que se está mirando.
export default function Historial({ entidad, id, incluirItems = false, ...resto }) {
  return (
    <TarjetaHistorial
      key={`${entidad}|${id}|${incluirItems}`}
      entidad={entidad}
      id={id}
      incluirItems={incluirItems}
      {...resto}
    />
  )
}
