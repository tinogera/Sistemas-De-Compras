import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router'
import './PaginaEstado.css'

const titulos = {
  403: 'No tenés permiso para ver esto',
  404: 'Esta página no existe',
  recurso: 'No encontramos el recurso',
  obra: 'Esta pantalla todavía no está disponible',
}

export default function PaginaEstado({ tipo, texto, seccion, estado, enlaces = [] }) {
  const location = useLocation()
  const navegar = useNavigate()
  const contexto = useOutletContext()
  const titulo = useRef(null)
  const atajos = contexto?.navegacion.menu ?? []
  const destino = contexto ? '/inicio' : '/login'
  const codigo = tipo === 'recurso' ? 404 : tipo
  const ruta = estado?.ruta ?? location.pathname
  const mensaje = texto ?? {
    403: 'Tu cuenta no tiene acceso a esta sección.',
    404: 'Revisá la dirección o elegí otra sección.',
    obra: seccion + ' está en construcción.',
  }[tipo]

  useEffect(() => {
    document.title = titulos[tipo] + ' · Compras'
    titulo.current?.focus()
  }, [tipo, location.key])

  function volver() {
    if (window.history.state?.idx > 0 && !estado?.ruta) navegar(-1)
    else navegar(destino)
  }

  return (
    <main className="pagina-estado">
      <section className="estado-tarjeta">
        {tipo !== 'obra' && <span className="estado-codigo" aria-hidden="true">{codigo}</span>}
        <h1 ref={titulo} tabIndex={-1}>{titulos[tipo]}</h1>
        <p>{mensaje}</p>
        {tipo !== 'obra' && <code>{ruta}</code>}
        {enlaces.length > 0 && (
          <nav className="estado-atajos" aria-label={seccion}>
            <div>{enlaces.map(({ ruta, titulo }) => <Link key={ruta} to={ruta}>{titulo}</Link>)}</div>
          </nav>
        )}
        <div className="estado-acciones">
          <Link className="primaria" to={destino}>{contexto ? 'Ir al inicio' : 'Ir al login'}</Link>
          <button type="button" className="secundaria" onClick={volver}>Volver atrás</button>
        </div>
      </section>
      {atajos.length > 0 && (
        <nav className="estado-atajos" aria-label="Lo que sí podés hacer">
          <h2>Lo que sí podés hacer</h2>
          <div>{atajos.map(({ ruta, titulo }) => <Link key={ruta} to={ruta}>{titulo}</Link>)}</div>
        </nav>
      )}
    </main>
  )
}
