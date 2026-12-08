import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { listarSolicitudes } from '../../api/solicitudes.js'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import { diasHasta, etiqueta, estadosSolicitud, fechaCorta } from './datosSolicitud.js'
import './Solicitante.css'

const pestanias = ['', ...Object.keys(estadosSolicitud)]
const tamanios = [8, 20, 50]
const columnas = [
  ['creadaEn', 'N.º · Creada', 'desc'], ['urgencia', 'Urgencia', 'desc'], ['fechaNecesaria', 'Necesaria', 'asc'],
]

function FechaNecesaria({ solicitud }) {
  const dias = diasHasta(solicitud.fechaNecesaria)
  let plazo = ''
  if (solicitud.estado === 'EN_REVISION' && Number.isFinite(dias)) {
    if (dias < 0) plazo = 'Vencida hace ' + Math.abs(dias) + (dias === -1 ? ' día' : ' días')
    else if (dias === 0) plazo = 'Hoy'
    else plazo = 'En ' + dias + (dias === 1 ? ' día' : ' días')
  }
  return <>{fechaCorta(solicitud.fechaNecesaria)}{plazo && <small className={dias < 0 ? 'sc-error' : dias <= 3 ? 'sc-aviso-texto' : 'sc-muted'}>{plazo}</small>}</>
}

export default function MisSolicitudes() {
  const [params, setParams] = useSearchParams()
  const ubicacion = useLocation()
  const navegar = useNavigate()
  const estado = pestanias.includes(params.get('estado')) ? params.get('estado') : ''
  const page = Math.min(Math.max(0, Number.parseInt(params.get('page'), 10) || 0), 100000000)
  const size = tamanios.includes(Number(params.get('size'))) ? Number(params.get('size')) : tamanios[0]
  const orden = params.get('sort')
  const sort = /^(creadaEn|fechaNecesaria|urgencia),(asc|desc)$/.test(orden) ? orden : 'creadaEn,desc'
  const [campoOrden, sentido] = sort.split(',')
  const [intento, setIntento] = useState(0)
  const [carga, setCarga] = useState(null)
  const [contadores, setContadores] = useState({})
  const clave = [estado, page, size, sort, intento].join('|')
  const actual = carga?.clave === clave ? carga : null
  const recienCreada = ubicacion.state?.recienCreada

  useEffect(() => {
    document.title = 'Mis solicitudes · Compras'
  }, [])

  useEffect(() => {
    const controlador = new AbortController()
    const ordenApi = sort.replace(/^urgencia,/, 'prioridadUrgencia,')
    listarSolicitudes({ estado: estado || undefined, page, size, sort: [ordenApi, 'id,desc'] }, controlador.signal)
      .then((datos) => {
        if (!controlador.signal.aborted) setCarga({ clave, datos })
      }).catch((error) => {
        if (!controlador.signal.aborted) setCarga({ clave, error })
      })
    return () => controlador.abort()
  }, [clave, estado, page, size, sort])

  useEffect(() => {
    const controlador = new AbortController()
    for (const filtro of pestanias) {
      listarSolicitudes({ estado: filtro || undefined, page: 0, size: 1 }, controlador.signal)
        .then(({ totalElementos }) => {
          if (!controlador.signal.aborted) setContadores((previos) => ({ ...previos, [filtro]: totalElementos }))
        }).catch(() => {})
    }
    return () => controlador.abort()
  }, [intento])

  function actualizar(cambios) {
    const nuevos = new URLSearchParams(params)
    for (const [campo, valor] of Object.entries(cambios)) {
      if (valor) nuevos.set(campo, valor)
      else nuevos.delete(campo)
    }
    setParams(nuevos)
  }

  function abrir(id) {
    navegar('/solicitudes/' + id, { state: { volver: ubicacion.pathname + ubicacion.search, desdeLista: true } })
  }

  function flechas(evento, indice) {
    const destinos = { ArrowLeft: (indice + pestanias.length - 1) % pestanias.length,
      ArrowRight: (indice + 1) % pestanias.length, Home: 0, End: pestanias.length - 1 }
    const destino = destinos[evento.key]
    if (destino === undefined) return
    evento.preventDefault()
    evento.currentTarget.parentElement.children[destino]?.focus()
    actualizar({ estado: pestanias[destino], page: 0 })
  }

  const datos = actual?.datos
  const fueraDePagina = datos && page > 0 && !datos.contenido.length

  return (
    <main className="contenido-pagina sc-pagina">
      <header className="sc-fila sc-cabecera"><h1>Mis solicitudes</h1><Link className="primaria" to="/solicitudes/nueva">＋ Nueva solicitud</Link></header>
      {recienCreada && <p className="sc-aviso" role="status">Solicitud #{recienCreada} enviada.</p>}
      <div className="sc-tabs" role="tablist" aria-label="Estado de la solicitud">
        {pestanias.map((filtro, indice) => (
          <button type="button" role="tab" key={filtro} id={'sc-tab-' + indice} aria-controls="sc-resultados"
            aria-selected={filtro === estado} tabIndex={filtro === estado ? 0 : -1}
            onClick={() => actualizar({ estado: filtro, page: 0 })} onKeyDown={(evento) => flechas(evento, indice)}>
            {filtro ? etiqueta(filtro) : 'Todas'} <span>{filtro === estado && datos ? datos.totalElementos : contadores[filtro]}</span>
          </button>
        ))}
      </div>
      <details className="sc-leyenda">
        <summary>¿Qué significa cada estado?</summary>
        <dl>{Object.entries(estadosSolicitud).map(([codigo, [icono, texto, significado]]) => (
          <div key={codigo}><dt>{icono} {texto}</dt><dd>{significado}</dd></div>
        ))}</dl>
      </details>
      <section id="sc-resultados" role="tabpanel" aria-labelledby={'sc-tab-' + pestanias.indexOf(estado)} aria-busy={!actual}>
        {!actual && <div className="sc-esqueleto" role="status">Cargando…<span /><span /><span /></div>}
        <EstadoPeticion error={actual?.error} reintentar={() => setIntento(intento + 1)} />
        {datos && !datos.contenido.length && (
          <div className="sc-tarjeta sc-vacio">
            <h2>{fueraDePagina ? 'No hay solicitudes en esta página' : estado ? 'No hay solicitudes en este estado' : 'Todavía no hiciste solicitudes'}</h2>
            {fueraDePagina || estado ? (
              <button type="button" className="secundaria" onClick={() => actualizar(fueraDePagina ? { page: 0 } : { estado: '', page: 0 })}>
                {fueraDePagina ? 'Ir a la primera página' : 'Ver todas'}
              </button>
            ) : <Link className="primaria" to="/solicitudes/nueva">＋ Nueva solicitud</Link>}
          </div>
        )}
        {datos?.contenido.length > 0 && (
          <>
            <label className="sc-orden-movil">Ordenar por
              <select value={sort} onChange={(evento) => actualizar({ sort: evento.target.value, page: 0 })}>
                {columnas.flatMap(([campo, titulo]) => ['asc', 'desc'].map((direccion) => (
                  <option key={campo + direccion} value={campo + ',' + direccion}>{titulo} {direccion === 'asc' ? '↑' : '↓'}</option>
                )))}
              </select>
            </label>
            <table className="sc-tabla">
              <thead><tr>
                {columnas.map(([campo, titulo, inicial]) => (
                  <th scope="col" key={campo} aria-sort={campo === campoOrden ? sentido === 'asc' ? 'ascending' : 'descending' : undefined}>
                    <button type="button" onClick={() => actualizar({
                      sort: campo + ',' + (campo === campoOrden ? sentido === 'asc' ? 'desc' : 'asc' : inicial), page: 0,
                    })}>{titulo} {campo === campoOrden && <span aria-hidden="true">{sentido === 'asc' ? '↑' : '↓'}</span>}</button>
                  </th>
                ))}
                <th scope="col">Ítems</th><th scope="col">Estado</th>
              </tr></thead>
              <tbody>{datos.contenido.map((solicitud) => {
                const [icono, texto] = estadosSolicitud[solicitud.estado] ?? ['', solicitud.estado]
                return (
                  <tr key={solicitud.id} className={recienCreada === solicitud.id ? 'sc-reciente' : undefined}
                    onClick={() => abrir(solicitud.id)} onKeyDown={(evento) => { if (evento.key === 'Enter') abrir(solicitud.id) }}
                    tabIndex={0} aria-label={'Abrir solicitud #' + solicitud.id + ' · ' + texto}>
                    <td><strong>#{solicitud.id}</strong> <small>{fechaCorta(solicitud.creadaEn)}</small>
                      {recienCreada === solicitud.id && <span className="sc-nueva-categoria">Nueva</span>}</td>
                    <td data-label="Urgencia"><span className="sc-urgencia" data-urgencia={solicitud.urgencia}>{etiqueta(solicitud.urgencia)}</span></td>
                    <td data-label="Necesaria"><FechaNecesaria solicitud={solicitud} /></td>
                    <td data-label="Ítems">{solicitud.cantidadItems}</td>
                    <td><span className="sc-badge" data-estado={solicitud.estado}>{icono} {texto}</span></td>
                  </tr>
                )
              })}</tbody>
            </table>
            <nav className="sc-paginacion" aria-label="Páginas de solicitudes">
              <span>{page * size + 1}–{page * size + datos.contenido.length} de {datos.totalElementos}</span>
              <label>Por página <select value={size} onChange={(evento) => actualizar({ size: evento.target.value, page: 0 })}>
                {tamanios.map((tamanio) => <option key={tamanio}>{tamanio}</option>)}
              </select></label>
              <button className="secundaria" type="button" disabled={page === 0} onClick={() => actualizar({ page: page - 1 })}>← Anterior</button>
              <button className="secundaria" type="button" disabled={page + 1 >= datos.totalPaginas} onClick={() => actualizar({ page: page + 1 })}>Siguiente →</button>
            </nav>
          </>
        )}
      </section>
    </main>
  )
}
