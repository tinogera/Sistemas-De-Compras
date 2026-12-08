import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { crearSolicitud, subirAdjuntoItem } from '../../api/solicitudes.js'
import './Solicitante.css'
import ItemFormulario, { Campo } from './ItemFormulario.jsx'
import { camposItem, decimal, etiqueta, fechaCorta, hoyLocal, nombreCampo, totales, urgencias } from './datosSolicitud.js'

function nuevoItem() {
  return {
    clave: crypto.randomUUID(), tipo: 'PRODUCTO', categoria: '', categoriaId: null, categoriaNueva: '',
    cantidad: '', detalle: '', precioEstimado: '', monedaEstimada: 'ARS', archivos: [],
  }
}

function errorArchivo(archivo) {
  if (!/\.(pdf|jpe?g|png)$/i.test(archivo.name)) return 'Formato no permitido'
  if (archivo.size > 10 * 1024 * 1024) return 'Supera los 10 MB'
  if (!archivo.size) return 'El archivo está vacío'
  return ''
}

function Archivos({ item, onChange }) {
  function agregar(archivos) {
    onChange([...item.archivos, ...Array.from(archivos, (archivo) => ({
      archivo, clave: crypto.randomUUID(), error: errorArchivo(archivo),
    }))])
  }

  return (
    <div className="sc-archivos" id={item.clave + '-archivos'} tabIndex={-1}
      onDragOver={(evento) => evento.preventDefault()}
      onDrop={(evento) => {
        evento.preventDefault()
        agregar(evento.dataTransfer.files)
      }}>
      <label htmlFor={item.clave + '-archivo'}>Adjuntos</label>
      <small>Arrastrá o elegí archivos PDF, JPG o PNG de hasta 10 MB.</small>
      <input id={item.clave + '-archivo'} type="file" multiple accept=".pdf,.jpg,.jpeg,.png"
        onChange={(evento) => {
          agregar(evento.target.files)
          evento.target.value = ''
        }} />
      {item.archivos.map(({ archivo, clave, error }) => (
        <div className="sc-archivo" key={clave}>
          <span>{archivo.name} {error && <span className="sc-error">· {error}</span>}</span>
          <button type="button" className="sc-texto-boton" onClick={() => onChange(item.archivos.filter((a) => a.clave !== clave))}>
            {error ? 'Descartar' : 'Quitar'}
          </button>
        </div>
      ))}
    </div>
  )
}

export default function NuevaSolicitud() {
  const navegar = useNavigate()
  const [clave] = useState(() => crypto.randomUUID())
  const [urgencia, setUrgencia] = useState('')
  const [fecha, setFecha] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [items, setItems] = useState(() => [nuevoItem()])
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState('')
  const [progreso, setProgreso] = useState('')
  const [envioIncierto, setEnvioIncierto] = useState(false)
  const resumenErrores = useRef(null)
  const descartar = useRef(null)
  const focoItem = useRef(null)
  const enviando = useRef(false)
  const hoy = hoyLocal()

  useEffect(() => {
    document.title = 'Nueva solicitud · Compras'
  }, [])

  useEffect(() => {
    if (mensaje || Object.keys(errores).length) resumenErrores.current?.focus()
  }, [errores, mensaje])

  useEffect(() => {
    if (focoItem.current) {
      document.getElementById(focoItem.current + '-detalle')?.focus()
      focoItem.current = null
    }
  }, [items])

  function cambiarItem(claveItem, cambios) {
    setItems((anteriores) => anteriores.map((item) => item.clave === claveItem ? { ...item, ...cambios } : item))
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (enviando.current) return
    const problemas = {}
    if (!urgencia) problemas.urgencia = 'La urgencia es obligatoria'
    if (!fecha) problemas.fechaNecesaria = 'La fecha necesaria es obligatoria'
    else if (!envioIncierto && fecha < hoy) problemas.fechaNecesaria = 'La fecha necesaria no puede ser anterior a hoy'
    const datosItems = items.map((item, indice) => {
      const { errores: invalidos, datos } = camposItem(item)
      for (const [campo, error] of Object.entries(invalidos)) problemas[item.clave + '-' + campo] = 'Ítem ' + (indice + 1) + ' · ' + error
      if (item.archivos.some((archivo) => archivo.error)) problemas[item.clave + '-archivos'] = 'Ítem ' + (indice + 1) + ' · Descartá los adjuntos inválidos'
      return datos
    })
    setErrores(problemas)
    setMensaje('')
    if (Object.keys(problemas).length) return

    enviando.current = true
    setProgreso('Creando la solicitud…')
    try {
      const creada = await crearSolicitud({ urgencia, fechaNecesaria: fecha, observaciones: observaciones.trim(), items: datosItems }, clave)
      const archivos = items.flatMap((item, indice) => item.archivos.map(({ archivo }) => ({
        archivo, itemId: creada.items[indice]?.id,
      })))
      const fallidos = []
      for (const [indice, adjunto] of archivos.entries()) {
        setProgreso('Subiendo adjuntos (' + (indice + 1) + ' de ' + archivos.length + ')…')
        try {
          if (!adjunto.itemId) throw new Error('No se encontró el ítem')
          await subirAdjuntoItem(adjunto.itemId, adjunto.archivo)
        } catch {
          fallidos.push(adjunto)
        }
      }
      navegar('/solicitudes/' + creada.id, { replace: true, state: {
        nueva: true, adjuntosFallidos: fallidos,
      } })
    } catch (error) {
      const campos = Object.fromEntries(Object.entries(error.campos ?? {}).map(([campo, texto]) => {
        const parte = campo.match(/^items\[(\d+)\]\.(.+)$/)
        return parte && items[Number(parte[1])] ? [items[Number(parte[1])].clave + '-' + nombreCampo(parte[2]), texto] : [campo, texto]
      }))
      setErrores(campos)
      const incierto = error.status === 0 || error.status >= 500 || (error.status >= 200 && error.status < 300) || error.codigo === 'DUPLICADO'
      setEnvioIncierto(incierto)
      setMensaje((error.mensaje ?? error.message) + (incierto ? ' Reintentá el envío con los mismos datos.' : ''))
    } finally {
      enviando.current = false
      setProgreso('')
    }
  }

  const estimados = totales(items.map((item) => ({
    ...item, precioEstimado: decimal(item.precioEstimado) || null,
  })), 'precioEstimado', 'monedaEstimada')

  function salir() {
    const hayBorrador = urgencia || fecha || observaciones || items.length > 1 || items.some((item) =>
      item.tipo !== 'PRODUCTO' || item.categoria || item.detalle || item.cantidad || item.precioEstimado ||
      item.monedaEstimada !== 'ARS' || item.archivos.length)
    if (hayBorrador) descartar.current.showModal()
    else navegar('/solicitudes')
  }

  return (
    <main className="contenido-pagina sc-pagina">
      <Link className="sc-volver" to="/solicitudes" onClick={(evento) => { evento.preventDefault(); salir() }}>← Mis solicitudes</Link>
      <h1>Nueva solicitud</h1>
      <form className="sc-dos-columnas sc-alta" noValidate onSubmit={enviar} aria-busy={Boolean(progreso)}>
        <div className="sc-bloques">
          {(mensaje || Object.keys(errores).length > 0) && (
            <div className="sc-aviso sc-aviso-error" role="alert" tabIndex={-1} ref={resumenErrores}>
              <strong>{mensaje || 'Revisá los datos antes de enviar'}</strong>
              {Object.keys(errores).length > 0 && <ul>{Object.entries(errores).map(([campo, texto]) => (
                <li key={campo}><a href={'#' + campo} onClick={(evento) => {
                  const control = document.getElementById(campo)
                  if (control) { evento.preventDefault(); control.focus() }
                }}>{texto}</a></li>
              ))}</ul>}
            </div>
          )}
          <fieldset className="sc-bloques sc-sin-borde" disabled={Boolean(progreso) || envioIncierto}>
          <section className="sc-tarjeta">
            <h2>Datos de la solicitud</h2>
            <fieldset className="sc-sin-borde">
              <legend>Urgencia</legend>
              <div className="sc-urgencias">
                {urgencias.map((valor, indice) => (
                  <label key={valor} className="sc-radio">
                    <input id={indice === 0 ? 'urgencia' : undefined} name="urgencia" type="radio" value={valor}
                      checked={urgencia === valor} aria-invalid={Boolean(errores.urgencia)}
                      aria-describedby={errores.urgencia ? 'urgencia-error' : undefined} onChange={() => setUrgencia(valor)} />
                    <span aria-hidden="true">{'▮'.repeat(indice + 1)}</span> {etiqueta(valor)}
                  </label>
                ))}
              </div>
              {errores.urgencia && <span id="urgencia-error" className="sc-error">{errores.urgencia}</span>}
            </fieldset>
            <Campo id="fechaNecesaria" etiqueta="Fecha necesaria" error={errores.fechaNecesaria}>
              <input id="fechaNecesaria" type="date" min={hoy} value={fecha} onChange={(evento) => setFecha(evento.target.value)}
                aria-invalid={Boolean(errores.fechaNecesaria)} aria-describedby={errores.fechaNecesaria ? 'fechaNecesaria-error' : undefined} />
            </Campo>
            <Campo id="observaciones" etiqueta="Observaciones (opcional)">
              <textarea id="observaciones" rows={2} value={observaciones} onChange={(evento) => setObservaciones(evento.target.value)} />
            </Campo>
          </section>
          <h2>Ítems de la solicitud</h2>
          {items.map((item, indice) => {
            const prefijo = item.clave + '-'
            const erroresItem = Object.fromEntries(Object.entries(errores).filter(([campo]) => campo.startsWith(prefijo))
              .map(([campo, texto]) => [campo.slice(prefijo.length), texto.replace(/^Ítem \d+ · /, '')]))
            return (
              <section className="sc-tarjeta" key={item.clave}>
                <header className="sc-fila"><h3>Ítem {indice + 1}</h3>
                  <button type="button" className="sc-texto-boton" disabled={items.length === 1} onClick={() => {
                    setItems(items.filter((otro) => otro.clave !== item.clave))
                    setErrores(Object.fromEntries(Object.entries(errores).filter(([campo]) => !campo.startsWith(prefijo))))
                  }}>Quitar</button>
                </header>
                <ItemFormulario prefijo={item.clave} item={item} errores={erroresItem} onChange={(cambios) => cambiarItem(item.clave, cambios)} />
                <Archivos item={item} onChange={(archivos) => cambiarItem(item.clave, { archivos })} />
              </section>
            )
          })}
          <button type="button" className="secundaria" onClick={() => {
            const item = nuevoItem()
            focoItem.current = item.clave
            setItems([...items, item])
          }}>＋ Agregar otro ítem</button>
          </fieldset>
        </div>
        <aside className="sc-tarjeta sc-resumen sc-resumen-alta">
          <h2>Resumen</h2>
          <div className="sc-resumen-datos">
            <p>{items.length} {items.length === 1 ? 'ítem' : 'ítems'} · {etiqueta(urgencia)} · {fechaCorta(fecha)}</p>
            <span className="sc-muted">Total estimado</span>
          </div>
          <div className="sc-montos">{estimados.length ? estimados.map((total) => <strong key={total}>{total}</strong>) : '—'}</div>
          <button className="primaria" disabled={Boolean(progreso)}>{progreso ? 'Enviando…' : mensaje ? 'Reintentar envío' : 'Enviar solicitud'}</button>
          <button className="sc-texto-boton" type="button" disabled={Boolean(progreso)} onClick={salir}>Cancelar</button>
        </aside>
        {progreso && <div className="sc-progreso" role="status">{progreso}</div>}
      </form>
      <dialog className="sc-dialogo" ref={descartar} aria-labelledby="descartar-titulo">
        <h2 id="descartar-titulo">¿Descartar la solicitud?</h2>
        <p>Se perderán los datos y los adjuntos cargados.</p>
        <form method="dialog" className="sc-acciones">
          <button className="secundaria" autoFocus>Seguir editando</button>
          <button type="button" className="primaria" onClick={() => navegar('/solicitudes')}>Descartar solicitud</button>
        </form>
      </dialog>
    </main>
  )
}
