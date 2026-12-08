import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { obtenerAprobacion } from '../../api/aprobaciones.js'
import { listarHistorial } from '../../api/historial.js'
import { cancelarItem, cancelarSolicitud, descargarAdjuntoItem, editarItem, listarAdjuntosItem,
  obtenerSolicitud, subirAdjuntoItem } from '../../api/solicitudes.js'
import { useAuth } from '../../auth/useAuth.js'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import PaginaEstado from '../../components/PaginaEstado.jsx'
import ItemFormulario from './ItemFormulario.jsx'
import { camposItem, estadosItem, estadosSolicitud, etiqueta, fechaCorta, fechaHora, monto,
  nombreCampo, numero, totales } from './datosSolicitud.js'
import useActualizacionesSolicitud from './useActualizacionesSolicitud.js'
import './Solicitante.css'

function Badge({ estado, estados = {} }) {
  const [icono, texto] = estados[estado] ?? ['•', etiqueta(estado)]
  return <span className="sc-badge" data-estado={estado}>{icono} {texto}</span>
}

function Aprobacion({ cadena, item }) {
  if (!cadena) return <p className="sc-muted">{item.precioTotal == null ? 'La cadena se arma cuando Compras fija el precio.' : 'Todavía no hay una cadena de aprobación registrada.'}</p>
  if (!cadena.pasos.length) return <p>Este monto no necesita aprobación.</p>
  const grupos = Map.groupBy(cadena.pasos, (paso) => paso.orden)
  return (
    <div className="sc-bloques">
      <div className="sc-fila"><strong>{cadena.reglaNombre}</strong><Badge estado={cadena.estado} /></div>
      <ol className="sc-pasos">
        {[...grupos.entries()].sort(([a], [b]) => a - b).map(([orden, pasos]) => (
          <li key={orden}>
            <small>Paso {orden}{pasos.length > 1 && ' · En paralelo'}</small>
            <div className="sc-pasos-grupo">{pasos.map((paso) => (
              <div key={paso.id}>
                <strong>{paso.aprobadorNombre}</strong>
                {paso.estado === 'PENDIENTE' ? (
                  <span className={paso.activo ? 'sc-aviso-texto' : 'sc-muted'}>{paso.activo ? 'Le toca' : 'Aún no le toca'}</span>
                ) : <Badge estado={paso.estado} />}
                {paso.decididoPorNombre && <small>{paso.decididoPorNombre} · {fechaHora(paso.decididoEn)}</small>}
                {paso.motivo && <p>{paso.motivo}</p>}
              </div>
            ))}</div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function ItemDetalle({ item, indice, editable, destacado, revision, accion }) {
  const [abierto, setAbierto] = useState(false)
  const [datos, setDatos] = useState(null)
  const [intento, setIntento] = useState(0)
  const [errorDescarga, setErrorDescarga] = useState('')
  const [descargando, setDescargando] = useState(null)
  const itemId = item.id
  const pedirAprobacion = item.estadoAprobacion && (item.precioTotal != null || item.estado !== 'PENDIENTE')

  useEffect(() => {
    if (!abierto) return
    const controlador = new AbortController()
    const cadena = pedirAprobacion ? obtenerAprobacion(itemId, controlador.signal).catch((error) => {
      if (error.status === 404) return null
      throw error
    }) : Promise.resolve(null)
    Promise.allSettled([listarAdjuntosItem(itemId, controlador.signal), cadena]).then(([archivos, aprobacion]) => {
      if (!controlador.signal.aborted) setDatos({ archivos, aprobacion })
    })
    return () => controlador.abort()
  }, [abierto, itemId, pedirAprobacion, revision, intento])

  async function descargar(adjunto) {
    setDescargando(adjunto.id)
    setErrorDescarga('')
    try {
      const archivo = await descargarAdjuntoItem(adjunto.id)
      const enlace = document.createElement('a')
      enlace.href = URL.createObjectURL(archivo)
      enlace.download = adjunto.nombre
      enlace.click()
      const url = enlace.href
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setErrorDescarga(error.mensaje ?? error.message)
    } finally {
      setDescargando(null)
    }
  }

  const comparables = item.precioTotal != null && item.monedaTotal === item.monedaEstimada
  const diferencia = comparables ? item.precioTotal - item.precioEstimado : 0
  const reintentar = () => setIntento(intento + 1)

  return (
    <details className={'sc-tarjeta sc-item ' + (destacado ? 'sc-cambio ' : '') + (item.estado === 'CANCELADO' ? 'sc-cancelado' : '')}
      onToggle={(evento) => setAbierto(evento.currentTarget.open)}>
      <summary className="sc-item-titulo">
        <span><small>Ítem {indice + 1} · {etiqueta(item.tipo)}</small><strong>{item.detalle || item.categoriaNombre || 'Ítem sin detalle'}</strong></span>
        <Badge estado={item.estado} estados={estadosItem} />
      </summary>
      {abierto && (
        <div className="sc-item-cuerpo">
          {(item.proveedorComprado || item.motivoRechazo || item.rechazadoPor) && (
            <div className="sc-aviso">
              {item.proveedorComprado && <p>Comprado a <strong>{item.proveedorComprado}</strong></p>}
              {item.rechazadoPor && <p><strong>Rechazado por {item.rechazadoPor}</strong></p>}
              {item.motivoRechazo && <p>{item.motivoRechazo}</p>}
            </div>
          )}
          <div className="sc-item-datos">
            <div className="sc-bloques">
              <dl className="sc-datos">
                <div><dt>Categoría</dt><dd>{item.categoriaNombre || '—'}</dd></div>
                <div><dt>Cantidad</dt><dd>{numero(item.cantidad)}</dd></div>
                <div><dt>Precio estimado</dt><dd>{monto(item.precioEstimado, item.monedaEstimada)}</dd></div>
                <div><dt>Precio total</dt><dd>{monto(item.precioTotal, item.monedaTotal)}
                  {diferencia !== 0 && <small className={diferencia > 0 ? 'sc-aviso-texto' : 'sc-exito'}>
                    {diferencia > 0 ? 'Más que lo estimado' : 'Menos que lo estimado'}
                  </small>}</dd></div>
              </dl>
              <div className="sc-bloques">
                <h3>Adjuntos</h3>
                {!datos && <p role="status">Cargando adjuntos…</p>}
                {datos?.archivos.status === 'rejected' && <EstadoPeticion error={datos.archivos.reason} reintentar={reintentar} />}
                {datos?.archivos.status === 'fulfilled' && (datos.archivos.value.length ? datos.archivos.value.map((adjunto) => (
                  <button type="button" className="secundaria sc-descarga" key={adjunto.id} disabled={descargando !== null}
                    onClick={() => descargar(adjunto)}>{descargando === adjunto.id ? 'Descargando…' : '↓ ' + adjunto.nombre}</button>
                )) : <p className="sc-muted">Sin adjuntos.</p>)}
                {errorDescarga && <p className="sc-error" role="alert">{errorDescarga}</p>}
              </div>
            </div>
            <section className="sc-bloques sc-aprobacion">
              <h3>Cadena de aprobación</h3>
              {!datos && <p role="status">Cargando aprobación…</p>}
              {datos?.aprobacion.status === 'rejected' && <EstadoPeticion error={datos.aprobacion.reason} reintentar={reintentar} />}
              {datos?.aprobacion.status === 'fulfilled' && <Aprobacion cadena={datos.aprobacion.value} item={item} />}
            </section>
          </div>
          {editable && <div className="sc-acciones">
            <button type="button" className="secundaria" onClick={() => accion({ tipo: 'editar', item })}>Editar</button>
            <button type="button" className="sc-texto-boton sc-error" onClick={() => accion({ tipo: 'quitar', item })}>Quitar ítem</button>
          </div>}
        </div>
      )}
    </details>
  )
}

function Resumen({ items }) {
  const grupos = Object.entries(estadosItem).map(([estado, [, texto]]) => ({
    estado, texto, cantidad: items.filter((item) => item.estado === estado).length,
  })).filter((grupo) => grupo.cantidad > 0)
  const estimados = totales(items, 'precioEstimado', 'monedaEstimada')
  const totalesFinales = totales(items, 'precioTotal', 'monedaTotal')
  return (
    <section className="sc-tarjeta">
      <h2>Resumen</h2>
      <div className="sc-barra-estados" aria-hidden="true">{grupos.map(({ estado, cantidad }) => (
        <span key={estado} data-estado={estado} style={{ flex: cantidad }} />
      ))}</div>
      <ul className="sc-leyenda-progreso">{grupos.map(({ estado, texto, cantidad }) => (
        <li key={estado}><Badge estado={estado} estados={estadosItem} /> <span aria-label={cantidad + ' ' + texto.toLowerCase()}>{cantidad}</span></li>
      ))}</ul>
      <dl className="sc-datos">
        <div><dt>Estimado</dt><dd>{estimados.join(' · ') || '—'}</dd></div>
        <div><dt>Total cargado</dt><dd>{totalesFinales.join(' · ') || '—'}</dd></div>
      </dl>
    </section>
  )
}

function Historial({ id, items, revision, enVivo }) {
  const [filtro, setFiltro] = useState('todo')
  const [resultado, setResultado] = useState(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    const controlador = new AbortController()
    listarHistorial({ entidad: 'SOLICITUD', id, incluirItems: true }, controlador.signal)
      .then((datos) => { if (!controlador.signal.aborted) setResultado({ datos }) })
      .catch((error) => { if (!controlador.signal.aborted) setResultado({ error }) })
    return () => controlador.abort()
  }, [id, revision, intento])

  const movimientos = resultado?.datos?.filter((entrada) => filtro === 'todo' ||
    (filtro === 'solicitud' ? entrada.entidad === 'SOLICITUD' : entrada.entidad === 'ITEM' && String(entrada.entidadId) === filtro))

  return (
    <section className="sc-tarjeta">
      <header className="sc-fila"><h2>Historial</h2>{enVivo && <span className="sc-exito">● En vivo</span>}</header>
      <label className="sc-campo">Mostrar
        <select value={filtro} onChange={(evento) => setFiltro(evento.target.value)}>
          <option value="todo">Todo</option><option value="solicitud">Solicitud</option>
          {items.map((item, indice) => <option value={item.id} key={item.id}>Ítem {indice + 1}</option>)}
        </select>
      </label>
      {!resultado && <p role="status">Cargando historial…</p>}
      <EstadoPeticion error={resultado?.error} reintentar={() => setIntento(intento + 1)} />
      {movimientos?.length === 0 && <p className="sc-muted">Sin movimientos para esta selección.</p>}
      <ol className="sc-historial">{movimientos?.map((entrada, indice) => (
        <li key={entrada.ocurridoEn + '-' + indice}>
          <strong>{etiqueta(entrada.accion)}</strong>
          <small>{entrada.usuarioNombre || 'Sistema'} · {fechaHora(entrada.ocurridoEn)}</small>
          {entrada.estadoAnterior && <p><del>{etiqueta(entrada.estadoAnterior)}</del> → {etiqueta(entrada.estadoNuevo)}</p>}
          {!entrada.estadoAnterior && entrada.estadoNuevo && <p>{etiqueta(entrada.estadoNuevo)}</p>}
          {entrada.comentario && <blockquote>{entrada.comentario}</blockquote>}
        </li>
      ))}</ol>
    </section>
  )
}

function ModalAccion({ accion, cerrar, ejecutar, recargar, itemActual, cancelable }) {
  const dialogo = useRef(null)
  const bloqueado = useRef(false)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [errores, setErrores] = useState({})
  const [item, setItem] = useState(accion.item)
  const [borrador, setBorrador] = useState(() => prepararBorrador(accion.item))
  const editar = accion.tipo === 'editar'

  useEffect(() => {
    dialogo.current.showModal()
  }, [])

  async function guardar(evento) {
    evento.preventDefault()
    if (bloqueado.current) return
    const preparado = editar ? camposItem(borrador, { editando: true, detalleOpcional: !item.detalle?.trim() }) : null
    if (preparado && Object.keys(preparado.errores).length) {
      setErrores(preparado.errores)
      return
    }
    setErrores({})
    setError(null)
    bloqueado.current = true
    setEnviando(true)
    try {
      await ejecutar(item ? { ...accion, item } : accion, preparado?.datos)
      cerrar()
    } catch (fallo) {
      setError(fallo)
      setErrores(Object.fromEntries(Object.entries(fallo.campos ?? {}).map(([campo, texto]) => [nombreCampo(campo), texto])))
      if (fallo.status === 409 || fallo.status === 422) await recargar()
    } finally {
      bloqueado.current = false
      setEnviando(false)
    }
  }

  async function cargarActual() {
    const resultado = await recargar()
    if (!resultado) return
    const vigente = item && resultado.items.find((entrada) => entrada.id === item.id)
    if (editar && vigente?.estado === 'PENDIENTE') {
      setItem(vigente)
      setBorrador(prepararBorrador(vigente))
      setError(null)
      setErrores({})
    } else {
      cerrar()
    }
  }

  const titulo = editar ? 'Editar ítem' : item ? '¿Quitar este ítem?' : '¿Cancelar la solicitud?'
  const conflicto = error?.codigo === 'CONFLICTO_VERSION'
  const desactualizado = conflicto || error?.status === 422 || error?.status === 409

  return (
    <dialog className="sc-dialogo" ref={dialogo} aria-labelledby="sc-modal-titulo" onCancel={(evento) => {
      evento.preventDefault()
      if (!enviando) cerrar()
    }}>
      <h2 id="sc-modal-titulo">{titulo}</h2>
      <form noValidate onSubmit={guardar} className="sc-bloques">
        {error && <div className="sc-aviso sc-aviso-error" role="alert">
          <p>{conflicto ? 'Los datos cambiaron mientras tenías abierta esta ventana.' : error.mensaje ?? error.message}</p>
          {desactualizado && <button className="secundaria" type="button" disabled={enviando} onClick={cargarActual}>Recargar</button>}
        </div>}
        {editar ? (
          <fieldset className="sc-sin-borde" disabled={enviando || desactualizado}>
            <ItemFormulario prefijo="editar" editando item={borrador} errores={errores}
              onChange={(cambios) => setBorrador({ ...borrador, ...cambios })} />
          </fieldset>
        ) : <p>{item ? 'Se cancelará este ítem y quedará en el historial.' : 'Se cancelarán todos los ítems pendientes de esta solicitud.'}</p>}
        <div className="sc-acciones">
          <button type="button" className="secundaria" disabled={enviando} onClick={cerrar}>Volver</button>
          <button className="primaria" disabled={enviando || desactualizado || (item ? itemActual?.estado !== 'PENDIENTE' : !cancelable)}>
            {enviando ? 'Guardando…' : editar ? 'Guardar cambios' : item ? 'Quitar ítem' : 'Cancelar solicitud'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function prepararBorrador(item) {
  return item && {
    ...item, categoria: item.categoriaNombre ?? '', categoriaNueva: '',
    cantidad: numero(item.cantidad), precioEstimado: numero(item.precioEstimado), detalle: item.detalle ?? '',
  }
}

function Detalle({ id }) {
  const { usuario } = useAuth()
  const ubicacion = useLocation()
  const navegar = useNavigate()
  const [solicitud, setSolicitud] = useState(null)
  const [error, setError] = useState(null)
  const [accion, setAccion] = useState(null)
  const [aviso, setAviso] = useState('')
  const [revision, setRevision] = useState(0)
  const [destacados, setDestacados] = useState([])
  const [fallidos, setFallidos] = useState(ubicacion.state?.adjuntosFallidos ?? [])
  const [subiendo, setSubiendo] = useState(false)
  const vigente = useRef(null)
  const peticion = useRef(null)
  const pendiente = useRef(null)
  const quitarAv = useRef(null)
  const volver = ubicacion.state?.volver ?? '/solicitudes'
  const nueva = ubicacion.state?.nueva

  async function cargar({ silencioso = false, enDirecto = false, senal } = {}) {
    if (silencioso && peticion.current) {
      if (senal) pendiente.current = senal
      return null
    }
    peticion.current?.abort()
    const controlador = new AbortController()
    peticion.current = controlador
    try {
      const datos = await obtenerSolicitud(id, controlador.signal)
      if (controlador.signal.aborted) return null
      const anterior = vigente.current
      const diferentes = anterior ? datos.items.filter((item) => {
        const previo = anterior.items.find((entrada) => entrada.id === item.id)
        return JSON.stringify(previo) !== JSON.stringify(item)
      }).map((item) => item.id) : []
      const ids = senal?.itemId ? [...new Set([...diferentes, Number(senal.itemId)])] : diferentes

      if (!silencioso || !anterior || ids.length || JSON.stringify(anterior) !== JSON.stringify(datos)) {
        vigente.current = datos
        setSolicitud(datos)
      }
      setRevision((valor) => valor + 1)
      if (enDirecto && ids.length) {
        setDestacados(ids)
        setAviso(senal?.tipo === 'PRECIO_ACTUALIZADO' ? 'El precio total cambió.' : 'Se actualizó la solicitud.')
        clearTimeout(quitarAv.current)
        quitarAv.current = setTimeout(() => { setDestacados([]); setAviso('') }, 4500)
      }
      setError(null)
      return datos
    } catch (fallo) {
      if (!controlador.signal.aborted && (!silencioso || [403, 404].includes(fallo.status))) setError(fallo)
      return null
    } finally {
      if (peticion.current === controlador) {
        peticion.current = null
        const siguiente = pendiente.current
        pendiente.current = null
        if (siguiente && !controlador.signal.aborted) void cargar({ silencioso: true, enDirecto: true, senal: siguiente })
      }
    }
  }

  // El componente se monta por id, de modo que cada detalle tiene sus propias peticiones.
  const cargarInicial = useRef(cargar)
  useEffect(() => {
    document.title = 'Solicitud #' + id + ' · Compras'
    cargarInicial.current()
    return () => {
      peticion.current?.abort()
      clearTimeout(quitarAv.current)
    }
  }, [id])

  const enVivo = useActualizacionesSolicitud(Boolean(solicitud) && !error, (senal) => {
    if (senal && String(senal.solicitudId) !== id && !vigente.current?.items.some((item) => String(item.id) === String(senal.itemId))) return
    void cargar({ silencioso: true, enDirecto: true, senal })
  })

  async function ejecutar({ tipo, item, version }, datos) {
    if (tipo === 'editar') await editarItem(id, item.id, { ...datos, version: item.version })
    else if (tipo === 'quitar') await cancelarItem(id, item.id, item.version)
    else await cancelarSolicitud(id, version)
    await cargar()
  }

  async function reintentarAdjuntos() {
    setSubiendo(true)
    const pendientes = []
    for (const adjunto of fallidos) {
      try {
        if (!adjunto.itemId) throw new Error('Falta el ítem del adjunto')
        await subirAdjuntoItem(adjunto.itemId, adjunto.archivo)
      } catch { pendientes.push(adjunto) }
    }
    setFallidos(pendientes)
    setSubiendo(false)
    await cargar()
  }

  function enlaceVolver(evento) {
    if (ubicacion.state?.desdeLista && evento.button === 0 && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) {
      evento.preventDefault()
      navegar(-1)
    }
  }

  if (error?.status === 403 || error?.status === 404) return <PaginaEstado tipo={error.status === 404 ? 'recurso' : 403}
    texto={error.mensaje} seccion="Solicitudes" enlaces={[{ ruta: volver, titulo: 'Volver a Mis solicitudes' }]} />

  const propia = Boolean(solicitud && usuario?.id === solicitud.solicitante.id)
  const cancelable = propia && solicitud.items.length > 0 && solicitud.items.every((item) => item.estado === 'PENDIENTE')

  return (
    <main className="contenido-pagina sc-pagina">
      <Link className="sc-volver" to={volver} onClick={enlaceVolver} state={nueva ? { recienCreada: Number(id) } : undefined}>← Mis solicitudes</Link>
      <EstadoPeticion error={error} reintentar={() => cargar()} />
      {!solicitud && !error && <div className="sc-esqueleto" role="status">Cargando solicitud…<span /><span /><span /></div>}
      {solicitud && <>
        {nueva && <p className="sc-aviso" role="status">Solicitud #{id} enviada.</p>}
        {fallidos.length > 0 && <div className="sc-aviso" role="status">
          <p>Quedaron adjuntos por subir: {fallidos.map(({ archivo }) => archivo.name).join(', ')}.</p>
          <button className="secundaria" type="button" disabled={subiendo} onClick={reintentarAdjuntos}>
            {subiendo ? 'Subiendo…' : 'Reintentar adjuntos'}
          </button>
        </div>}
        <header className="sc-fila sc-cabecera">
          <div><h1>Solicitud #{solicitud.id}</h1><Badge estado={solicitud.estado} estados={estadosSolicitud} /></div>
          {cancelable && <button className="secundaria sc-error" type="button"
            onClick={() => setAccion({ tipo: 'cancelar', version: solicitud.version })}>Cancelar solicitud</button>}
        </header>
        <section className="sc-tarjeta">
          <dl className="sc-datos sc-datos-generales">
            <div><dt>Solicitante</dt><dd>{solicitud.solicitante.nombre}</dd></div>
            <div><dt>Sector</dt><dd>{solicitud.sector || '—'}</dd></div>
            <div><dt>Creada</dt><dd>{fechaHora(solicitud.creadaEn)}</dd></div>
            <div><dt>Urgencia</dt><dd className="sc-urgencia" data-urgencia={solicitud.urgencia}>{etiqueta(solicitud.urgencia)}</dd></div>
            <div><dt>Fecha necesaria</dt><dd>{fechaCorta(solicitud.fechaNecesaria)}</dd></div>
          </dl>
          {solicitud.observaciones && <p className="sc-observaciones">{solicitud.observaciones}</p>}
        </section>
        <div className="sc-dos-columnas">
          <section className="sc-bloques">
            <h2>Ítems de la solicitud</h2>
            {solicitud.items.map((item, indice) => (
              <ItemDetalle key={item.id} item={item} indice={indice} editable={propia && item.estado === 'PENDIENTE'}
                destacado={destacados.includes(item.id)} revision={revision} accion={setAccion} />
            ))}
          </section>
          <aside className="sc-bloques">
            <Resumen items={solicitud.items} />
            <Historial id={id} items={solicitud.items} revision={revision} enVivo={enVivo} />
          </aside>
        </div>
        {aviso && <div className="sc-toast" role="status">{aviso}</div>}
        {accion && <ModalAccion accion={accion} cerrar={() => setAccion(null)} ejecutar={ejecutar} recargar={cargar}
          itemActual={solicitud.items.find((item) => item.id === accion.item?.id)} cancelable={cancelable} />}
      </>}
    </main>
  )
}

export default function DetalleSolicitud() {
  const { id } = useParams()
  return <Detalle key={id} id={id} />
}
