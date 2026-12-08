import { useEffect, useRef, useState } from 'react'
import {
  descargarAdjuntoCotizacion, listarAdjuntosCotizacion, subirAdjuntoCotizacion,
} from '../api/compras.js'
import {
  descargarAdjuntoItem, listarAdjuntosItem, subirAdjuntoItem,
} from '../api/solicitudes.js'
import {
  ACCEPT_ADJUNTO, formatearTamanoAdjunto, obtenerEtiquetaExt, obtenerTipoAdjunto,
  validarArchivoAdjunto,
} from '../utils/adjunto.js'
import './Adjuntos.css'

const API = {
  item: { listar: listarAdjuntosItem, subir: subirAdjuntoItem, descargar: descargarAdjuntoItem },
  cotizacion: {
    listar: listarAdjuntosCotizacion, subir: subirAdjuntoCotizacion, descargar: descargarAdjuntoCotizacion,
  },
}

// Solo estos tipos se muestran en una pestaña: un blob: hereda el origen de la app,
// así que cualquier otro contenido (por ejemplo HTML) se descarga en lugar de abrirse.
const TIPOS_VISUALIZABLES = ACCEPT_ADJUNTO.split(',')

export async function abrirAdjuntoBlob({
  tipo = 'item', adjuntoId, archivoLocal = null, nombre = 'archivo',
}) {
  // La pestaña se abre antes del await para que el navegador la asocie al clic.
  // No se usa 'noopener' en window.open porque con él siempre devuelve null.
  const ventana = window.open('', '_blank')
  if (ventana) ventana.opener = null

  try {
    const blob = archivoLocal ?? await API[tipo].descargar(adjuntoId)
    const url = URL.createObjectURL(blob)

    if (ventana && !ventana.closed && TIPOS_VISUALIZABLES.includes(blob.type.split(';')[0])) {
      ventana.location.replace(url)
    } else {
      ventana?.close()
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = nombre
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
    }

    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    ventana?.close()
    throw error
  }
}

function normalizar(dto) {
  return {
    clave: `remoto-${dto.id}`,
    estado: 'subido',
    id: dto.id,
    nombre: dto.nombreArchivo ?? dto.nombre ?? dto.filename ?? 'archivo',
    tamano: dto.tamanoBytes ?? dto.tamano ?? dto.peso ?? dto.size ?? null,
    contentType: dto.contentType ?? dto.tipoContenido ?? dto.mimeType ?? '',
  }
}

function unirPorId(...listas) {
  return [...new Map(listas.flat().map((dto) => [dto.id, dto])).values()]
}

let secuencia = 0
const clavesDeArchivo = new WeakMap()

function claveDeArchivo(file) {
  if (!clavesDeArchivo.has(file)) clavesDeArchivo.set(file, `local-${++secuencia}`)
  return clavesDeArchivo.get(file)
}

function entradaLocal(file, extra) {
  return {
    clave: claveDeArchivo(file),
    file,
    nombre: file.name,
    tamano: file.size,
    contentType: file.type,
    ...extra,
  }
}

function Icono({ nombre }) {
  const trazos = {
    subir: <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
    documento: <path d="M7 3h7l5 5v13H7zM14 3v5h5" />,
    clip: <path d="M21 12.5l-8.5 8.5a5 5 0 01-7-7L14 5.5a3.3 3.3 0 014.7 4.7L10.2 18.7a1.7 1.7 0 01-2.4-2.4L15.5 8.6" />,
    reintentar: <path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7" />,
    quitar: <path d="M6 6l12 12M18 6L6 18" />,
  }
  return (
    <svg
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
    >
      {trazos[nombre]}
    </svg>
  )
}

/**
 * Con entidadId sube cada archivo apenas se elige.
 * Sin entidadId trabaja en memoria: archivosMemoria es un array de File (solo los válidos)
 * y el padre los sube después de crear la entidad.
 */
export default function Adjuntos(props) {
  // La key reinicia el estado interno si el componente pasa a mostrar otra entidad.
  return <AdjuntosDeEntidad key={`${props.tipo ?? 'item'}-${props.entidadId ?? 'memoria'}`} {...props} />
}

function AdjuntosDeEntidad({
  tipo = 'item',
  entidadId = null,
  soloLectura = false,
  multiple = true,
  adjuntosIniciales = null,
  cargarAlMontar = false,
  archivosMemoria = null,
  onChangeArchivosMemoria = null,
  onCambio = null,
  onError = null,
  onChangeErrores = null,
  textoVacio = 'Sin adjuntos',
  compacto = false,
  modoClip = false,
}) {
  const enMemoria = entidadId == null
  const debeCargar = cargarAlMontar && !enMemoria

  const [cargados, setCargados] = useState(null)
  const [errorCarga, setErrorCarga] = useState(null)
  const [intentoCarga, setIntentoCarga] = useState(0)
  const [subidos, setSubidos] = useState([])
  const [locales, setLocales] = useState([]) // subiendo o con error
  const [abriendo, setAbriendo] = useState(() => new Set())
  const [erroresVer, setErroresVer] = useState({})
  const [arrastrando, setArrastrando] = useState(false)

  const base = cargados ?? adjuntosIniciales ?? []
  const remotos = unirPorId(base, subidos).map(normalizar)
  const pendientes = enMemoria
    ? (archivosMemoria ?? []).map((file) => entradaLocal(file, { estado: 'pendiente' }))
    : []
  const entradas = [...remotos, ...pendientes, ...locales]

  const cargando = debeCargar && cargados === null && !errorCarga
  const puedeAgregar = !soloLectura && (!enMemoria || onChangeArchivosMemoria != null)

  // Valores vigentes para las promesas que terminan después de varios renders.
  const vigente = useRef({ base, onCambio, onError, onChangeErrores })
  useEffect(() => {
    vigente.current = { base, onCambio, onError, onChangeErrores }
  })
  const subidosRef = useRef([])

  const cantidadErrores = locales.filter((e) => e.estado === 'error').length
  useEffect(() => {
    vigente.current.onChangeErrores?.(cantidadErrores)
  }, [cantidadErrores])

  useEffect(() => {
    if (!debeCargar) return undefined
    let activo = true
    API[tipo].listar(entidadId)
      .then((lista) => {
        if (!activo) return
        if (!Array.isArray(lista)) throw new Error('Respuesta inesperada')
        setCargados(lista)
        vigente.current.onCambio?.(unirPorId(lista, subidosRef.current).map(normalizar))
      })
      .catch((error) => {
        if (!activo) return
        const mensaje = error.mensaje || 'No se pudieron cargar los adjuntos'
        setErrorCarga(mensaje)
        vigente.current.onError?.(mensaje)
      })
    return () => { activo = false }
  }, [debeCargar, tipo, entidadId, intentoCarga])

  function reintentarCarga() {
    setErrorCarga(null)
    setIntentoCarga((n) => n + 1)
  }

  async function subir(file) {
    const clave = claveDeArchivo(file)
    const entrada = entradaLocal(file, { estado: 'subiendo' })
    setLocales((previas) => (
      previas.some((e) => e.clave === clave)
        ? previas.map((e) => (e.clave === clave ? entrada : e))
        : [...previas, entrada]
    ))

    let dto
    try {
      dto = await API[tipo].subir(entidadId, file)
    } catch (error) {
      const mensaje = error.mensaje || 'No se pudo subir el archivo'
      setLocales((previas) => previas.map((e) => (
        e.clave === clave ? { ...e, estado: 'error', error: mensaje, reintentable: true } : e
      )))
      vigente.current.onError?.(mensaje)
      return
    }

    subidosRef.current = [...subidosRef.current, dto]
    setSubidos(subidosRef.current)
    setLocales((previas) => previas.filter((e) => e.clave !== clave))
    vigente.current.onCambio?.(unirPorId(vigente.current.base, subidosRef.current).map(normalizar))
  }

  function agregar(listaDeArchivos) {
    if (!puedeAgregar) return
    const archivos = Array.from(listaDeArchivos ?? []).slice(0, multiple ? undefined : 1)
    if (archivos.length === 0) return

    const validos = []
    const invalidos = []
    for (const original of archivos) {
      // Copia para que cada selección tenga su propia clave, aun si se repite el mismo File.
      const file = new File([original], original.name, {
        type: original.type, lastModified: original.lastModified,
      })
      const error = validarArchivoAdjunto(file)
      if (error) invalidos.push(entradaLocal(file, { estado: 'error', error, reintentable: false }))
      else validos.push(file)
    }

    setLocales((previas) => [...(multiple ? previas : previas.filter((e) => e.estado === 'subiendo')), ...invalidos])
    // En modo clip no hay lista donde leer el motivo: también se avisa al padre.
    if (modoClip && invalidos.length > 0) onError?.(invalidos[0].error)

    if (validos.length === 0) return
    if (enMemoria) {
      onChangeArchivosMemoria(multiple ? [...(archivosMemoria ?? []), ...validos] : validos)
    } else {
      validos.forEach(subir)
    }
  }

  function quitar(entrada) {
    if (entrada.estado === 'pendiente') {
      onChangeArchivosMemoria?.((archivosMemoria ?? []).filter((file) => file !== entrada.file))
    } else {
      setLocales((previas) => previas.filter((e) => e.clave !== entrada.clave))
    }
  }

  async function ver(entrada) {
    const { clave } = entrada
    setAbriendo((previas) => new Set(previas).add(clave))
    setErroresVer((previos) => ({ ...previos, [clave]: null }))
    try {
      await abrirAdjuntoBlob({ tipo, adjuntoId: entrada.id, nombre: entrada.nombre })
    } catch (error) {
      const mensaje = error.mensaje || 'No se pudo abrir el archivo'
      setErroresVer((previos) => ({ ...previos, [clave]: mensaje }))
      vigente.current.onError?.(mensaje)
    } finally {
      setAbriendo((previas) => {
        const siguientes = new Set(previas)
        siguientes.delete(clave)
        return siguientes
      })
    }
  }

  const eventosArrastre = {
    onDragEnter: (e) => { e.preventDefault(); setArrastrando(true) },
    onDragOver: (e) => { e.preventDefault(); setArrastrando(true) },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setArrastrando(false)
    },
    onDrop: (e) => {
      e.preventDefault()
      setArrastrando(false)
      agregar(e.dataTransfer.files)
    },
  }

  const input = (
    <input
      type="file"
      className="sr-only"
      accept={ACCEPT_ADJUNTO}
      multiple={multiple}
      aria-label={multiple ? 'Adjuntar archivos' : 'Adjuntar archivo'}
      onChange={(e) => {
        agregar(e.target.files)
        e.target.value = ''
      }}
    />
  )

  if (modoClip) {
    if (cargando) {
      return (
        <span className="adjuntos-clips">
          <button type="button" className="adjunto-clip" disabled aria-label="Cargando adjuntos">
            <span className="adjunto-spinner" />
          </button>
        </span>
      )
    }
    if (errorCarga) {
      return (
        <span className="adjuntos-clips">
          <button
            type="button" className="adjunto-clip adjunto-clip--error"
            title={errorCarga} aria-label={`${errorCarga}. Reintentar`} onClick={reintentarCarga}
          >
            <Icono nombre="reintentar" />
          </button>
        </span>
      )
    }
    return (
      <span className="adjuntos-clips">
        {entradas.map((entrada) => {
          if (entrada.estado === 'subido') {
            const ocupado = abriendo.has(entrada.clave)
            const error = erroresVer[entrada.clave]
            const etiqueta = ocupado ? `Abriendo ${entrada.nombre}…` : `Ver ${entrada.nombre}`
            return (
              <button
                key={entrada.clave} type="button"
                className={`adjunto-clip${error ? ' adjunto-clip--error' : ''}`}
                disabled={ocupado} title={error ?? etiqueta} aria-label={etiqueta}
                onClick={() => ver(entrada)}
              >
                {ocupado ? <span className="adjunto-spinner" /> : <Icono nombre="documento" />}
              </button>
            )
          }
          if (entrada.estado === 'subiendo') {
            return (
              <button
                key={entrada.clave} type="button" className="adjunto-clip" disabled
                title="Subiendo…" aria-label={`Subiendo ${entrada.nombre}…`}
              >
                <span className="adjunto-spinner" />
              </button>
            )
          }
          const hayError = entrada.estado === 'error'
          const clase = `adjunto-clip${hayError ? ' adjunto-clip--error' : ''}`
          return (
            <span key={entrada.clave} className="adjuntos-clips">
              {entrada.reintentable && (
                <button
                  type="button" className={clase} title={`${entrada.error} Reintentar`}
                  aria-label={`Reintentar la subida de ${entrada.nombre}`}
                  onClick={() => subir(entrada.file)}
                >
                  <Icono nombre="reintentar" />
                </button>
              )}
              {!soloLectura && (
                <button
                  type="button" className={clase}
                  title={hayError ? `${entrada.error} Descartar` : `Quitar ${entrada.nombre}`}
                  aria-label={hayError ? `Descartar ${entrada.nombre}` : `Quitar ${entrada.nombre}`}
                  onClick={() => quitar(entrada)}
                >
                  <Icono nombre="quitar" />
                </button>
              )}
            </span>
          )
        })}
        {entradas.length === 0 && puedeAgregar && (
          <label
            className={`adjunto-clip adjunto-clip--falta${arrastrando ? ' is-arrastrando' : ''}`}
            title="Adjuntar presupuesto"
            {...eventosArrastre}
          >
            <Icono nombre="clip" />
            {input}
          </label>
        )}
        {entradas.length === 0 && !puedeAgregar && <span className="sr-only">{textoVacio}</span>}
      </span>
    )
  }

  return (
    <div className="adjuntos">
      {puedeAgregar && (
        <label
          className={[
            'adjuntos-zona',
            compacto && 'adjuntos-zona--compacta',
            arrastrando && 'is-arrastrando',
          ].filter(Boolean).join(' ')}
          {...eventosArrastre}
        >
          {compacto ? (
            <>
              <Icono nombre="clip" />
              <span>
                {tipo === 'cotizacion' ? 'Adjuntar presupuesto (PDF o imagen)' : 'Adjuntar archivo (PDF o imagen)'}
                <span className="adjuntos-zona__opcional"> · opcional</span>
              </span>
            </>
          ) : (
            <>
              <Icono nombre="subir" />
              <span>
                <strong>{multiple ? 'Arrastrá archivos' : 'Arrastrá un archivo'}</strong> o {multiple ? 'elegilos' : 'elegilo'}
              </span>
              <small>PDF, JPG o PNG · hasta 10 MB</small>
            </>
          )}
          {input}
        </label>
      )}

      {cargando && (
        <p className="adjuntos-estado" role="status">
          <span className="adjunto-spinner" /> Cargando adjuntos…
        </p>
      )}

      {errorCarga && (
        <p className="adjuntos-estado adjuntos-estado--error" role="alert">
          {errorCarga}
          <button type="button" className="adjunto-boton" onClick={reintentarCarga}>Reintentar</button>
        </p>
      )}

      {entradas.length > 0 && (
        <ul className={`adjuntos-lista${puedeAgregar ? '' : ' adjuntos-lista--sin-margen'}`}>
          {entradas.map((entrada) => {
            const { estado, nombre } = entrada
            const ocupado = abriendo.has(entrada.clave)
            const error = estado === 'error' ? entrada.error : erroresVer[entrada.clave]
            const peso = formatearTamanoAdjunto(entrada.tamano)
            let detalle = peso
            if (estado === 'pendiente') detalle = `${peso} · se sube al enviar`
            if (estado === 'subiendo') detalle = 'Subiendo…'

            return (
              <li key={entrada.clave} className={`adjunto-item adjunto-item--${estado}`}>
                <span
                  className={`adjunto-item__tipo adjunto-item__tipo--${obtenerTipoAdjunto(nombre, entrada.contentType)}`}
                  aria-hidden="true"
                >
                  {obtenerEtiquetaExt(nombre, entrada.contentType)}
                </span>
                <div className="adjunto-item__info">
                  <strong title={nombre}>{nombre}</strong>
                  {error
                    ? <span className="adjunto-item__error" role="alert">{error}</span>
                    : <span>{detalle}</span>}
                </div>
                <div className="adjunto-item__acciones">
                  {estado === 'subiendo' && <span className="adjunto-spinner" aria-hidden="true" />}
                  {estado === 'subido' && (
                    <button
                      type="button" className="adjunto-boton" disabled={ocupado}
                      aria-label={ocupado ? undefined : `Ver ${nombre}`} onClick={() => ver(entrada)}
                    >
                      {ocupado ? 'Abriendo…' : 'Ver'}
                    </button>
                  )}
                  {estado === 'error' && entrada.reintentable && !soloLectura && (
                    <button type="button" className="adjunto-boton" onClick={() => subir(entrada.file)}>
                      Reintentar
                    </button>
                  )}
                  {(estado === 'pendiente' || estado === 'error') && !soloLectura && (
                    <button
                      type="button" className="adjunto-boton"
                      aria-label={`${estado === 'error' ? 'Descartar' : 'Quitar'} ${nombre}`}
                      onClick={() => quitar(entrada)}
                    >
                      {estado === 'error' ? 'Descartar' : 'Quitar'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {entradas.length === 0 && !puedeAgregar && !cargando && !errorCarga && (
        <p className="adjuntos-estado adjuntos-estado--vacio">{textoVacio}</p>
      )}
    </div>
  )
}
