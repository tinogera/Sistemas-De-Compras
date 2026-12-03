import { useEffect, useRef } from 'react'
import { Link, useOutletContext } from 'react-router'
import EstadoPeticion from '../components/EstadoPeticion.jsx'
import { fechaDelDia, saludoDelDia } from '../utils/formato.js'
import './Inicio.css'

const pendientes = [
  { contador: 'aprobaciones', singular: 'aprobación por decidir', plural: 'aprobaciones por decidir', ruta: '/aprobaciones' },
  { contador: 'bandeja', singular: 'ítem sin tomar', plural: 'ítems sin tomar', ruta: '/bandeja' },
  { contador: 'ordenes', singular: 'orden sin enviar', plural: 'órdenes sin enviar', ruta: '/ordenes' },
  { contador: 'categorias', singular: 'categoría por revisar', plural: 'categorías por revisar', ruta: '/catalogo/categorias' },
]

export default function Inicio() {
  const { usuario, navegacion, resumen } = useOutletContext()
  const titulo = useRef(null)
  const ahora = new Date()
  const { contadores, error, cargando, reintentar } = resumen
  const mostrarPendientes = pendientes.filter(({ contador }) => contadores[contador] > 0)

  useEffect(() => {
    document.title = 'Inicio · Compras'
    titulo.current?.focus()
  }, [])

  return (
    <main className="contenido-pagina inicio-pagina">
      <section className="bienvenida">
        <p className="fecha">{fechaDelDia(ahora)}</p>
        <h1 ref={titulo} tabIndex={-1}>Te damos la bienvenida, {usuario.nombre.trim().split(/\s+/)[0]}.</h1>
        <p>{saludoDelDia(ahora)}{' '}
          {!cargando && !error && !mostrarPendientes.length && 'No tenés nada pendiente. Todo al día.'}
        </p>
        {cargando && <p role="status">Consultando pendientes…</p>}
        {mostrarPendientes.length > 0 && (
          <ul className="pendientes" aria-label="Pendientes">
            {mostrarPendientes.map(({ contador, singular, plural, ruta }) => (
              <li key={contador}>
                <Link to={ruta}>{contadores[contador]} {contadores[contador] === 1 ? singular : plural}</Link>
              </li>
            ))}
          </ul>
        )}
        <EstadoPeticion error={error} reintentar={reintentar} />
      </section>
      {navegacion.grupos.map(([grupo, entradas]) => (
        <section key={grupo} className="grupo-inicio">
          <h2>{grupo}</h2>
          <div className="accesos-inicio" style={{ '--columnas': entradas.length }}>
            {entradas.map(({ ruta, titulo, icono, contador }) => (
              <Link to={ruta} key={ruta} className={'acceso-inicio' + (ruta === navegacion.principal.ruta ? ' destacado' : '')}>
                <span className="acceso-icono" aria-hidden="true">{icono}</span>
                <strong>{titulo}</strong>
                {contadores[contador] > 0 && <span className="contador">{contadores[contador]}</span>}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}
