import { useEffect, useId, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { obtenerAprobacion } from '../../api/aprobaciones.js'
import { cancelarItem, cancelarSolicitud, editarItem, obtenerSolicitud } from '../../api/solicitudes.js'
import Adjuntos from '../../components/Adjuntos.jsx'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import PaginaEstado from '../../components/PaginaEstado.jsx'
import './DetalleSolicitud.css'

const INTERVALO_VIVO_MS = 15000

/* ============================================================
   Formato
   ============================================================ */
const nf = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const nfCantidad = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 })
const dos = (n) => String(n).padStart(2, '0')

// LocalDate / LocalDateTime llegan sin zona: se interpretan como hora local
// (new Date('2026-11-24') los correría un día por UTC).
function parseFecha(valor) {
  if (!valor) return null
  const texto = String(valor)
  const conZona = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto) && texto.includes('T')
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(texto)
  if (m && !conZona) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0))
  const d = new Date(texto)
  return Number.isNaN(d.getTime()) ? null : d
}
const fechaCorta = (d) => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)}`
const hora = (d) => `${dos(d.getHours())}:${dos(d.getMinutes())}`
const fechaHora = (d) => `${fechaCorta(d)} ${hora(d)}`
const diaMes = (d) => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}`

function diasVencida(fechaNecesaria) {
  const f = parseFecha(fechaNecesaria)
  if (!f) return 0
  const hoy = new Date()
  const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  const f0 = new Date(f.getFullYear(), f.getMonth(), f.getDate())
  return Math.max(0, Math.round((hoy0 - f0) / 86400000))
}

// Acepta "1.234,56", "1234,56" y "1234.56".
function parseNumero(texto) {
  const t = String(texto ?? '').trim().replace(/\s/g, '')
  if (!t) return NaN
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'))
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  return Number(t)
}

const capitalizar = (s) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : '')
const etiquetaTipo = (tipo) => capitalizar(String(tipo ?? 'PRODUCTO'))

/* ============================================================
   Íconos, badges y piezas chicas
   ============================================================ */
const IC = {
  circulo: <circle cx="12" cy="12" r="7" />,
  reloj: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  checks: <><circle cx="12" cy="12" r="8" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></>,
  cruz: <path d="M6 6l12 12M18 6L6 18" />,
  barra: <><circle cx="12" cy="12" r="8" /><path d="M7 17L17 7" /></>,
  flecha: <path d="M5 12h12M13 7l5 5-5 5" />,
  punto: <circle cx="12" cy="12" r="4" fill="currentColor" />,
  saltar: <path d="M5 7l5 5-5 5M12 7l5 5-5 5" />,
  espera: <><circle cx="6" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="18" cy="12" r="1" /></>,
  candado: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
}

// clave -> [modificador CSS, etiqueta, ícono]
const B = {
  // EstadoItem
  PENDIENTE: ['pendiente', 'Pendiente', 'circulo'],
  EN_COTIZACION: ['gestion', 'En gestión', 'reloj'],
  COMPRADO: ['comprado', 'Comprado', 'check'],
  RECHAZADO: ['rechazado', 'Rechazado', 'cruz'],
  CANCELADO: ['cancelado', 'Cancelado', 'barra'],
  // EstadoSolicitud
  EN_REVISION: ['revision', 'En revisión', 'reloj'],
  LISTA: ['lista', 'Lista', 'checks'],
  CERRADA: ['cerrada', 'Cerrada', 'candado'],
  CANCELADA: ['cancelada', 'Cancelada', 'barra'],
  // Cadena de aprobación
  CADENA_EN_CURSO: ['curso', 'En curso', 'flecha'],
  CADENA_APROBADA: ['aprobada', 'Aprobada', 'check'],
  CADENA_RECHAZADA: ['rechazada', 'Rechazada', 'cruz'],
  CADENA_CANCELADA: ['cancelada', 'Cancelada', 'barra'],
  // Paso
  P_ACTIVO: ['activo', 'Le toca', 'punto'],
  P_ESPERA: ['espera', 'Aún no le toca', 'espera'],
  P_APROBADO: ['aprobado', 'Aprobado', 'check'],
  P_RECHAZADO: ['rechazado', 'Rechazado', 'cruz'],
  P_OMITIDO: ['omitido', 'Omitido', 'saltar'],
  P_CANCELADO: ['cancelado', 'Cancelado', 'barra'],
}

function Badge({ k }) {
  const [clase, texto, icono] = B[k] ?? ['pendiente', String(k ?? '—'), 'circulo']
  return (
      <span className={`badge badge--${clase}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{IC[icono]}</svg>
        {texto}
    </span>
  )
}

function Urgencia({ valor }) {
  const clave = String(valor ?? '').toLowerCase()
  if (!['alta', 'media', 'baja'].includes(clave)) return <span>—</span>
  return (
      <span className={`urg urg--${clave}`}>
      <span className="urg__barras" aria-hidden="true"><i /><i /><i /></span>
        {capitalizar(clave)}
    </span>
  )
}

function Precio({ monto, moneda, clase = '' }) {
  if (monto == null) return <span className="precio precio--vacio">—</span>
  return (
      <span className={`precio ${clase}`.trim()}>
      <span className="precio__mon">{moneda}</span>{nf.format(monto)}
    </span>
  )
}

const ICONOS_AVISO = {
  alerta: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  exito: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5h.01" /></>,
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
}

/* ============================================================
   Normalización de datos (tolera variantes del DTO)
   ============================================================ */
function normalizarSolicitud(s) {
  const nombre = (valor, plano) => (
      valor?.nombre ?? plano ?? (typeof valor === 'string' ? valor : null)
  )
  return {
    ...s,
    solicitanteNombre: nombre(s.solicitante, s.solicitanteNombre) ?? '—',
    sectorNombre: nombre(s.sector, s.sectorNombre) ?? '',
    items: Array.isArray(s.items) ? s.items : [],
  }
}

const ESTADOS_PASO = {
  APROBADO: 'P_APROBADO', RECHAZADO: 'P_RECHAZADO', OMITIDO: 'P_OMITIDO', CANCELADO: 'P_CANCELADO',
  ACTIVO: 'P_ACTIVO', ESPERA: 'P_ESPERA', EN_ESPERA: 'P_ESPERA', PENDIENTE: 'P_ESPERA',
}

function estadoPaso(p) {
  const raw = String(p.estado ?? '').toUpperCase().replace(/^P_/, '')
  if (p.activo === true && ['', 'PENDIENTE', 'ACTIVO'].includes(raw)) return 'P_ACTIVO'
  return ESTADOS_PASO[raw] ?? (p.activo ? 'P_ACTIVO' : 'P_ESPERA')
}

function normalizarPaso(p) {
  const fecha = parseFecha(p.resueltoEn ?? p.decididoEn ?? p.fechaResolucion ?? p.fecha)
  const rol = typeof p.rol === 'object' ? p.rol?.nombre : p.rol
  const sector = typeof p.sector === 'object' ? p.sector?.nombre : p.sector
  return {
    quien: p.nombre ?? p.aprobadorNombre ?? p.aprobador?.nombre ?? rol ?? p.rolNombre
        ?? sector ?? p.sectorNombre ?? 'Aprobador',
    tipo: p.tipo ?? p.tipoAprobador ?? (rol || p.rolNombre ? 'ROL' : sector || p.sectorNombre ? 'SECTOR' : ''),
    est: estadoPaso(p),
    por: p.decididoPorNombre ?? p.resueltoPor ?? p.decididoPor ?? p.aprobadoPor ?? p.usuarioNombre ?? null,
    cuando: fecha ? `${diaMes(fecha)} ${hora(fecha)}` : null,
    motivo: p.motivo ?? p.motivoRechazo ?? null,
    nota: p.nota ?? null,
  }
}

// Devuelve { estado, regla, pasos: [[orden, [paso, ...]], ...] } o null.
// Acepta pasos planos (se agrupan por `orden`: mismo orden = en paralelo)
// o ya agrupados (aprobadores / participantes / paralelo / pasos).
function normalizarCadena(d) {
  if (!d) return null
  const crudos = d.pasos ?? d.cadena?.pasos ?? []
  const grupos = new Map()
  crudos.forEach((p, i) => {
    const hijos = p.aprobadores ?? p.participantes ?? p.paralelo ?? (Array.isArray(p.pasos) ? p.pasos : null)
    const orden = p.orden ?? i + 1
    grupos.set(orden, [...(grupos.get(orden) ?? []), ...(hijos ?? [p]).map(normalizarPaso)])
  })
  const pasos = [...grupos.entries()].sort((a, b) => a[0] - b[0])
  const todos = pasos.flatMap(([, g]) => g)
  const raw = String(d.estado ?? d.estadoAprobacion ?? '').toUpperCase()
  const clave = raw.startsWith('CADENA_') ? raw : `CADENA_${raw}`
  let estado = clave
  if (!B[clave]) {
    if (todos.some((p) => p.est === 'P_RECHAZADO')) estado = 'CADENA_RECHAZADA'
    else if (todos.length && todos.every((p) => ['P_APROBADO', 'P_OMITIDO'].includes(p.est))) estado = 'CADENA_APROBADA'
    else estado = 'CADENA_EN_CURSO'
  }
  const r = d.regla ?? d.reglaAplicada ?? d.reglaNombre ?? d.cadena?.regla ?? null
  return { estado, regla: r && typeof r === 'object' ? (r.descripcion ?? r.nombre ?? null) : r, pasos }
}

function colorEvento(e, tipo) {
  if (e.color) return e.color
  if (/RECHAZ|CANCEL|QUIT/.test(tipo)) return 'rojo'
  if (/COMPR|CRE|LISTA|CERRAD/.test(tipo)) return 'verde'
  if (/APROB|PRECIO|PASO/.test(tipo)) return 'naranja'
  return ''
}

// El DTO actual (SolicitudDetalleResponse) no trae historial: si el backend lo suma como
// `historial` o `eventos` se muestra; si no, queda solo el evento de creación.
function normalizarHistorial(s) {
  const crudo = Array.isArray(s.historial) ? s.historial : Array.isArray(s.eventos) ? s.eventos : null
  const lista = (crudo ?? []).map((e, i) => {
    const tipo = String(e.tipo ?? e.evento ?? '').toUpperCase()
    const antes = e.valorAnterior ?? e.antes ?? null
    const despues = e.valorNuevo ?? e.despues ?? null
    const actor = e.usuarioNombre ?? e.actor ?? e.usuario?.nombre ?? (typeof e.usuario === 'string' ? e.usuario : null)
    return {
      clave: e.id ?? `h-${i}`,
      fecha: parseFecha(e.fecha ?? e.fechaHora ?? e.creadoEn ?? e.creadaEn ?? e.ocurridoEn),
      itemId: e.itemId ?? e.item?.id ?? null,
      actor,
      texto: e.descripcion ?? e.texto ?? e.detalle ?? e.mensaje ?? tipo,
      color: colorEvento(e, tipo),
      cambio: antes != null || despues != null ? [String(antes ?? '—'), String(despues ?? '—')] : null,
      nota: e.motivo ?? e.nota ?? e.comentario ?? null,
    }
  })
  const creada = parseFecha(s.creadaEn)
  if (!crudo && creada) {
    lista.push({
      clave: 'creacion', fecha: creada, itemId: null, actor: s.solicitanteNombre, color: 'verde', cambio: null, nota: null,
      texto: `creó la solicitud con ${s.items.length} ${s.items.length === 1 ? 'ítem' : 'ítems'}.`,
    })
  }
  return lista.sort((a, b) => (b.fecha?.getTime() ?? 0) - (a.fecha?.getTime() ?? 0))
}

const firmaItem = (it) => [it.estado, it.precioTotal, it.monedaTotal, it.estadoAprobacion, it.version].join('|')
const resuelto = (it) => ['COMPRADO', 'RECHAZADO', 'CANCELADO'].includes(it.estado)

/* ============================================================
   Cadena de aprobación
   ============================================================ */
function Pasos({ cadena }) {
  const nodo = {
    P_APROBADO: ['paso--hecho', IC.check], P_RECHAZADO: ['paso--rechazado', IC.cruz], P_ACTIVO: ['paso--activo', null],
    P_OMITIDO: ['paso--omitido', null], P_CANCELADO: ['paso--omitido', null], P_ESPERA: ['', null],
  }
  return (
      <ol className="pasos">
        {cadena.pasos.map(([orden, grupo]) => {
          const est = grupo.some((p) => p.est === 'P_RECHAZADO') ? 'P_RECHAZADO'
              : grupo.some((p) => p.est === 'P_ACTIVO') ? 'P_ACTIVO'
                  : grupo.every((p) => p.est === 'P_APROBADO') ? 'P_APROBADO' : grupo[0].est
          const [clase, svg] = nodo[est] ?? ['', null]
          return (
              <li key={orden} className={`paso ${clase}`.trim()}>
            <span className="paso__nodo" aria-hidden="true">
              {svg ? <svg viewBox="0 0 24 24">{svg}</svg> : orden}
            </span>
                <div>
                  {grupo.length > 1 && <div className="paralelo">EN PARALELO</div>}
                  <div className="paso__grupo">
                    {grupo.map((p, i) => {
                      const detalle = p.por
                          ? [p.por, p.cuando].filter(Boolean).join(' · ')
                          : (p.nota ?? (p.est === 'P_CANCELADO' ? 'Se canceló con la solicitud' : ''))
                      return (
                          <div key={i} className={`paso__caja${p.est === 'P_ACTIVO' ? ' paso__caja--activa' : ''}`}>
                            <div className="paso__fila">
                              <span className="paso__quien">{p.quien} {p.tipo && <span className="codigo">{p.tipo}</span>}</span>
                              <Badge k={p.est} />
                            </div>
                            {detalle && <div className="paso__det">{detalle}</div>}
                            {p.motivo && <div className="paso__motivo">“{p.motivo}”</div>}
                          </div>
                      )
                    })}
                  </div>
                </div>
              </li>
          )
        })}
      </ol>
  )
}

function CadenaItem({ item, abierto }) {
  const [reintento, setReintento] = useState(0)
  const [remota, setRemota] = useState({ paraClave: null, datos: null, error: null })
  const embebida = item.cadena ? normalizarCadena(item.cadena) : null
  const hayEmbebida = embebida != null
  const tienePrecio = item.precioTotal != null
  const itemId = item.id
  // "Cargando" se deriva: hasta que no llega la respuesta de este ítem / intento, `paraClave` no coincide.
  const claveIntento = `${itemId}|${reintento}`
  const cargando = tienePrecio && !hayEmbebida && abierto && remota.paraClave !== claveIntento
  const errorRemoto = cargando ? null : remota.error

  // La cadena se pide recién cuando el ítem se abre y vuelve a pedirse si cambia algo relevante
  // (precio, estado del ítem o de la aprobación), así el polling del padre la mantiene al día.
  useEffect(() => {
    if (hayEmbebida || !abierto || !tienePrecio) return undefined
    let activo = true
    obtenerAprobacion(itemId)
        .then((datos) => { if (activo) setRemota({ paraClave: claveIntento, datos: normalizarCadena(datos), error: null }) })
        .catch((error) => {
          if (!activo) return
          // 404: la cadena todavía no existe.
          setRemota({ paraClave: claveIntento, datos: null, error: error?.status === 404 ? null : error })
        })
    return () => { activo = false }
  }, [abierto, hayEmbebida, itemId, tienePrecio, item.estado, item.estadoAprobacion, item.precioTotal, item.monedaTotal, claveIntento])

  const cadena = embebida ?? (tienePrecio ? remota.datos : null)
  const vacia = 'Todavía no hay cadena. Se arma cuando Compras fije el precio total del ítem, según el monto.'
  let cuerpo
  if (!tienePrecio && !embebida) {
    cuerpo = <div className="cadena__vacia">{vacia}</div>
  } else if (!cadena && errorRemoto) {
    cuerpo = (
        <div className="cadena__vacia cadena__vacia--error" role="alert">
          {errorRemoto.status === 403 ? 'No tenés permiso para ver la cadena de aprobación.' : (errorRemoto.mensaje ?? 'No se pudo cargar la cadena.')}
          {errorRemoto.status !== 403 && (
              <button type="button" className="btn btn--secundario btn--chico" onClick={() => setReintento((n) => n + 1)}>Reintentar</button>
          )}
        </div>
    )
  } else if (!cadena && (cargando || !abierto)) {
    cuerpo = <div className="cadena__vacia" role="status"><span className="esq" style={{ width: '60%' }} /></div>
  } else if (!cadena) {
    cuerpo = <div className="cadena__vacia">{vacia}</div>
  } else if (cadena.pasos.length === 0) {
    cuerpo = <div className="cadena__vacia">Este monto no necesita aprobación: Compras puede comprarlo directamente.</div>
  } else {
    cuerpo = <Pasos cadena={cadena} />
  }

  const conPasos = cadena && cadena.pasos.length > 0
  return (
      <div className="cadena">
        <div className="cadena__cab">
          <div>
            <p className="sub">Cadena de aprobación</p>
            {conPasos && cadena.regla && <span className="cadena__regla">Regla: <b>{cadena.regla}</b></span>}
          </div>
          {conPasos && <Badge k={cadena.estado} />}
        </div>
        {cuerpo}
      </div>
  )
}

/* ============================================================
   Ítem
   ============================================================ */
function Resultado({ item, esperaAprobacion }) {
  const encargado = item.encargadoNombre ?? item.encargado?.nombre ?? (typeof item.encargado === 'string' ? item.encargado : null)
      ?? item.gestionadoPor ?? null
  switch (item.estado) {
    case 'COMPRADO':
      return (
          <div className="resultado resultado--ok">
            <strong>Comprado</strong>
            <span>Proveedor: <b>{item.proveedorComprado ?? '—'}</b></span>
          </div>
      )
    case 'RECHAZADO':
      return (
          <div className="resultado resultado--no">
            <strong>Rechazado{item.rechazadoPor ? ` por ${item.rechazadoPor}` : ''}</strong>
            {item.motivoRechazo && <span>“{item.motivoRechazo}”</span>}
          </div>
      )
    case 'EN_COTIZACION':
      return (
          <div className="resultado resultado--info">
            <strong>En gestión</strong>
            <span>
            {encargado ? <>Lo está gestionando <b>{encargado}</b>.</> : 'Compras lo está gestionando.'}
              {esperaAprobacion ? ' Espera aprobación para comprarse.' : ''}
          </span>
          </div>
      )
    case 'CANCELADO':
      return <div className="resultado resultado--neutro"><strong>Cancelado</strong><span>No se va a gestionar.</span></div>
    default:
      return (
          <div className="resultado resultado--pendiente">
            <strong>Pendiente</strong>
            <span>Compras todavía no lo tomó. Mientras tanto lo podés editar o quitar.</span>
          </div>
      )
  }
}

function ItemCard({ item, indice, solicitud, destacado, onEditar, onQuitar }) {
  const abiertoPorDefecto = item.estado === 'EN_COTIZACION' || item.estado === 'RECHAZADO'
      || (solicitud.estado !== 'EN_REVISION' && indice === 0)
  // Estado derivado: lo que el usuario abrió/cerró a mano manda; si no, el valor por defecto o el resaltado.
  // Cuando `destacado` abre el <details>, su evento `toggle` fija `abiertoManual` y queda abierto.
  const [abiertoManual, setAbiertoManual] = useState(null)
  const abierto = abiertoManual ?? (abiertoPorDefecto || destacado)
  const [visto, setVisto] = useState(abiertoPorDefecto) // una vez abierto, Adjuntos queda montado
  const editable = item.estado === 'PENDIENTE' && solicitud.estado === 'EN_REVISION'

  const mismaMoneda = item.precioTotal != null && item.monedaTotal === item.monedaEstimada
  const sube = mismaMoneda && item.precioTotal > item.precioEstimado
  const baja = mismaMoneda && item.precioTotal < item.precioEstimado
  const clasePrecio = sube ? 'precio--sube' : baja ? 'precio--baja' : ''
  const esperaAprobacion = /EN_CURSO/.test(String(item.estadoAprobacion ?? '')) || item.cadena?.estado === 'CADENA_EN_CURSO'

  return (
      <details
          id={`item-${item.id}`}
          className={['card item', item.estado === 'CANCELADO' && 'is-cancelado', destacado && 'is-flash'].filter(Boolean).join(' ')}
          open={abierto}
          onToggle={(e) => {
            const abiertoAhora = e.currentTarget.open
            setAbiertoManual(abiertoAhora)
            if (abiertoAhora) setVisto(true)
          }}
      >
        <summary>
          <span className="item__num" aria-hidden="true">{indice + 1}</span>
          <span className="item__titulo">
          <strong>{item.detalle}</strong>
          <span>{etiquetaTipo(item.tipo)} · {item.categoriaNombre} · cantidad <span className="num">{nfCantidad.format(item.cantidad)}</span></span>
        </span>
          <span className="item__der">
          <span className="precios">
            <span className="precios__lbl">EST.</span>
            <Precio monto={item.precioEstimado} moneda={item.monedaEstimada} />
            <span className="precios__lbl">TOTAL</span>
            <Precio monto={item.precioTotal} moneda={item.monedaTotal} clase={clasePrecio} />
          </span>
          <Badge k={item.estado} />
          <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </span>
        </summary>

        <div className="item__cuerpo">
          <div className="item__datos">
            <Resultado item={item} esperaAprobacion={esperaAprobacion} />
            <dl className="datos">
              <dt>Tipo</dt><dd>{etiquetaTipo(item.tipo)}</dd>
              <dt>Categoría</dt><dd>{item.categoriaNombre}</dd>
              <dt>Cantidad</dt><dd className="num">{nfCantidad.format(item.cantidad)}</dd>
              <dt>Precio estimado</dt><dd><Precio monto={item.precioEstimado} moneda={item.monedaEstimada} /></dd>
              <dt>Precio total</dt>
              <dd>
                <Precio monto={item.precioTotal} moneda={item.monedaTotal} clase={clasePrecio} />
                {sube && <span className="nota nota--sube">más que lo estimado</span>}
                {baja && <span className="nota nota--baja">menos que lo estimado</span>}
                {item.precioTotal == null && <span className="nota nota--vacia">lo fija Compras</span>}
              </dd>
            </dl>

            <div>
              <p className="sub">Adjuntos</p>
              {visto ? (
                  <Adjuntos
                      tipo="item"
                      entidadId={item.id}
                      soloLectura={true}
                      adjuntosIniciales={Array.isArray(item.adjuntos) ? item.adjuntos : null}
                      cargarAlMontar={!Array.isArray(item.adjuntos)}
                      textoVacio="Sin adjuntos"
                  />
              ) : (
                  <span className="texto-vacio">Abrí el ítem para ver sus adjuntos.</span>
              )}
            </div>

            {editable && (
                <div className="item__acciones">
                  <button type="button" className="btn btn--secundario btn--chico" onClick={() => onEditar(item.id)}>Editar</button>
                  <button type="button" className="btn btn--peligro-borde btn--chico" onClick={() => onQuitar(item.id)}>Quitar ítem</button>
                </div>
            )}
          </div>

          <CadenaItem item={item} abierto={abierto} />
        </div>
      </details>
  )
}

/* ============================================================
   Sidebar: Resumen e Historial
   ============================================================ */
function Resumen({ items }) {
  const cuenta = (k) => items.filter((i) => i.estado === k).length
  const resueltos = items.filter(resuelto).length
  const segmentos = [
    ['COMPRADO', 'var(--exito)', 'comprado', 'comprados'],
    ['RECHAZADO', 'var(--peligro)', 'rechazado', 'rechazados'],
    ['CANCELADO', 'var(--inactivo)', 'cancelado', 'cancelados'],
    ['EN_COTIZACION', 'var(--info)', 'en gestión', 'en gestión'],
    ['PENDIENTE', 'var(--borde-fuerte)', 'pendiente', 'pendientes'],
  ].map(([k, color, singular, plural]) => ({ k, color, n: cuenta(k), texto: cuenta(k) === 1 ? singular : plural }))
  const vivos = items.filter((i) => i.estado !== 'CANCELADO' && i.estado !== 'RECHAZADO')
  const sumar = (campo, campoMoneda, moneda) => vivos
      .filter((i) => i[campo] != null && i[campoMoneda] === moneda)
      .reduce((acc, i) => acc + Number(i[campo]), 0)

  return (
      <section className="card" aria-labelledby="ds-t-resumen">
        <div className="card__cab">
          <h2 id="ds-t-resumen">Resumen</h2>
          <span className="num card__cont">{resueltos} de {items.length} resueltos</span>
        </div>
        <div className="card__cuerpo resumen">
          <div className="progreso">
            <div className="progreso__barra" role="img" aria-label={segmentos.map((s) => `${s.n} ${s.texto}`).join(', ')}>
              {segmentos.filter((s) => s.n).map((s) => <i key={s.k} style={{ flex: s.n, background: s.color }} />)}
            </div>
            <div className="progreso__ley">
              {segmentos.filter((s) => s.n).map((s) => (
                  <span key={s.k}><i style={{ background: s.color }} />{s.n} {s.texto}</span>
              ))}
            </div>
          </div>
          <div>
            <table className="montos">
              <thead><tr><th>MONEDA</th><th>ESTIMADO</th><th>TOTAL</th></tr></thead>
              <tbody>
              {['ARS', 'USD'].map((moneda) => {
                const est = sumar('precioEstimado', 'monedaEstimada', moneda)
                const tot = sumar('precioTotal', 'monedaTotal', moneda)
                return (
                    <tr key={moneda}>
                      <td>{moneda}</td>
                      <td>{est ? nf.format(est) : <span className="vacio">—</span>}</td>
                      <td>{tot ? nf.format(tot) : <span className="vacio">—</span>}</td>
                    </tr>
                )
              })}
              </tbody>
            </table>
            <p className="montos__nota">Sin ítems rechazados ni cancelados. ARS y USD no se suman.</p>
          </div>
        </div>
      </section>
  )
}

function Historial({ solicitud, enVivo }) {
  const [filtro, setFiltro] = useState('todo')
  const eventos = normalizarHistorial(solicitud)
  const items = solicitud.items
  const filtros = [['todo', 'Todo'], ['sol', 'Solicitud'], ...items.map((it, i) => [String(it.id), `Ítem ${i + 1}`])]
  const filtroVigente = filtros.some(([k]) => k === filtro) ? filtro : 'todo'
  const lista = eventos.filter((e) => (
      filtroVigente === 'todo' || (filtroVigente === 'sol' ? e.itemId == null : String(e.itemId) === filtroVigente)
  ))

  return (
      <section className="card" aria-labelledby="ds-t-historial">
        <div className="card__cab">
          <h2 id="ds-t-historial">Historial</h2>
          {enVivo && <span className="envivo" title="Se actualiza solo"><i aria-hidden="true" />EN VIVO</span>}
        </div>
        <div className="card__cuerpo">
          <div className="hist-filtro" role="group" aria-label="Filtrar historial">
            {filtros.map(([k, texto]) => (
                <button key={k} type="button" aria-pressed={filtroVigente === k} onClick={() => setFiltro(k)}>{texto}</button>
            ))}
          </div>
          {lista.length === 0 ? (
              <p className="texto-vacio">Sin movimientos para este filtro.</p>
          ) : (
              <ol className="historial">
                {lista.map((e) => {
                  const n = e.itemId == null ? 0 : items.findIndex((it) => it.id === e.itemId) + 1
                  return (
                      <li key={e.clave}>
                  <span className="historial__fecha">
                    {e.fecha ? <>{diaMes(e.fecha)}<br />{hora(e.fecha)}</> : '—'}
                  </span>
                        <span className={`historial__punto${e.color ? ` historial__punto--${e.color}` : ''}`} />
                        <div className="historial__texto">
                          {e.actor && <b>{e.actor}</b>} {e.texto}
                          {n > 0 && <span className="historial__item">ÍTEM {n} · {items[n - 1].detalle}</span>}
                          {e.cambio && <div className="historial__cambio"><del>{e.cambio[0]}</del> → <ins>{e.cambio[1]}</ins></div>}
                          {e.nota && <div className="historial__nota">“{e.nota}”</div>}
                        </div>
                      </li>
                  )
                })}
              </ol>
          )}
        </div>
      </section>
  )
}

/* ============================================================
   Modales
   ============================================================ */
function Modal({ titulo, onCancelar, children }) {
  const ref = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    const dialogo = ref.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => { if (dialogo?.open) dialogo.close() }
  }, [])

  return (
      <dialog
          ref={ref}
          className="modal"
          aria-labelledby={idTitulo}
          onCancel={(e) => { e.preventDefault(); onCancelar() }}
      >
        <div className="modal__cab"><h2 id={idTitulo}>{titulo}</h2></div>
        {children}
      </dialog>
  )
}

function useAccion() {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState(null)
  async function ejecutar(fn) {
    setOcupado(true)
    setError(null)
    try {
      await fn()
      return true
    } catch (e) {
      setError(e)
      setOcupado(false)
      return false
    }
  }
  return { ocupado, error, ejecutar }
}

function AvisoError({ error, titulo409, texto409 }) {
  if (!error) return null
  const conflicto = error.status === 409
  return (
      <div className={`aviso${conflicto ? '' : ' aviso--error'}`} role="alert">
        <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS_AVISO.alerta}</svg>
        <div className="aviso__cuerpo">
          <strong>{conflicto ? titulo409 : 'No se pudo completar la acción'}</strong>
          {conflicto ? texto409 : (error.mensaje ?? error.message)}
          {conflicto && <> <span className="codigo">{error.codigo ?? 'CONFLICTO_VERSION'} · 409</span></>}
        </div>
      </div>
  )
}

function BotonOcupado({ ocupado, textoOcupado, children, ...resto }) {
  return (
      <button {...resto} disabled={ocupado || resto.disabled}>
        {ocupado ? <><span className="spinner" aria-hidden="true" />{textoOcupado}</> : children}
      </button>
  )
}

function ModalEditar({ item, solicitud, onCerrar, onGuardado, onRecargar }) {
  const [detalle, setDetalle] = useState(item.detalle ?? '')
  const [cantidad, setCantidad] = useState(String(item.cantidad ?? '').replace('.', ','))
  const [categoria, setCategoria] = useState(item.categoriaNombre ?? '')
  const [precio, setPrecio] = useState(item.precioEstimado != null ? nf.format(item.precioEstimado) : '')
  const [moneda, setMoneda] = useState(item.monedaEstimada ?? 'ARS')
  const [errores, setErrores] = useState({})
  const { ocupado, error, ejecutar } = useAccion()
  const conflicto = error?.status === 409

  async function enviar(e) {
    e.preventDefault()
    if (conflicto) {
      await ejecutar(onRecargar)
      return
    }
    const cant = parseNumero(cantidad)
    const monto = parseNumero(precio)
    const nuevos = {}
    if (!detalle.trim()) nuevos.detalle = 'Ingresá el detalle del ítem.'
    if (!(cant > 0)) nuevos.cantidad = 'Ingresá una cantidad mayor a 0.'
    else if (Math.round(cant * 100) / 100 !== cant) nuevos.cantidad = 'Hasta 2 decimales.'
    if (!categoria.trim()) nuevos.categoria = 'Ingresá la categoría.'
    if (!(monto > 0)) nuevos.precio = 'Ingresá un precio mayor a 0.'
    else if (Math.round(monto * 100) / 100 !== monto) nuevos.precio = 'Hasta 2 decimales.'
    setErrores(nuevos)
    if (Object.keys(nuevos).length) return

    const ok = await ejecutar(() => editarItem(solicitud.id, item.id, {
      detalle: detalle.trim(),
      cantidad: cant,
      // El backend recibe categoriaId o categoriaNueva (no categoriaNombre); solo se manda si cambió.
      ...(categoria.trim() !== (item.categoriaNombre ?? '') ? { categoriaNueva: categoria.trim() } : {}),
      precioEstimado: monto,
      monedaEstimada: moneda,
      version: item.version ?? solicitud.version,
    }))
    if (ok) onGuardado()
  }

  return (
      <Modal titulo="Editar ítem" onCancelar={ocupado ? () => {} : onCerrar}>
        <form onSubmit={enviar} noValidate>
          <div className="modal__cuerpo">
            <AvisoError
                error={error}
                titulo409="El ítem cambió mientras lo editabas"
                texto409="Compras lo tomó hace un momento y ya no se puede editar. Recargá para ver cómo quedó."
            />
            <div className="campo">
              <label htmlFor="ds-e-detalle">Detalle</label>
              <textarea
                  id="ds-e-detalle" className="textarea" rows={2} value={detalle} disabled={conflicto}
                  aria-invalid={!!errores.detalle} onChange={(e) => setDetalle(e.target.value)}
              />
              {errores.detalle && <span className="campo__error">{errores.detalle}</span>}
            </div>
            <div className="editar-grid">
              <div className="campo">
                <label htmlFor="ds-e-cant">Cantidad</label>
                <input
                    id="ds-e-cant" className="input input--num" inputMode="decimal" value={cantidad} disabled={conflicto}
                    aria-invalid={!!errores.cantidad} onChange={(e) => setCantidad(e.target.value)}
                />
                {errores.cantidad && <span className="campo__error">{errores.cantidad}</span>}
              </div>
              <div className="campo">
                <label htmlFor="ds-e-cat">Categoría</label>
                <input
                    id="ds-e-cat" className="input" value={categoria} disabled={conflicto}
                    aria-invalid={!!errores.categoria} onChange={(e) => setCategoria(e.target.value)}
                />
                {errores.categoria && <span className="campo__error">{errores.categoria}</span>}
              </div>
            </div>
            <div className="campo">
              <span className="campo__label" id="ds-e-precio-l">Precio estimado total del ítem</span>
              <div className="monto" role="group" aria-labelledby="ds-e-precio-l" data-invalido={!!errores.precio}>
                <div className="monto__monedas">
                  {['ARS', 'USD'].map((m) => (
                      <button key={m} type="button" aria-pressed={moneda === m} disabled={conflicto} onClick={() => setMoneda(m)}>{m}</button>
                  ))}
                </div>
                <input
                    inputMode="decimal" value={precio} disabled={conflicto}
                    aria-labelledby="ds-e-precio-l" aria-invalid={!!errores.precio} onChange={(e) => setPrecio(e.target.value)}
                />
              </div>
              {errores.precio && <span className="campo__error">{errores.precio}</span>}
              <span className="campo__ayuda">Solo se puede editar mientras el ítem está Pendiente (Compras todavía no lo tomó).</span>
            </div>
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--secundario" disabled={ocupado} onClick={onCerrar}>Cancelar</button>
            <BotonOcupado
                type="submit" className="btn btn--primario" ocupado={ocupado}
                textoOcupado={conflicto ? 'Recargando…' : 'Guardando…'}
            >
              {conflicto ? 'Recargar' : 'Guardar cambios'}
            </BotonOcupado>
          </div>
        </form>
      </Modal>
  )
}

function ModalQuitar({ item, solicitud, onCerrar, onHecho, onRecargar }) {
  const { ocupado, error, ejecutar } = useAccion()
  const conflicto = error?.status === 409

  async function confirmar(e) {
    e.preventDefault()
    if (conflicto) {
      await ejecutar(onRecargar)
      return
    }
    const ok = await ejecutar(() => cancelarItem(solicitud.id, item.id, item.version ?? solicitud.version))
    if (ok) onHecho()
  }

  return (
      <Modal titulo="¿Quitar este ítem?" onCancelar={ocupado ? () => {} : onCerrar}>
        <form onSubmit={confirmar}>
          <div className="modal__cuerpo">
            <p>El ítem queda <b>Cancelado</b> y Compras no lo va a gestionar. El resto de la solicitud sigue igual.</p>
            <dl className="resumen-modal">
              <dt>Ítem</dt><dd>{item.detalle} × {nfCantidad.format(item.cantidad)}</dd>
              <dt>Estimado</dt>
              <dd className="num">{item.precioEstimado != null ? `${item.monedaEstimada} ${nf.format(item.precioEstimado)}` : '—'}</dd>
            </dl>
            <AvisoError
                error={error}
                titulo409="El ítem cambió mientras lo mirabas"
                texto409="Ya no se puede quitar. Recargá para ver cómo quedó."
            />
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--secundario" disabled={ocupado} onClick={onCerrar}>Volver</button>
            <BotonOcupado
                type="submit" className={`btn ${conflicto ? 'btn--primario' : 'btn--peligro'}`} ocupado={ocupado}
                textoOcupado={conflicto ? 'Recargando…' : 'Quitando…'}
            >
              {conflicto ? 'Recargar' : 'Quitar ítem'}
            </BotonOcupado>
          </div>
        </form>
      </Modal>
  )
}

function ModalCancelar({ solicitud, onCerrar, onHecho, onRecargar }) {
  const { ocupado, error, ejecutar } = useAccion()
  const conflicto = error?.status === 409
  const sin = solicitud.items.filter((i) => i.estado === 'PENDIENTE' || i.estado === 'EN_COTIZACION')
  const resto = solicitud.items.filter((i) => !sin.includes(i))
  const lista = (items) => (items.length ? items.map((i) => i.detalle).join(' · ') : '—')

  async function confirmar(e) {
    e.preventDefault()
    if (conflicto) {
      await ejecutar(onRecargar)
      return
    }
    const ok = await ejecutar(() => cancelarSolicitud(solicitud.id, solicitud.version))
    if (ok) onHecho(sin.length)
  }

  return (
      <Modal titulo={`¿Cancelar la solicitud #${solicitud.id}?`} onCancelar={ocupado ? () => {} : onCerrar}>
        <form onSubmit={confirmar}>
          <div className="modal__cuerpo">
            <p>Se cancelan los ítems que todavía no se resolvieron. Lo que ya se compró o se rechazó no cambia. No se puede deshacer.</p>
            <dl className="resumen-modal">
              <dt>Se cancelan</dt><dd>{lista(sin)}</dd>
              <dt>No cambian</dt><dd>{lista(resto)}</dd>
            </dl>
            <AvisoError
                error={error}
                titulo409="La solicitud cambió mientras la mirabas"
                texto409="Recargá para ver cómo quedó antes de cancelarla."
            />
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--secundario" disabled={ocupado} onClick={onCerrar}>Volver</button>
            <BotonOcupado
                type="submit" className={`btn ${conflicto ? 'btn--primario' : 'btn--peligro'}`} ocupado={ocupado}
                textoOcupado={conflicto ? 'Recargando…' : 'Cancelando…'}
            >
              {conflicto ? 'Recargar' : 'Sí, cancelar solicitud'}
            </BotonOcupado>
          </div>
        </form>
      </Modal>
  )
}

/* ============================================================
   Esqueleto
   ============================================================ */
function Esqueleto() {
  return (
      <main className="detalle-sol" aria-busy="true">
        <span className="sr" role="status">Cargando solicitud…</span>
        <span className="esq" style={{ width: 180, marginBottom: 18 }} />
        <span className="esq" style={{ width: 340, maxWidth: '100%', height: 36, marginBottom: 18 }} />
        <span className="esq" style={{ width: 520, maxWidth: '100%', marginBottom: 36 }} />
        <div className="grilla">
          <div className="columna">
            {[0, 1, 2, 3].map((i) => (
                <div key={i} className="card" style={{ padding: 18 }}>
                  <span className="esq" style={{ width: '60%', marginBottom: 10 }} />
                  <span className="esq" style={{ width: '35%' }} />
                </div>
            ))}
          </div>
          <div className="card" style={{ padding: 18, height: 300 }}><span className="esq" style={{ width: '40%' }} /></div>
        </div>
      </main>
  )
}

/* ============================================================
   Pantalla
   ============================================================ */
export default function DetalleSolicitud() {
  const { id } = useParams()
  const [consulta, setConsulta] = useState(null) // { id, datos } | { id, error }
  const [intento, setIntento] = useState(0)
  const [modal, setModal] = useState(null) // { tipo: 'editar' | 'quitar' | 'cancelar', itemId? }
  const [toasts, setToasts] = useState([])
  const [destacados, setDestacados] = useState({}) // itemId -> true mientras dura el resaltado

  const datos = consulta?.id === id ? consulta.datos : undefined
  const datosRef = useRef(null)
  const secuencia = useRef(0)
  const temporizadores = useRef(new Set())
  const toastSeq = useRef(0)

  useEffect(() => { datosRef.current = datos ?? null })
  useEffect(() => {
    const timers = temporizadores.current
    return () => timers.forEach(clearTimeout)
  }, [])

  function despues(ms, fn) {
    const t = setTimeout(() => { temporizadores.current.delete(t); fn() }, ms)
    temporizadores.current.add(t)
  }

  function avisar(tipo, titulo, texto) {
    const clave = ++toastSeq.current
    setToasts((actuales) => [...actuales, { clave, tipo, titulo, texto }])
    despues(6000, () => setToasts((actuales) => actuales.filter((t) => t.clave !== clave)))
  }

  function destacar(ids) {
    setDestacados((actuales) => ({ ...actuales, ...Object.fromEntries(ids.map((i) => [i, true])) }))
    despues(2400, () => setDestacados((actuales) => {
      const siguiente = { ...actuales }
      ids.forEach((i) => delete siguiente[i])
      return siguiente
    }))
  }

  // Carga inicial (con esqueleto).
  useEffect(() => {
    let activo = true
    const mia = ++secuencia.current
    obtenerSolicitud(id)
        .then((respuesta) => {
          if (activo && mia === secuencia.current) setConsulta({ id, datos: normalizarSolicitud(respuesta) })
        })
        .catch((error) => { if (activo) setConsulta({ id, error }) })
    return () => { activo = false }
  }, [id, intento])

  // Recarga sin esqueleto. Con `silenciosa` (polling) compara contra lo que hay y avisa de cambios relevantes.
  async function refrescar(silenciosa) {
    const mia = ++secuencia.current
    let nueva
    try {
      nueva = normalizarSolicitud(await obtenerSolicitud(id))
    } catch (error) {
      if (!silenciosa) avisar('error', 'No se pudo actualizar', error.mensaje ?? 'Volvé a intentar en un momento.')
      return
    }
    if (mia !== secuencia.current) return
    const previa = datosRef.current
    if (silenciosa && previa && JSON.stringify(previa) === JSON.stringify(nueva)) return
    setConsulta({ id, datos: nueva })
    if (!silenciosa || !previa) return

    const cambiados = nueva.items.filter((it) => {
      const antes = previa.items.find((x) => x.id === it.id)
      return antes && firmaItem(antes) !== firmaItem(it)
    })
    if (cambiados.length) {
      destacar(cambiados.map((it) => it.id))
      const primero = cambiados[0]
      const n = nueva.items.findIndex((it) => it.id === primero.id) + 1
      avisar(
          'info',
          cambiados.length === 1 ? `El ítem ${n} cambió` : `${cambiados.length} ítems cambiaron`,
          cambiados.length === 1 ? `${primero.detalle} ahora está ${(B[primero.estado]?.[1] ?? primero.estado).toLowerCase()}.` : 'Revisá el estado de cada uno.',
      )
    } else if (nueva.estado !== previa.estado) {
      avisar('info', 'La solicitud cambió', `Ahora está ${(B[nueva.estado]?.[1] ?? nueva.estado).toLowerCase()}.`)
    }
  }

  // "EN VIVO": cada 15 s, solo si la solicitud está EN_REVISION y la pestaña está visible.
  const estadoSolicitud = datos?.estado
  const enVivo = estadoSolicitud === 'EN_REVISION'
  const refrescarRef = useRef(refrescar)
  useEffect(() => { refrescarRef.current = refrescar })
  useEffect(() => {
    if (!enVivo) return undefined
    const tick = () => { if (document.visibilityState === 'visible') refrescarRef.current(true) }
    const intervalo = setInterval(tick, INTERVALO_VIVO_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [enVivo])

  const solicitudIdTitulo = datos?.id
  useEffect(() => {
    if (solicitudIdTitulo != null) document.title = `Solicitud #${solicitudIdTitulo} · Compras`
  }, [solicitudIdTitulo])

  /* ---------- Estados de carga y error ---------- */
  if (consulta?.id !== id) return <Esqueleto />
  const error = consulta.error
  if (error?.status === 404) {
    return <PaginaEstado tipo="recurso" texto={`No encontramos la solicitud #${id}. ${error.mensaje ?? ''}`.trim()} />
  }
  if (error?.status === 403) {
    return <PaginaEstado tipo={403} texto={`Esta solicitud no es tuya. ${error.mensaje ?? ''}`.trim()} />
  }
  if (error) {
    return (
        <main className="contenido-pagina">
          <EstadoPeticion error={error} reintentar={() => { setConsulta(null); setIntento((n) => n + 1) }} />
        </main>
    )
  }

  /* ---------- Contenido ---------- */
  const solicitud = datos
  const creada = parseFecha(solicitud.creadaEn)
  const necesaria = parseFecha(solicitud.fechaNecesaria)
  const vencida = solicitud.estado === 'EN_REVISION' ? diasVencida(solicitud.fechaNecesaria) : 0
  const itemModal = modal?.itemId != null ? solicitud.items.find((i) => i.id === modal.itemId) : null
  const cerrarModal = () => setModal(null)

  async function recargarYCerrar() {
    await refrescar(false)
    setModal(null)
    avisar('info', 'Actualizado', 'Revisá cómo quedó la solicitud.')
  }

  return (
      <main className="detalle-sol">
        <nav className="migas" aria-label="Ubicación">
          <Link to="/solicitudes">Mis solicitudes</Link>
          <span aria-hidden="true">/</span>
          <span className="num">#{solicitud.id}</span>
        </nav>

        <div className="cabecera">
          <div>
            <div className="cabecera__titulo">
              <h1 className="titulo">Solicitud <span className="num">#{solicitud.id}</span></h1>
              <Badge k={solicitud.estado} />
            </div>
            <dl className="meta">
              <div><dt>Pedida por</dt><dd>{[solicitud.solicitanteNombre, solicitud.sectorNombre].filter(Boolean).join(' · ')}</dd></div>
              <div><dt>Creada</dt><dd className="num">{creada ? fechaHora(creada) : '—'}</dd></div>
              <div><dt>Urgencia</dt><dd><Urgencia valor={solicitud.urgencia} /></dd></div>
              <div>
                <dt>Necesaria</dt>
                <dd>
                  <span className="num">{necesaria ? fechaCorta(necesaria) : '—'}</span>
                  {vencida > 0 && (
                      <span className="fecha__hint fecha__hint--vencida">vencida hace {vencida} {vencida === 1 ? 'día' : 'días'}</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
          {solicitud.estado === 'EN_REVISION' && (
              <div className="cabecera__acciones">
                <button type="button" className="btn btn--peligro-borde" onClick={() => setModal({ tipo: 'cancelar' })}>
                  Cancelar solicitud
                </button>
              </div>
          )}
        </div>

        {solicitud.observaciones?.trim() && (
            <div className="obs"><strong>OBSERVACIONES</strong>{solicitud.observaciones}</div>
        )}

        <div className="grilla">
          <div className="columna">
            <h2 className="sr">Ítems</h2>
            {solicitud.items.map((item, i) => (
                <ItemCard
                    key={item.id}
                    item={item}
                    indice={i}
                    solicitud={solicitud}
                    destacado={!!destacados[item.id]}
                    onEditar={(itemId) => setModal({ tipo: 'editar', itemId })}
                    onQuitar={(itemId) => setModal({ tipo: 'quitar', itemId })}
                />
            ))}
          </div>
          <aside className="lateral">
            <Resumen items={solicitud.items} />
            <Historial solicitud={solicitud} enVivo={enVivo} />
          </aside>
        </div>

        {modal?.tipo === 'editar' && itemModal && (
            <ModalEditar
                item={itemModal}
                solicitud={solicitud}
                onCerrar={cerrarModal}
                onRecargar={recargarYCerrar}
                onGuardado={async () => {
                  setModal(null)
                  avisar('exito', 'Cambios guardados', itemModal.detalle)
                  await refrescar(false)
                }}
            />
        )}
        {modal?.tipo === 'quitar' && itemModal && (
            <ModalQuitar
                item={itemModal}
                solicitud={solicitud}
                onCerrar={cerrarModal}
                onRecargar={recargarYCerrar}
                onHecho={async () => {
                  setModal(null)
                  avisar('exito', 'Ítem quitado', `${itemModal.detalle} quedó cancelado.`)
                  await refrescar(false)
                }}
            />
        )}
        {modal?.tipo === 'cancelar' && (
            <ModalCancelar
                solicitud={solicitud}
                onCerrar={cerrarModal}
                onRecargar={recargarYCerrar}
                onHecho={async (cantidad) => {
                  setModal(null)
                  avisar(
                      'exito', 'Solicitud cancelada',
                      cantidad ? `Se cancelaron ${cantidad} ${cantidad === 1 ? 'ítem' : 'ítems'} sin resolver.` : 'No había ítems sin resolver.',
                  )
                  await refrescar(false)
                }}
            />
        )}

        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
              <div key={t.clave} className={`toast toast--${t.tipo}`} role="status">
                <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS_AVISO[t.tipo]}</svg>
                <div><strong>{t.titulo}</strong><span>{t.texto}</span></div>
                <button
                    type="button" className="toast__cerrar" aria-label="Cerrar"
                    onClick={() => setToasts((actuales) => actuales.filter((x) => x.clave !== t.clave))}
                >×</button>
              </div>
          ))}
        </div>
      </main>
  )
}