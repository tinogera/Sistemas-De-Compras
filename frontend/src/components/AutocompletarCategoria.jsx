import { useEffect, useState } from 'react'
import { listarCategorias } from '../api/catalogo.js'

export default function AutocompletarCategoria({ id, tipo, valor, elegida, onChange, error }) {
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(-1)
  const [resultado, setResultado] = useState(null)
  const consulta = valor.trim()
  const buscar = abierto && !elegida && consulta.length > 0
  const actual = resultado?.tipo === tipo && resultado.consulta === consulta ? resultado : null

  useEffect(() => {
    if (!buscar) return
    const controlador = new AbortController()
    const espera = setTimeout(() => {
      listarCategorias({ tipo, q: consulta }, controlador.signal)
        .then((opciones) => {
          if (!controlador.signal.aborted) setResultado({ tipo, consulta, opciones })
        })
        .catch(() => {
          if (!controlador.signal.aborted) setResultado({ tipo, consulta, error: true })
        })
    }, 300)
    return () => {
      clearTimeout(espera)
      controlador.abort()
    }
  }, [buscar, consulta, tipo])

  const opciones = actual?.opciones ?? []
  const coincide = opciones.some((opcion) => opcion.nombre.localeCompare(consulta, 'es', { sensitivity: 'base' }) === 0)
  const permitirCrear = actual?.opciones && consulta.length >= 3 && !coincide
  const entradas = permitirCrear ? [...opciones, { nombre: consulta, nueva: true }] : opciones
  const lista = id + '-opciones'

  function seleccionar(opcion) {
    onChange(opcion.nombre, opcion.id ?? null)
    setAbierto(false)
    setActivo(-1)
  }

  function teclado(evento) {
    if (evento.key === 'Escape' && abierto) {
      evento.stopPropagation()
      setAbierto(false)
    } else if (['ArrowDown', 'ArrowUp'].includes(evento.key) && entradas.length) {
      evento.preventDefault()
      setAbierto(true)
      const paso = evento.key === 'ArrowDown' ? 1 : -1
      setActivo(activo < 0 && paso < 0 ? entradas.length - 1 : (activo + paso + entradas.length) % entradas.length)
    } else if (evento.key === 'Enter' && buscar) {
      evento.preventDefault()
      if (entradas[activo]) seleccionar(entradas[activo])
    }
  }

  return (
    <div className="sc-categoria">
      <input id={id} role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={buscar}
        aria-controls={buscar ? lista : undefined} aria-activedescendant={buscar && entradas[activo] ? lista + '-' + activo : undefined}
        aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined}
        value={valor} maxLength={120} placeholder="Buscá o escribí una categoría"
        onFocus={() => setAbierto(true)} onBlur={() => {
          const existente = opciones.find((opcion) => opcion.nombre.localeCompare(consulta, 'es', { sensitivity: 'base' }) === 0)
          if (!elegida && existente) seleccionar(existente)
          else setAbierto(false)
        }} onKeyDown={teclado}
        onChange={(evento) => {
          setActivo(-1)
          setAbierto(true)
          onChange(evento.target.value, null)
        }} />
      {buscar && (
        <div className="sc-sugerencias">
          <ul id={lista} role="listbox">
            {entradas.map((opcion, indice) => (
              <li key={opcion.id ?? 'nueva'} id={lista + '-' + indice} role="option" aria-selected={indice === activo}
                onMouseDown={(evento) => evento.preventDefault()} onClick={() => seleccionar(opcion)}>
                {opcion.nueva ? '＋ Crear categoría «' + opcion.nombre + '»' : opcion.nombre}
              </li>
            ))}
          </ul>
          {!entradas.length && <p role="status">{actual?.error ? 'No se pudieron buscar categorías.' : actual ? 'Sin coincidencias' : 'Buscando…'}</p>}
        </div>
      )}
      {!elegida && consulta && !coincide && <small className="sc-nueva-categoria">Se creará como categoría nueva</small>}
    </div>
  )
}
