import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { listarCategorias } from "../api/categorias.js";
import { extraerLista } from "../utils/paginas.js";
import { crearSolicitud, subirAdjuntoItem } from "../api/solicitudes.js";
import Adjuntos from "../components/Adjuntos.jsx";
import './NuevaSolicitud.css'

const URGENCIAS = [
  { valor: 'ALTA', nombre: 'Alta', clase: 'u-alta', descripcion: 'Sin esto se frena el trabajo.' },
  { valor: 'MEDIA', nombre: 'Media', clase: 'u-media', descripcion: 'Lo necesito pronto, pero hay margen.' },
  { valor: 'BAJA', nombre: 'Baja', clase: 'u-baja', descripcion: 'Puede esperar a la próxima compra.' },
]
const MONEDAS = ['ARS', 'USD']
const PLACEHOLDER_DETALLE = {
  PRODUCTO: 'Ej: Notebook 14", i7, 16 GB de RAM, para el área de Ventas',
  SERVICIO: 'Ej: Mantenimiento trimestral de los 6 aires acondicionados de planta alta',
}

const formatoMonto = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Acepta "4200000", "4.200.000" y "4.200.000,50". Rechaza "1500.50": tomar ese punto
// como separador de miles guardaría un monto cien veces mayor.
function parseNum(texto) {
  const limpio = String(texto ?? '').trim()
  if (!/^(\d+|[1-9]\d{0,2}(\.\d{3})+)(,\d+)?$/.test(limpio)) return NaN
  return Number(limpio.replace(/\./g, '').replace(',', '.'))
}

const decimales = (texto) => String(texto).split(',')[1]?.length ?? 0

function hoyISO() {
  const hoy = new Date()
  return new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function formatearFecha(iso) {
  if (!iso) return '—'
  const [anio, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${anio}`
}

function nuevaClave() {
  // randomUUID solo existe en contextos seguros (https o localhost).
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

let secuencia = 0
function nuevoItem() {
  secuencia += 1
  return {
    id: secuencia, tipo: 'PRODUCTO', detalle: '', cantidad: '1', categoria: null, categoriaTexto: '',
    precio: '', moneda: 'ARS', archivos: [], erroresAdjuntos: 0,
  }
}

function calcularTotales(items) {
  const totales = { ARS: null, USD: null }
  for (const item of items) {
    const precio = parseNum(item.precio)
    if (!Number.isNaN(precio)) totales[item.moneda] = (totales[item.moneda] ?? 0) + precio
  }
  return totales
}

function IconoError() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>
  )
}

const BarrasUrgencia = () => <span className="urg__barras" aria-hidden="true"><i /><i /><i /></span>

function ErrorCampo({ id, mensaje }) {
  return mensaje ? <span className="campo__error" id={id}>{mensaje}</span> : null
}

function Modal({ abierto, onCerrar, children, ...resto }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialogo = ref.current
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])
  return <dialog className="modal" ref={ref} onClose={onCerrar} {...resto}>{children}</dialog>
}

function Resaltado({ texto, busqueda }) {
  const inicio = busqueda ? texto.toLowerCase().indexOf(busqueda.toLowerCase()) : -1
  if (inicio < 0) return <span>{texto}</span>
  const fin = inicio + busqueda.length
  return <span>{texto.slice(0, inicio)}<mark>{texto.slice(inicio, fin)}</mark>{texto.slice(fin)}</span>
}

function ComboCategoria({ id, item, categorias, error, onEscribir, onElegir }) {
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(-1)
  const listaId = `${id}-lista`

  const texto = item.categoriaTexto.trim()
  const buscado = texto.toLowerCase()
  const delTipo = categorias.filter((c) => !c.tipo || c.tipo === item.tipo)
  const opciones = delTipo
    .filter((c) => c.nombre.toLowerCase().includes(buscado))
    .map((c) => ({ id: c.id, nombre: c.nombre, estado: c.estado, nueva: false }))
  const existe = delTipo.some((c) => c.nombre.trim().toLowerCase() === buscado)
  if (texto.length >= 3 && !existe) opciones.push({ id: null, nombre: texto, nueva: true })

  useEffect(() => {
    if (abierto && activo >= 0) document.getElementById(`${listaId}-${activo}`)?.scrollIntoView({ block: 'nearest' })
  }, [abierto, activo, listaId])

  function abrir() {
    setAbierto(true)
    setActivo(-1)
  }

  function elegir(opcion) {
    onElegir({ id: opcion.id, nombre: opcion.nombre, nueva: opcion.nueva })
    setAbierto(false)
  }

  function alPresionar(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!abierto) setAbierto(true)
      if (opciones.length === 0) return
      const paso = e.key === 'ArrowDown' ? 1 : -1
      setActivo((previo) => (
        previo < 0 ? (paso > 0 ? 0 : opciones.length - 1) : (previo + paso + opciones.length) % opciones.length
      ))
    } else if (e.key === 'Enter' && abierto) {
      e.preventDefault() // con la lista abierta, Enter no envía el formulario
      if (opciones[activo]) elegir(opciones[activo])
    } else if (e.key === 'Escape') {
      setAbierto(false)
    }
  }

  return (
    <div className="combo">
      <input
        className="input" id={id} role="combobox" aria-autocomplete="list" autoComplete="off"
        aria-expanded={abierto} aria-controls={listaId}
        aria-activedescendant={abierto && opciones[activo] ? `${listaId}-${activo}` : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined}
        placeholder="Buscá o escribí una nueva"
        value={item.categoriaTexto}
        onChange={(e) => { onEscribir(e.target.value); abrir() }}
        onFocus={() => { if (!item.categoria) abrir() }}
        onBlur={() => setAbierto(false)}
        onKeyDown={alPresionar}
      />
      <ul className="combo__lista" id={listaId} role="listbox" hidden={!abierto} onMouseDown={(e) => e.preventDefault()}>
        {opciones.map((opcion, i) => (
          <li
            key={opcion.nueva ? 'crear' : opcion.id} id={`${listaId}-${i}`} role="option"
            aria-selected={i === activo}
            className={`combo__op${opcion.nueva ? ' combo__op--crear' : ''}`}
            onClick={() => elegir(opcion)}
          >
            {opcion.nueva ? (
              <span><b aria-hidden="true">+</b> Crear categoría “{opcion.nombre}”</span>
            ) : (
              <>
                <Resaltado texto={opcion.nombre} busqueda={texto} />
                {opcion.estado === 'NUEVA' && <small>NUEVA</small>}
              </>
            )}
          </li>
        ))}
        {opciones.length === 0 && (
          <li className="combo__op" aria-disabled="true">Escribí al menos 3 letras para crear una nueva</li>
        )}
      </ul>
    </div>
  )
}

function TarjetaItem({
  item, indice, unico, categorias, errores, onCambiar, onQuitar, onArchivos, onErroresAdjuntos,
}) {
  const base = `item-${item.id}`
  const idCampo = (campo) => `${base}-${campo}`
  const error = (campo) => errores[idCampo(campo)]
  const aria = (campo, ayuda) => ({
    id: idCampo(campo),
    'aria-invalid': error(campo) ? true : undefined,
    'aria-describedby': [error(campo) && `${idCampo(campo)}-err`, ayuda].filter(Boolean).join(' ') || undefined,
  })

  function cambiarTipo(tipo) {
    // Las categorías son por tipo: una existente elegida para el otro tipo deja de valer (el texto queda para volver a elegir).
    const sacarCategoria = tipo !== item.tipo && item.categoria && !item.categoria.nueva
    onCambiar({
      tipo,
      cantidad: tipo === 'SERVICIO' && !item.cantidad ? '1' : item.cantidad,
      ...(sacarCategoria ? { categoria: null } : {}),
    })
  }

  function formatearPrecio() {
    const precio = parseNum(item.precio)
    if (!Number.isNaN(precio) && decimales(item.precio) <= 2) onCambiar({ precio: formatoMonto.format(precio) }, 'precio')
  }

  return (
    <section className="card item" id={base} aria-labelledby={`${base}-titulo`}>
      <div className="card__cab">
        <div className="card__titulo">
          <span className="card__num">{String(indice + 2).padStart(2, '0')}</span>
          <h2 id={`${base}-titulo`}>Ítem {indice + 1}</h2>
        </div>
        <div className="item__acciones">
          <div className="segmentado" role="group" aria-label="Tipo de ítem">
            <button type="button" aria-pressed={item.tipo === 'PRODUCTO'} onClick={() => cambiarTipo('PRODUCTO')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></svg>
              Producto
            </button>
            <button type="button" aria-pressed={item.tipo === 'SERVICIO'} onClick={() => cambiarTipo('SERVICIO')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" /></svg>
              Servicio
            </button>
          </div>
          <button
            type="button" className="btn btn--fantasma btn--chico" onClick={onQuitar} disabled={unico}
            title={unico ? 'La solicitud necesita al menos un ítem' : undefined}
            aria-label={`Quitar ítem ${indice + 1}`}
          >
            Quitar
          </button>
        </div>
      </div>

      <div className="card__cuerpo">
        <div className="campo">
          <label htmlFor={idCampo('detalle')}>Detalle <span className="req" aria-hidden="true">*</span></label>
          <textarea
            className="textarea textarea--detalle" rows="2" {...aria('detalle')}
            placeholder={PLACEHOLDER_DETALLE[item.tipo]} value={item.detalle}
            onChange={(e) => onCambiar({ detalle: e.target.value }, 'detalle')}
          />
          <ErrorCampo id={`${idCampo('detalle')}-err`} mensaje={error('detalle')} />
        </div>

        <div className="item__grid">
          <div className="campo">
            <label htmlFor={idCampo('cantidad')}>Cantidad <span className="req" aria-hidden="true">*</span></label>
            <input
              className="input input--num" inputMode="decimal" {...aria('cantidad')} value={item.cantidad}
              onChange={(e) => onCambiar({ cantidad: e.target.value }, 'cantidad')}
            />
            <ErrorCampo id={`${idCampo('cantidad')}-err`} mensaje={error('cantidad')} />
          </div>

          <div className="campo">
            <label htmlFor={idCampo('categoria')}>Categoría <span className="req" aria-hidden="true">*</span></label>
            <ComboCategoria
              id={idCampo('categoria')} item={item} categorias={categorias} error={error('categoria')}
              onEscribir={(texto) => onCambiar({ categoriaTexto: texto, categoria: null }, 'categoria')}
              onElegir={(categoria) => onCambiar({ categoria, categoriaTexto: categoria.nombre }, 'categoria')}
            />
            {item.categoria?.nueva && (
              <span className="combo__nueva"><span className="badge badge--nueva">Nueva</span>Se crea al enviar. Compras la revisa.</span>
            )}
            <ErrorCampo id={`${idCampo('categoria')}-err`} mensaje={error('categoria')} />
          </div>

          <div className="campo ancho">
            <span className="campo__label" id={`${base}-precio-label`}>
              Precio estimado total del ítem <span className="req" aria-hidden="true">*</span>
            </span>
            <div
              className="monto" role="group" aria-labelledby={`${base}-precio-label`}
              aria-invalid={error('precio') ? true : undefined}
            >
              <div className="monto__monedas">
                {MONEDAS.map((moneda) => (
                  <button
                    key={moneda} type="button" aria-pressed={item.moneda === moneda}
                    onClick={() => onCambiar({ moneda })}
                  >
                    {moneda}
                  </button>
                ))}
              </div>
              <input
                inputMode="decimal" placeholder="0,00" aria-labelledby={`${base}-precio-label`}
                {...aria('precio', `${base}-precio-ayuda`)} value={item.precio}
                onChange={(e) => onCambiar({ precio: e.target.value }, 'precio')}
                onBlur={formatearPrecio}
              />
            </div>
            <span className="campo__ayuda" id={`${base}-precio-ayuda`}>
              Lo que creés que cuesta todo el ítem (no por unidad). Con este monto se define quién aprueba.
            </span>
            <ErrorCampo id={`${idCampo('precio')}-err`} mensaje={error('precio')} />
          </div>

          <div className="campo ancho">
            <span className="campo__label">
              Adjuntos <span className="opcional">(opcional: especificación, foto, presupuesto de referencia)</span>
            </span>
            <Adjuntos
              tipo="item" entidadId={null}
              archivosMemoria={item.archivos}
              onChangeArchivosMemoria={onArchivos}
              onChangeErrores={onErroresAdjuntos}
            />
          </div>
        </div>
      </div>
    </section>
  )
}

function validar({ urgencia, fecha, items }) {
  const errores = {}
  const lista = []
  const agregar = (clave, mensaje, resumen, destino = `#${clave}`) => {
    if (mensaje) errores[clave] = mensaje
    lista.push({ resumen, destino })
  }

  if (!urgencia) agregar('urgencia', 'La urgencia es obligatoria.', 'Elegí la urgencia', '#urgencia-ALTA')
  if (!fecha) agregar('fecha', 'La fecha necesaria es obligatoria.', 'Falta la fecha necesaria')
  else if (fecha < hoyISO()) agregar('fecha', 'La fecha necesaria no puede ser anterior a hoy.', 'La fecha es anterior a hoy')

  items.forEach((item, i) => {
    const nombre = `Ítem ${i + 1}`
    const clave = (campo) => `item-${item.id}-${campo}`

    if (!item.detalle.trim()) agregar(clave('detalle'), 'Contá qué necesitás.', `${nombre}: falta el detalle`)

    const cantidad = parseNum(item.cantidad)
    if (!(cantidad > 0)) {
      agregar(clave('cantidad'), 'Ingresá una cantidad mayor a 0. Usá coma para los decimales.', `${nombre}: cantidad inválida`)
    } else if (decimales(item.cantidad) > 2) {
      agregar(clave('cantidad'), 'Hasta 2 decimales.', `${nombre}: cantidad con más de 2 decimales`)
    }

    if (!item.categoria) {
      agregar(
        clave('categoria'),
        item.categoriaTexto.trim() ? 'Elegí una categoría de la lista o creá una nueva.' : 'Indicá una categoría.',
        `${nombre}: falta la categoría`,
      )
    }

    const precio = parseNum(item.precio)
    if (!item.precio.trim()) {
      agregar(clave('precio'), 'El precio estimado debe ser mayor a 0.', `${nombre}: falta el precio estimado`)
    } else if (!(precio > 0) || decimales(item.precio) > 2) {
      agregar(clave('precio'), 'Ingresá un monto mayor a 0, con coma para los decimales (ej: 1.500,50).', `${nombre}: precio inválido`)
    }

    if (item.erroresAdjuntos > 0) {
      agregar(clave('adjuntos'), null, `${nombre}: hay un adjunto que no se puede subir (descartalo)`, `#item-${item.id} .adjunto-item--error button`)
    }
  })

  return { errores, lista }
}

function Totales({ totales, soloCargados = false }) {
  return MONEDAS.filter((m) => !soloCargados || totales[m] != null).map((moneda) => (
    <div key={moneda} className={`total${totales[moneda] == null ? ' total--vacio' : ''}`}>
      <span className="total__mon">{moneda}</span>
      <span>{totales[moneda] == null ? '—' : formatoMonto.format(totales[moneda])}</span>
    </div>
  ))
}

function VistaExito({ enviada, fallidos, reintentando, onReintentar, onCrearOtra }) {
  const titulo = useRef(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titulo.current.focus()
  }, [])
  const urgencia = URGENCIAS.find((u) => u.valor === enviada.urgencia)

  return (
    <div className="pagina">
      <div className="exito">
        <div className="exito__icono"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
        <h1 ref={titulo} tabIndex={-1}>Solicitud <span className="num">#{enviada.id}</span> enviada</h1>
        <p>Compras ya la tiene en su bandeja. Te avisamos por mail cuando cada ítem cambie de estado y cuando esté lista.</p>

        {fallidos.length > 0 && (
          <div className="aviso aviso--error aviso--adjuntos" role="alert">
            <IconoError />
            <div className="aviso__cuerpo">
              <strong>{fallidos.length === 1 ? 'No se pudo subir un adjunto' : `No se pudieron subir ${fallidos.length} adjuntos`}</strong>
              La solicitud se creó bien. Podés volver a subir lo que falta desde el detalle.
              <ul>
                {fallidos.map((f) => (
                  <li key={f.idLocal}><b>{f.nombre}</b>: {f.mensaje} <span className="codigo">{f.codigo}</span></li>
                ))}
              </ul>
            </div>
            {fallidos.some((f) => f.itemId != null) && (
              <button type="button" className="btn btn--secundario btn--chico" onClick={onReintentar} disabled={reintentando}>
                {reintentando ? 'Reintentando…' : 'Reintentar'}
              </button>
            )}
          </div>
        )}

        <div className="card">
          <div className="card__cuerpo">
            <dl className="resumen__filas">
              <div className="resumen__fila"><dt>Urgencia</dt><dd>{urgencia.nombre}</dd></div>
              <div className="resumen__fila"><dt>Fecha necesaria</dt><dd className="num">{formatearFecha(enviada.fecha)}</dd></div>
              <div className="resumen__fila">
                <dt>Estado</dt>
                <dd>
                  <span className="badge">
                    <svg className="badge__icono" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" /></svg>
                    Pendiente
                  </span>
                </dd>
              </div>
            </dl>
            <ul className="lista-items">
              {enviada.items.map((item, i) => (
                <li key={item.id}>
                  <span>
                    {i + 1}. {item.detalle}
                    {item.categoria.nueva && <> <span className="badge badge--nueva">Categoría nueva</span></>}
                  </span>
                  <span className="num">{item.moneda} {formatoMonto.format(parseNum(item.precio))}</span>
                </li>
              ))}
            </ul>
            <div className="totales"><Totales totales={calcularTotales(enviada.items)} soloCargados /></div>
          </div>
        </div>

        <div className="exito__acciones">
          <Link className="btn btn--primario" to={`/solicitudes/${enviada.id}`}>Ver la solicitud</Link>
          <button type="button" className="btn btn--secundario" onClick={onCrearOtra} disabled={reintentando}>Crear otra</button>
        </div>
      </div>
    </div>
  )
}

function Formulario({ onCrearOtra }) {
  const navigate = useNavigate()
  const [categorias, setCategorias] = useState([])
  const [urgencia, setUrgencia] = useState('')
  const [fecha, setFecha] = useState('')
  const [obs, setObs] = useState('')
  const [items, setItems] = useState(() => [nuevoItem()])
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null)
  const [envio, setEnvio] = useState(null) // { etapa, subidos, total }
  const [enviada, setEnviada] = useState(null)
  const [fallidos, setFallidos] = useState([])
  const [reintentando, setReintentando] = useState(false)
  const [confirmarDescarte, setConfirmarDescarte] = useState(false)
  const [toasts, setToasts] = useState([])

  const intento = useRef(null) // { cuerpo, clave }
  const enCurso = useRef(false)
  const enfocarItem = useRef(null)
  const avisoRef = useRef(null)
  const temporizadores = useRef([])

  useEffect(() => {
    let activo = true
    // GET /categorias exige q o estado: se piden las NUEVA y CONOCIDA (las UNIFICADA no se ofrecen).
    Promise.all(['CONOCIDA', 'NUEVA'].map((estado) => listarCategorias({ estado, size: 100 })))
      .then((paginas) => {
        const lista = paginas.flatMap(extraerLista)
        if (activo) setCategorias(lista.filter((c) => c?.nombre))
      })
      .catch(() => {}) // sin categorías se puede igualmente crear una nueva
    return () => { activo = false }
  }, [])

  useEffect(() => {
    const pendientes = temporizadores.current
    return () => pendientes.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    if (!aviso) return
    avisoRef.current?.focus({ preventScroll: true })
    avisoRef.current?.scrollIntoView({ block: 'center' })
  }, [aviso])

  useEffect(() => {
    if (enfocarItem.current == null) return
    const tarjeta = document.getElementById(`item-${enfocarItem.current}`)
    enfocarItem.current = null
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    tarjeta?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'center' })
    tarjeta?.querySelector('textarea')?.focus({ preventScroll: true })
  }, [items])

  function limpiarError(clave) {
    setErrores((previos) => {
      if (!previos[clave]) return previos
      const siguientes = { ...previos }
      delete siguientes[clave]
      return siguientes
    })
  }

  function cambiarItem(id, cambios, campo) {
    setItems((previos) => previos.map((it) => (it.id === id ? { ...it, ...cambios } : it)))
    if (campo) limpiarError(`item-${id}-${campo}`)
  }

  function actualizarArchivosItem(id, archivos) {
    cambiarItem(id, { archivos })
  }

  function actualizarErroresAdjuntosItem(id, cantidad) {
    setItems((previos) => (
      previos.some((it) => it.id === id && it.erroresAdjuntos !== cantidad)
        ? previos.map((it) => (it.id === id ? { ...it, erroresAdjuntos: cantidad } : it))
        : previos
    ))
  }

  function mostrarToast(titulo, texto) {
    const id = nuevaClave()
    setToasts((previos) => [...previos, { id, titulo, texto }])
    temporizadores.current.push(setTimeout(() => {
      setToasts((previos) => previos.filter((t) => t.id !== id))
    }, 4000))
  }

  function agregarItem() {
    const item = nuevoItem()
    enfocarItem.current = item.id
    setItems((previos) => [...previos, item])
  }

  function quitarItem(item, indice) {
    setItems((previos) => previos.filter((it) => it.id !== item.id))
    if (item.detalle || item.precio || item.archivos.length || item.erroresAdjuntos) {
      mostrarToast(`Ítem ${indice + 1} quitado`, item.detalle.slice(0, 60) || 'Se quitó el ítem.')
    }
  }

  function cancelar() {
    const hayDatos = urgencia || fecha || obs || items.some((it) => (
      it.detalle || it.precio || it.categoriaTexto || it.archivos.length || it.erroresAdjuntos
    ))
    if (hayDatos) setConfirmarDescarte(true)
    else navigate('/solicitudes')
  }

  async function enviar(e) {
    e.preventDefault()
    if (enCurso.current) return

    const resultado = validar({ urgencia, fecha, items })
    setErrores(resultado.errores)
    if (resultado.lista.length > 0) {
      setAviso({ lista: resultado.lista })
      return
    }

    setAviso(null)
    enCurso.current = true
    const total = items.reduce((suma, it) => suma + it.archivos.length, 0)
    setEnvio({ etapa: 0, subidos: 0, total })

    const payload = {
      urgencia,
      fechaNecesaria: fecha,
      observaciones: obs.trim() || null,
      items: items.map((it) => ({
        tipo: it.tipo,
        detalle: it.detalle.trim(),
        cantidad: parseNum(it.cantidad),
        ...(it.categoria.nueva
        ? { categoriaNueva: it.categoria.nombre }
        : { categoriaId: it.categoria.id }),
        precioEstimado: parseNum(it.precio),
        monedaEstimada: it.moneda,
      })),
    }
    // La misma clave mientras no cambien los datos: un reintento no duplica la solicitud.
    const cuerpo = JSON.stringify(payload)
    if (intento.current?.cuerpo !== cuerpo) intento.current = { cuerpo, clave: nuevaClave() }

    let creada
    try {
      creada = await crearSolicitud(payload, intento.current.clave)
    } catch (error) {
      enCurso.current = false
      setEnvio(null)
      setAviso({
        mensaje: error.mensaje || 'No se pudo enviar la solicitud.',
        codigo: error.codigo,
      })
      return
    }

    const sinSubir = []
    let procesados = 0
    for (const [i, item] of items.entries()) {
      const itemId = creada.items?.[i]?.id ?? null
      for (const [j, file] of item.archivos.entries()) {
        procesados += 1
        setEnvio({ etapa: 1, subidos: procesados, total })
        const fallo = { idLocal: `${item.id}-${j}`, itemId, file, nombre: file.name }
        if (itemId == null) {
          sinSubir.push({ ...fallo, mensaje: 'El servidor no informó el ítem creado.', codigo: 'ITEM_SIN_ID' })
          continue
        }
        try {
          await subirAdjuntoItem(itemId, file)
        } catch (error) {
          sinSubir.push({ ...fallo, mensaje: error.mensaje, codigo: error.codigo })
        }
      }
    }

    setEnvio({ etapa: 2, subidos: total, total })
    await new Promise((resolver) => { setTimeout(resolver, 450) })
    setFallidos(sinSubir)
    setEnviada({ id: creada.id, urgencia, fecha, items })
    setEnvio(null)
  }

  async function reintentarAdjuntos() {
    setReintentando(true)
    for (const fallo of fallidos) {
      if (fallo.itemId == null) continue
      try {
        await subirAdjuntoItem(fallo.itemId, fallo.file)
        setFallidos((previos) => previos.filter((f) => f.idLocal !== fallo.idLocal))
      } catch (error) {
        setFallidos((previos) => previos.map((f) => (
          f.idLocal === fallo.idLocal ? { ...f, mensaje: error.mensaje, codigo: error.codigo } : f
        )))
      }
    }
    setReintentando(false)
  }

  function irAlError(e, destino) {
    e.preventDefault()
    const elemento = document.querySelector(destino)
    elemento?.focus({ preventScroll: true })
    elemento?.scrollIntoView({ block: 'center' })
  }

  if (enviada) {
    return (
      <div className="nueva-solicitud">
        <VistaExito
          enviada={enviada} fallidos={fallidos} reintentando={reintentando}
          onReintentar={reintentarAdjuntos} onCrearOtra={onCrearOtra}
        />
      </div>
    )
  }

  const totales = calcularTotales(items)
  const urgenciaElegida = URGENCIAS.find((u) => u.valor === urgencia)
  const textoTotales = MONEDAS.filter((m) => totales[m] != null)
    .map((m) => `${m} ${formatoMonto.format(totales[m])}`).join(' · ')
  const pasos = envio && [
    'Creando la solicitud',
    `Subiendo adjuntos (${envio.subidos} de ${envio.total})`,
    'Listo',
  ]

  return (
    // Un archivo soltado fuera de la zona no debe abrirse y hacer perder el formulario.
    <div className="nueva-solicitud" onDragOver={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}>
      <div className="pagina">
        <nav className="migas" aria-label="Ubicación">
          <Link to="/solicitudes">Mis solicitudes</Link><span aria-hidden="true">/</span><span>Nueva solicitud</span>
        </nav>
        <div className="encabezado">
          <div>
            <h1 className="titulo">Nueva solicitud</h1>
            <p className="bajada">Contá qué necesitás. Compras cotiza cada ítem, y si el monto lo requiere, pasa por aprobación antes de comprarse.</p>
          </div>
        </div>

        {aviso && (
          <div className="aviso aviso--error aviso--formulario" role="alert" tabIndex={-1} ref={avisoRef}>
            <IconoError />
            {aviso.lista ? (
              <div className="aviso__cuerpo">
                <strong>Revisá {aviso.lista.length === 1 ? '1 dato' : `${aviso.lista.length} datos`} antes de enviar</strong>
                <ul>
                  {aviso.lista.map((error) => (
                    <li key={error.resumen}>
                      <a href={error.destino.split(' ')[0]} onClick={(e) => irAlError(e, error.destino)}>{error.resumen}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <div className="aviso__cuerpo">
                  <strong>No pudimos enviar la solicitud</strong>
                  {aviso.mensaje} Tus datos siguen acá. <span className="codigo">{aviso.codigo}</span>
                </div>
                <button type="submit" form="form-nueva-solicitud" className="btn btn--secundario btn--chico">Reintentar</button>
              </>
            )}
          </div>
        )}

        <form className="grilla" id="form-nueva-solicitud" noValidate onSubmit={enviar}>
          <div className="columna">
            <section className="card" aria-labelledby="t-generales">
              <div className="card__cab">
                <div className="card__titulo"><span className="card__num">01</span><h2 id="t-generales">Datos de la solicitud</h2></div>
              </div>
              <div className="card__cuerpo">
                <fieldset
                  className={`urgencias${errores.urgencia ? ' invalido' : ''}`}
                  aria-describedby={errores.urgencia ? 'urgencia-err' : undefined}
                >
                  <legend>Urgencia <span className="req" aria-hidden="true">*</span></legend>
                  {URGENCIAS.map((u) => (
                    <label key={u.valor} className={`opcion-urg ${u.clase}`}>
                      <input
                        type="radio" name="urgencia" id={`urgencia-${u.valor}`} value={u.valor}
                        checked={urgencia === u.valor}
                        onChange={() => { setUrgencia(u.valor); limpiarError('urgencia') }}
                      />
                      <span className="opcion-urg__check" aria-hidden="true" />
                      <span className="opcion-urg__nombre"><BarrasUrgencia />{u.nombre}</span>
                      <span className="opcion-urg__desc">{u.descripcion}</span>
                    </label>
                  ))}
                </fieldset>
                {errores.urgencia && <span className="campo__error campo__error--urgencia" id="urgencia-err">{errores.urgencia}</span>}

                <div className="fila-campos">
                  <div className="campo">
                    <label htmlFor="fecha">Fecha necesaria <span className="req" aria-hidden="true">*</span></label>
                    <input
                      className="input" type="date" id="fecha" min={hoyISO()} value={fecha}
                      aria-invalid={errores.fecha ? true : undefined}
                      aria-describedby={errores.fecha ? 'fecha-err fecha-ayuda' : 'fecha-ayuda'}
                      onChange={(e) => { setFecha(e.target.value); limpiarError('fecha') }}
                    />
                    <span className="campo__ayuda" id="fecha-ayuda">El día que lo necesitás tener. Desde hoy en adelante.</span>
                    <ErrorCampo id="fecha-err" mensaje={errores.fecha} />
                  </div>
                </div>

                <div className="campo">
                  <label htmlFor="obs">Observaciones <span className="opcional">(opcional)</span></label>
                  <textarea
                    className="textarea" id="obs" value={obs} onChange={(e) => setObs(e.target.value)}
                    placeholder="Ej: entregar en el depósito de planta baja, coordinar con Juan."
                  />
                </div>
              </div>
            </section>

            <div className="columna">
              {items.map((item, i) => (
                <TarjetaItem
                  key={item.id} item={item} indice={i} unico={items.length === 1}
                  categorias={categorias} errores={errores}
                  onCambiar={(cambios, campo) => cambiarItem(item.id, cambios, campo)}
                  onQuitar={() => quitarItem(item, i)}
                  onArchivos={(nuevos) => actualizarArchivosItem(item.id, nuevos)}
                  onErroresAdjuntos={(cant) => actualizarErroresAdjuntosItem(item.id, cant)}
                />
              ))}
            </div>
            <button type="button" className="agregar" onClick={agregarItem}>
              <span aria-hidden="true">+</span> Agregar otro ítem
            </button>
          </div>

          <aside className="resumen" aria-labelledby="t-resumen">
            <div className="card">
              <div className="card__cab"><div className="card__titulo"><h2 id="t-resumen">Resumen</h2></div></div>
              <div className="card__cuerpo">
                <dl className="resumen__filas">
                  <div className="resumen__fila">
                    <dt>Urgencia</dt>
                    <dd>
                      {urgenciaElegida
                        ? <span className={`resumen__urgencia ${urgenciaElegida.clase}`}><BarrasUrgencia />{urgenciaElegida.nombre}</span>
                        : '—'}
                    </dd>
                  </div>
                  <div className="resumen__fila"><dt>Fecha necesaria</dt><dd className="num">{formatearFecha(fecha)}</dd></div>
                  <div className="resumen__fila"><dt>Ítems</dt><dd className="num">{items.length}</dd></div>
                </dl>
                <ul className="lista-items">
                  {items.map((item, i) => {
                    const precio = parseNum(item.precio)
                    return (
                      <li key={item.id}>
                        <span>{i + 1}. {item.detalle || <i className="sin-detalle">Sin detalle</i>}</span>
                        <span className="num">{Number.isNaN(precio) ? '—' : `${item.moneda} ${formatoMonto.format(precio)}`}</span>
                      </li>
                    )
                  })}
                </ul>
                <div className="totales">
                  <span className="totales__lbl">TOTAL ESTIMADO</span>
                  <Totales totales={totales} />
                  <span className="totales__nota">ARS y USD se muestran por separado: no se suman.</span>
                </div>
                <button type="submit" className="btn btn--acento btn--grande btn--ancho" disabled={Boolean(envio)}>Enviar solicitud</button>
                <button type="button" className="btn btn--fantasma btn--ancho" onClick={cancelar}>Cancelar</button>
              </div>
            </div>
          </aside>
        </form>
      </div>

      <div className="barra-movil">
        <div className="barra-movil__totales">
          <small>{items.length} {items.length === 1 ? 'ítem' : 'ítems'} · total estimado</small>
          <span>{textoTotales || '—'}</span>
        </div>
        <button type="button" className="btn btn--fantasma btn--chico" onClick={cancelar}>Cancelar</button>
        <button type="submit" form="form-nueva-solicitud" className="btn btn--acento" disabled={Boolean(envio)}>Enviar</button>
      </div>

      <Modal abierto={Boolean(envio)} aria-labelledby="m-enviando-t" onCancel={(e) => e.preventDefault()}>
        <div className="modal__cab"><h2 id="m-enviando-t">Enviando tu solicitud…</h2></div>
        <div className="modal__cuerpo">
          No cierres esta pestaña.
          {envio && (
            <ol className="pasos-envio" aria-live="polite">
              {pasos.map((texto, i) => {
                if (i === 1 && envio.total === 0) return null
                const estado = i < envio.etapa ? 'hecho' : i === envio.etapa ? 'activo' : ''
                return (
                  <li key={i} className={estado}>
                    <span className="ic">
                      {estado === 'hecho' && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                      {estado === 'activo' && <span className="spinner" />}
                    </span>
                    {texto}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </Modal>

      <Modal abierto={confirmarDescarte} aria-labelledby="m-descartar-t" onCerrar={() => setConfirmarDescarte(false)}>
        <div className="modal__cab"><h2 id="m-descartar-t">¿Descartar la solicitud?</h2></div>
        <div className="modal__cuerpo">Vas a perder los datos que cargaste. Todavía no se envió nada.</div>
        <div className="modal__pie">
          <button type="button" className="btn btn--secundario" onClick={() => setConfirmarDescarte(false)}>Seguir editando</button>
          <button type="button" className="btn btn--peligro" onClick={() => navigate('/solicitudes')}>Descartar</button>
        </div>
      </Modal>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast toast--info" role="status">
            <div><strong>{t.titulo}</strong><span>{t.texto}</span></div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function NuevaSolicitud() {
  // "Crear otra" cambia la key y arranca el formulario desde cero.
  const [version, setVersion] = useState(0)
  return <Formulario key={version} onCrearOtra={() => setVersion((v) => v + 1)} />
}
