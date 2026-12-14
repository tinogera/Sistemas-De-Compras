import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router'
import { listarAprobaciones } from '../../api/aprobaciones.js'
import { useAuth } from '../../auth/useAuth.js'
import { Icono, Insignia, Urgencia, Vos } from '../../components/InsigniasAprobacion.jsx'
import TablaPaginada from '../../components/TablaPaginada.jsx'
import { useRecargaEnVivo } from '../../tiempoReal/useTiempoReal.js'
import { esperaLarga, formatearMonto, hace, fechaHora, normalizarFila, URGENCIAS } from '../../utils/aprobacion.js'
import '../../components/aprobaciones.css'
import './Aprobaciones.css'

const TAMANIO = 20

const VISTAS = [
  { id: 'para-decidir', titulo: 'Para decidir', texto: 'Te toca a vos: decidí cada ítem. Los más urgentes y los que esperan hace más tiempo van primero.' },
  { id: 'en-curso', titulo: 'En curso', texto: 'Ítems donde participás pero que hoy le tocan a otro paso. Solo lectura.' },
  { id: 'decididas', titulo: 'Decididas', texto: 'Lo que ya aprobaste o rechazaste, y cómo terminó cada cadena.' },
  { id: 'todas', titulo: 'Todas', texto: 'Todas las aprobaciones del sistema, de cualquier aprobador.', soloAdmin: true },
]

const VACIOS = {
  'para-decidir': { tono: 'exito', icono: <path d="M5 12.5l4.5 4.5L19 7.5" />, titulo: 'No tenés compras para aprobar', texto: 'Estás al día. Te avisamos cuando llegue un ítem nuevo.' },
  'en-curso': { icono: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>, titulo: 'Nada en curso', texto: 'No hay ítems tuyos esperando a otros pasos.' },
  decididas: { icono: <path d="M4 7h16M4 12h10M4 17h7" />, titulo: 'Todavía no decidiste nada', texto: 'Cuando apruebes o rechaces un ítem, lo vas a ver acá.' },
  todas: { icono: <path d="M4 7h16M4 12h10M4 17h7" />, titulo: 'No hay aprobaciones', texto: 'Ningún ítem pasó todavía por una cadena de aprobación.' },
}

function Precio({ monto, moneda, sube }) {
  if (monto === null || monto === undefined) return <span className="ap-precio ap-precio--vacio">—</span>
  return <span className={`ap-precio ${sube ? 'ap-precio--sube' : ''}`}><span className="ap-precio__mon">{moneda}</span>{formatearMonto(monto)}</span>
}

const celdaItem = {
  clave: 'item', titulo: 'Ítem', clase: 'ap-celda-item',
  celda: (f) => (
    <>
      <strong>{f.detalle} <span className="ap-num">× {f.cantidad}</span></strong>
      <span>{f.categoria}</span>
    </>
  ),
}
const celdaSolicitante = {
  clave: 'sol', titulo: 'Solicitante', clase: 'ap-celda-sol',
  celda: (f) => (
    <>
      <strong>{f.solicitante}</strong>
      <span>{f.sector} · </span>
      <Link to={`/solicitudes/${f.solicitudId}`} onClick={(evento) => evento.stopPropagation()}>#{f.solicitudId}</Link>
    </>
  ),
}
const celdaUrgencia = { clave: 'urg', titulo: 'Urgencia', celda: (f) => <Urgencia valor={f.urgencia} /> }
const celdaPrecios = {
  clave: 'precio', titulo: 'Estimado / Total', alinear: 'der',
  celda: (f) => {
    const sube = f.monedaTotal === f.monedaEstimada && f.precioTotal > f.precioEstimado
    return (
      <div className="ap-precios">
        <span className="ap-precios__lbl">EST.</span><Precio monto={f.precioEstimado} moneda={f.monedaEstimada} />
        <span className="ap-precios__lbl">TOTAL</span><Precio monto={f.precioTotal} moneda={f.monedaTotal} sube={sube} />
      </div>
    )
  },
}
const celdaRegla = { clave: 'regla', titulo: 'Regla', clase: 'ap-regla', celda: (f) => f.regla }
const celdaPaso = (titulo) => ({
  clave: 'activo', titulo, clase: 'ap-activo',
  celda: (f) => (
    <>
      <strong>{f.pasoActivo ?? '—'}{f.puedoDecidir && <Vos />}</strong>
      {f.activoDesde && <span className={esperaLarga(f.activoDesde) ? 'ap-espera-larga' : undefined}>esperando {hace(f.activoDesde)}</span>}
    </>
  ),
})
const celdaAccion = (navegar) => ({
  clave: 'accion', titulo: '', clase: 'ap-celda-accion',
  celda: (f) => (
    <button type="button" className="ap-btn ap-btn--secundario ap-btn--chico" onClick={(evento) => { evento.stopPropagation(); navegar(f) }}>Decidir →</button>
  ),
})

function columnasDe(vista, navegar) {
  if (vista === 'para-decidir') {
    return [celdaItem, celdaSolicitante, celdaUrgencia, celdaPrecios, celdaRegla, celdaPaso('Paso'), celdaAccion(navegar)]
  }
  if (vista === 'en-curso') return [celdaItem, celdaSolicitante, celdaUrgencia, celdaPrecios, celdaRegla, celdaPaso('Le toca a')]
  const decision = {
    clave: 'decision', titulo: 'Tu decisión',
    celda: (f) => (f.miDecision
      ? <div className="ap-decision-fila"><Insignia clave={`YO_${f.miDecision}`} />{f.decididoEn && <time dateTime={f.decididoEn}>{fechaHora(f.decididoEn)}</time>}</div>
      : <span className="ap-precio--vacio">—</span>),
  }
  const estado = { clave: 'estado', titulo: 'Cómo terminó', celda: (f) => <Insignia clave={f.estado} /> }
  if (vista === 'decididas') {
    const total = { clave: 'precio', titulo: 'Total', alinear: 'der', celda: (f) => <Precio monto={f.precioTotal ?? f.precioEstimado} moneda={f.monedaTotal ?? f.monedaEstimada} /> }
    return [celdaItem, celdaSolicitante, celdaUrgencia, total, decision, estado]
  }
  return [celdaItem, celdaSolicitante, celdaUrgencia, celdaPrecios, celdaRegla, estado, celdaPaso('Le toca a')]
}

export default function Aprobaciones() {
  const { usuario } = useAuth()
  const { resumen } = useOutletContext() ?? {}
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [consulta, setConsulta] = useState(null)
  const [intento, setIntento] = useState(0)

  const esAdmin = usuario.rol === 'ADMIN'
  const visibles = VISTAS.filter((v) => !v.soloAdmin || esAdmin)
  const vista = visibles.find((v) => v.id === params.get('vista')) ?? visibles[0]
  const numero = Number.parseInt(params.get('pagina') ?? '1', 10)
  const pagina = Number.isInteger(numero) && numero > 0 ? numero - 1 : 0
  const clave = `${vista.id}|${pagina}|${intento}`

  useEffect(() => {
    const solicitud = new AbortController()
    listarAprobaciones({ vista: vista.id, page: pagina, size: TAMANIO }, { signal: solicitud.signal })
      .then((datos) => setConsulta({ clave, filas: (datos.contenido ?? []).map(normalizarFila), total: datos.totalElementos ?? 0 }))
      .catch((error) => { if (!solicitud.signal.aborted) setConsulta({ clave, error }) })
    return () => solicitud.abort()
  }, [vista.id, pagina, clave])

  // Tiempo real: un cambio de precio o de aprobación recarga la página actual sin esqueleto.
  // Las filas que no estaban llevan "Nuevo"; las que cambiaron se resaltan un momento.
  const [marcas, setMarcas] = useState({ clave: null, nuevas: new Set(), resaltadas: new Set() })
  const consultaVigente = useRef(consulta)
  const temporizador = useRef(null)
  useEffect(() => { consultaVigente.current = consulta })
  useEffect(() => () => clearTimeout(temporizador.current), [])
  useRecargaEnVivo((senal) => senal.tipo === 'APROBACION_CAMBIO' || senal.tipo === 'PRECIO_ACTUALIZADO', () => {
    const pedida = clave
    listarAprobaciones({ vista: vista.id, page: pagina, size: TAMANIO })
      .then((datos) => {
        const antes = consultaVigente.current
        if (antes?.clave !== pedida || antes.error) return
        const filas = (datos.contenido ?? []).map(normalizarFila)
        const previas = new Map(antes.filas.map((f) => [f.itemId, JSON.stringify(f)]))
        const nuevas = filas.filter((f) => !previas.has(f.itemId)).map((f) => f.itemId)
        const cambiadas = filas.filter((f) => previas.has(f.itemId) && previas.get(f.itemId) !== JSON.stringify(f)).map((f) => f.itemId)
        setConsulta({ clave: pedida, filas, total: datos.totalElementos ?? 0 })
        if (!nuevas.length && !cambiadas.length) return
        setMarcas((m) => {
          const base = m.clave === pedida ? m : { nuevas: new Set(), resaltadas: new Set() }
          return { clave: pedida, nuevas: new Set([...base.nuevas, ...nuevas]), resaltadas: new Set([...nuevas, ...cambiadas]) }
        })
        resumen?.actualizar?.()
        clearTimeout(temporizador.current)
        temporizador.current = setTimeout(() => setMarcas((m) => ({ ...m, resaltadas: new Set() })), 2400)
      })
      .catch(() => { /* la próxima señal o la consulta del plan B lo vuelve a intentar */ })
  })
  const nuevas = marcas.clave === clave ? marcas.nuevas : null
  const resaltadas = marcas.clave === clave ? marcas.resaltadas : null

  const cargando = consulta?.clave !== clave
  const contadorParaDecidir = resumen?.contadores?.aprobaciones

  function elegirVista(id) {
    setParams(id === visibles[0].id ? {} : { vista: id })
  }

  function teclado(evento) {
    if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return
    evento.preventDefault()
    const i = visibles.indexOf(vista)
    const siguiente = visibles[(i + (evento.key === 'ArrowRight' ? 1 : -1) + visibles.length) % visibles.length]
    elegirVista(siguiente.id)
    requestAnimationFrame(() => document.getElementById(`ap-tab-${siguiente.id}`)?.focus())
  }

  const irAlDetalle = (fila) => navigate(`/aprobaciones/items/${fila.itemId}`)
  const columnas = columnasDe(vista.id, irAlDetalle)
  const nota = (
    <span className="ap-orden"><Icono nombre="orden" />Ordenado por urgencia y antigüedad</span>
  )

  return (
    <main className="ap-pagina">
      <div className="ap-encabezado">
        <h1 className="ap-titulo">Aprobaciones</h1>
        <p className="ap-bajada">Ítems que necesitan un visto bueno antes de que Compras los pueda comprar.</p>
      </div>

      <div className="ap-pestanias" role="tablist" aria-label="Vista" onKeyDown={teclado}>
        {visibles.map((v) => (
          <button
            key={v.id} id={`ap-tab-${v.id}`} type="button" role="tab" aria-selected={v.id === vista.id}
            aria-controls="ap-panel-aprobaciones" tabIndex={v.id === vista.id ? 0 : -1} onClick={() => elegirVista(v.id)}
          >
            {v.titulo}
            {v.id === 'para-decidir' && contadorParaDecidir > 0 && <span className="ap-contador">{contadorParaDecidir}</span>}
            {v.soloAdmin && <span className="ap-pestanias__admin">ADMIN</span>}
          </button>
        ))}
      </div>
      <p className="ap-pestania-desc">{vista.texto}</p>

      <TablaPaginada
        idPanel="ap-panel-aprobaciones" etiquetaPanel={vista.titulo}
        columnas={columnas} filas={consulta?.filas ?? []} total={consulta?.total ?? 0}
        pagina={pagina} tamanio={TAMANIO}
        onPagina={(p) => setParams(vista.id === visibles[0].id ? { pagina: p + 1 } : { vista: vista.id, pagina: p + 1 })}
        cargando={cargando} error={consulta?.error} onReintentar={() => setIntento((n) => n + 1)}
        vacio={VACIOS[vista.id]} nota={nota}
        onFila={irAlDetalle} claveFila={(f) => f.itemId}
        claseFila={(f) => [nuevas?.has(f.itemId) && 'ap-fila--nueva', resaltadas?.has(f.itemId) && 'ap-fila--resaltada'].filter(Boolean).join(' ') || undefined}
        etiquetaFila={(f) => `${nuevas?.has(f.itemId) ? 'Nuevo: ' : ''}${f.detalle}, ${f.solicitante}, urgencia ${URGENCIAS[f.urgencia]?.[1] ?? f.urgencia}`}
      />
    </main>
  )
}
