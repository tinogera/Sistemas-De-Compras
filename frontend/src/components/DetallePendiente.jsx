import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import EstadoPeticion from './EstadoPeticion.jsx'
import PaginaEstado from './PaginaEstado.jsx'

export default function DetallePendiente({ cargar, titulo }) {
  const params = useParams()
  const id = params.id ?? params.itemId
  const [consulta, setConsulta] = useState(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    cargar(id).then(() => {
      if (vigente) setConsulta({ id })
    }).catch((error) => {
      if (vigente) setConsulta({ id, error })
    })
    return () => { vigente = false }
  }, [cargar, id, intento])

  if (consulta?.id !== id) return <p className="contenido-pagina" role="status">Cargando…</p>
  const error = consulta.error
  if (error?.status === 404) return <PaginaEstado tipo="recurso" texto={error.mensaje} />
  if (error?.status === 403) return <PaginaEstado tipo={403} texto={error.mensaje} />
  if (error) {
    return <main className="contenido-pagina"><EstadoPeticion error={error} reintentar={() => {
      setConsulta(null)
      setIntento((actual) => actual + 1)
    }} /></main>
  }
  return <PaginaEstado tipo="obra" seccion={titulo} />
}
