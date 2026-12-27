import { useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { obtenerAprobacion } from '../../api/aprobaciones.js'
import { api } from '../../api/cliente.js'
import {
  cargarCotizacion, comprarItem, editarCompra, elegirCotizacion, fijarPrecioTotal, obtenerGestionItem,
  quitarPrecioTotal, reasignarItem, rechazarItem, subirAdjuntoCotizacion, sugerirProveedores, tomarItem,
} from '../../api/compras.js'
import { obtenerSolicitud } from '../../api/solicitudes.js'
import { useAuth } from '../../auth/useAuth.js'
import Adjuntos from '../../components/Adjuntos.jsx'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import Historial from '../../components/Historial.jsx'
import { useRecargaEnVivo } from '../../tiempoReal/useTiempoReal.js'
import PaginaEstado from '../../components/PaginaEstado.jsx'
import './GestionItem.css'

/* ============================================================
   Proveedores
   Si el proyecto ya tiene src/api/proveedores.js, reemplazá estas dos funciones por sus exports.
   ============================================================ */
const listaDe = (r) => (Array.isArray(r) ? r : r?.contenido ?? r?.content ?? r?.items ?? r?.data ?? [])
const normalizarProveedor = (p) => ({
  id: p.id ?? p.proveedorId, razonSocial: p.razonSocial ?? p.nombre ?? `Proveedor #${p.id ?? p.proveedorId}`, activo: p.activo !== false,
})
async function cargarCatalogo() {
  const respuesta = await api('/proveedores', { params: { activo: true, size: 200 } })
  return listaDe(respuesta).map(normalizarProveedor).filter((p) => p.activo)
}
async function crearProveedorRapido(datos) {
  return normalizarProveedor(await api('/proveedores', { method: 'POST', body: datos }))
}

/* ============================================================
   Fechas y formato
   ============================================================ */
const dos = (n) => String(n).padStart(2, '0')
const NF = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const NFC = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 })

function inicioDeHoy() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

// LocalDate / LocalDateTime llegan sin zona: se interpretan como hora local.
function parseFecha(valor) {
  if (!valor) return null
  if (valor instanceof Date) return valor
  const texto = String(valor)
  const conZona = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto) && texto.includes('T')
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(texto)
  if (m && !conZona) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0))
  const d = new Date(texto)
  return Number.isNaN(d.getTime()) ? null : d
}
const fmt = (d) => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}`
const fmtHora = (d) => `${fmt(d)} ${dos(d.getHours())}:${dos(d.getMinutes())}`
const iso = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
const diasHasta = (d, hoy) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - hoy) / 864e5)

// Acepta "1.234,56", "1234,56" y "1234.56".
function parseNum(texto) {
  const t = String(texto ?? '').trim().replace(/\s/g, '')
  if (!t) return NaN
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'))
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  return Number(t)
}

const redondear = (v) => Math.round(v * 100) / 100
const iniciales = (nombre) => (nombre ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
const num = (v) => (v == null || v === '' ? null : Number(v))
const texto = (v) => (typeof v === 'object' && v ? (v.nombre ?? v.razonSocial ?? null) : v ?? null)

/* ============================================================
   Normalización (tolera variantes del DTO de gestión)
   ============================================================ */
function normalizarCotizacion(c, cantidad, elegidaId) {
  const estadoRaw = String(c.estado ?? 'CANDIDATA').toUpperCase()
  let estado = ['SELECCIONADA', 'ELEGIDA'].includes(estadoRaw) ? 'SELECCIONADA' : estadoRaw === 'DESCARTADA' ? 'DESCARTADA' : 'CANDIDATA'
  if (elegidaId != null && c.id === elegidaId && estado !== 'DESCARTADA') estado = 'SELECCIONADA'
  const precioUnitario = num(c.precioUnitario)
  return {
    ...c,
    proveedorId: c.proveedorId ?? c.proveedor?.id ?? null,
    proveedorNombre: c.proveedorRazonSocial ?? c.proveedorNombre ?? c.proveedor?.razonSocial ?? c.proveedor?.nombre ?? null,
    moneda: c.moneda ?? c.monedaCotizacion ?? 'ARS',
    precioUnitario,
    total: num(c.total ?? c.precioTotal) ?? (precioUnitario != null ? redondear(precioUnitario * cantidad) : 0),
    fechaValidez: parseFecha(c.fechaValidez ?? c.validaHasta),
    entregaEstimada: parseFecha(c.entregaEstimada ?? c.fechaEntrega),
    observaciones: c.observaciones ?? '',
    vigente: typeof c.vigente === 'boolean' ? c.vigente : null,
    estado,
  }
}

// GestionItemDetalleResponse no trae solicitante, sector, observaciones ni el resultado de compra/rechazo:
// se completan (si se puede) con el detalle de la solicitud.
function combinarConSolicitud(item, s) {
  if (!s) return item
  const propio = (s.items ?? []).find((i) => String(i.id) === String(item.itemId ?? item.id))
  return {
    ...item,
    solicitanteNombre: s.solicitante?.nombre ?? s.solicitanteNombre ?? item.solicitanteNombre,
    sectorNombre: texto(s.sector) ?? s.sectorNombre ?? item.sectorNombre,
    observaciones: s.observaciones ?? item.observaciones,
    proveedorComprado: propio?.proveedorComprado ?? item.proveedorComprado,
    motivoRechazo: propio?.motivoRechazo ?? item.motivoRechazo,
    rechazadoPor: propio?.rechazadoPor ?? item.rechazadoPor,
  }
}

async function cargarGestion(itemId) {
  const crudo = await obtenerGestionItem(itemId)
  const solicitud = crudo?.solicitudId != null ? await obtenerSolicitud(crudo.solicitudId).catch(() => null) : null
  return normalizarGestion(combinarConSolicitud(crudo, solicitud))
}

function normalizarGestion(r) {
  const cantidad = Number(r.cantidad ?? 1)
  const crudas = Array.isArray(r.cotizaciones) ? r.cotizaciones : []
  const elegidaId = r.cotizacionElegidaId ?? r.cotizacionElegida?.id
      ?? crudas.find((c) => ['SELECCIONADA', 'ELEGIDA'].includes(String(c.estado).toUpperCase()))?.id ?? null
  const aprob = String(r.estadoAprobacion ?? '').toUpperCase()
  const orden = r.orden ?? null
  return {
    ...r,
    id: r.id ?? r.itemId,
    solicitudId: r.solicitudId ?? r.solicitud?.id ?? null,
    solicitante: r.solicitanteNombre ?? texto(r.solicitante) ?? '—',
    sector: r.sectorNombre ?? texto(r.sector) ?? '',
    categoria: r.categoriaNombre ?? texto(r.categoria) ?? '—',
    tipo: String(r.tipo ?? 'PRODUCTO'),
    cantidad,
    fechaNecesaria: parseFecha(r.fechaNecesaria),
    solicitadoEn: parseFecha(r.solicitadaEn ?? r.creadaEn ?? r.solicitadoEn),
    observaciones: r.observaciones ?? r.observacionesSolicitud ?? '',
    precioEstimado: num(r.precioEstimado),
    monedaEstimada: r.monedaEstimada ?? 'ARS',
    precioTotal: num(r.precioTotal),
    monedaTotal: r.monedaTotal ?? null,
    montoEnvio: num(r.montoEnvio),
    estado: String(r.estado ?? '').toUpperCase(),
    estadoAprobacion: aprob.includes('APROB') ? 'APROBADA' : aprob.includes('CURSO') ? 'EN_CURSO' : aprob.includes('RECHAZ') ? 'RECHAZADA' : null,
    encargadoId: r.encargadoId ?? r.encargado?.id ?? r.asignadoAId ?? null,
    encargadoNombre: r.encargadoNombre ?? texto(r.encargado) ?? null,
    cotizacionElegidaId: elegidaId,
    cotizaciones: crudas.map((c) => normalizarCotizacion(c, cantidad, elegidaId)),
    proveedorCompraId: r.proveedorCompradoId ?? r.proveedorCompra?.id ?? r.proveedorId ?? null,
    proveedorCompraNombre: r.proveedorCompradoNombre ?? texto(r.proveedorComprado) ?? texto(r.proveedorCompra) ?? null,
    ordenNumero: orden && typeof orden === 'object' ? (orden.numero ?? orden.codigo ?? null) : (r.ordenNumero ?? r.numeroOrden ?? orden),
    ordenId: r.ordenId ?? (orden && typeof orden === 'object' ? orden.id : null),
    motivoRechazo: r.motivoRechazo ?? null,
    rechazadoPor: r.rechazadoPor ?? null,
    version: r.version,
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
  const rol = texto(p.rol)
  const sector = texto(p.sector)
  return {
    quien: p.nombre ?? p.aprobadorNombre ?? p.aprobador?.nombre ?? rol ?? p.rolNombre ?? sector ?? p.sectorNombre ?? 'Aprobador',
    tipo: String(p.tipo ?? p.tipoAprobador ?? (rol || p.rolNombre ? 'ROL' : sector || p.sectorNombre ? 'SECTOR' : '')).toUpperCase(),
    est: estadoPaso(p),
    por: p.decididoPorNombre ?? p.resueltoPor ?? p.decididoPor ?? p.aprobadoPor ?? p.usuarioNombre ?? null,
    cuando: fecha ? fmtHora(fecha) : null,
    motivo: p.motivo ?? p.motivoRechazo ?? null,
  }
}

// { estado: 'EN_CURSO' | 'APROBADA' | 'RECHAZADA' | ..., regla, pasos: [[orden, [paso, ...]], ...] } o null.
// Acepta pasos planos (mismo `orden` = en paralelo) o ya agrupados (aprobadores / participantes / paralelo / pasos).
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
  const raw = String(d.estado ?? d.estadoAprobacion ?? '').toUpperCase().replace(/^CADENA_/, '')
  let estado = raw
  if (!['EN_CURSO', 'APROBADA', 'RECHAZADA', 'CANCELADA'].includes(raw)) {
    if (todos.some((p) => p.est === 'P_RECHAZADO')) estado = 'RECHAZADA'
    else if (todos.length && todos.every((p) => ['P_APROBADO', 'P_OMITIDO'].includes(p.est))) estado = 'APROBADA'
    else estado = 'EN_CURSO'
  }
  const r = d.regla ?? d.reglaAplicada ?? d.reglaNombre ?? d.cadena?.regla ?? null
  return { estado, regla: r && typeof r === 'object' ? (r.descripcion ?? r.nombre ?? null) : r, pasos }
}

const hayAprobado = (cadena) => !!cadena?.pasos.some(([, g]) => g.some((p) => p.est === 'P_APROBADO'))
const activosDe = (cadena) => cadena?.pasos.find(([, g]) => g.some((p) => p.est === 'P_ACTIVO'))?.[1].filter((p) => p.est === 'P_ACTIVO') ?? []

/* ============================================================
   Piezas chicas
   ============================================================ */
const ICON = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  lupa: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  reloj: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  vacio: <circle cx="12" cy="12" r="8" strokeDasharray="3 3" />,
  candado: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  aviso: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
}
const Svg = ({ k, className }) => <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>{ICON[k]}</svg>

function Badge({ clase, icono, children, chico }) {
  return <span className={`badge badge--${clase}${chico ? ' badge--chico' : ''}`}><Svg k={icono} />{children}</span>
}

function Urgencia({ valor }) {
  const clave = String(valor ?? '').toLowerCase()
  if (!['alta', 'media', 'baja'].includes(clave)) return <span>—</span>
  return (
      <span className={`urg urg--${clave}`}>
      <span className="urg__barras" aria-hidden="true"><i /><i /><i /></span>
        {clave[0].toUpperCase() + clave.slice(1)}
    </span>
  )
}

const Monto = ({ valor, moneda }) => <><span className="precio__mon">{moneda}</span>{NF.format(valor)}</>

function Aviso({ tipo, icono = 'aviso', titulo, children, acciones, suelto, role }) {
  return (
      <div className={`aviso${tipo ? ` aviso--${tipo}` : ''}${suelto ? ' aviso--suelto' : ''}`} role={role}>
        <Svg k={icono} />
        <div className="aviso__cuerpo">
          <strong>{titulo}</strong>
          {children}
          {acciones && <div className="aviso__acciones">{acciones}</div>}
        </div>
      </div>
  )
}

function Boton({ ocupado, textoOcupado, children, className, ...resto }) {
  return (
      <button {...resto} className={className} aria-busy={ocupado || undefined} disabled={ocupado || resto.disabled}>
        {ocupado ? <><span className="girador" aria-hidden="true" />{textoOcupado}</> : children}
      </button>
  )
}

function Modal({ titulo, subtitulo, onCancelar, children }) {
  const ref = useRef(null)
  const idTitulo = useId()
  useEffect(() => {
    const dialogo = ref.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => { if (dialogo?.open) dialogo.close() }
  }, [])
  return (
      <dialog ref={ref} className="modal" aria-labelledby={idTitulo} onCancel={(e) => { e.preventDefault(); onCancelar() }}>
        <div className="modal__cab"><h2 id={idTitulo}>{titulo}</h2>{subtitulo && <p>{subtitulo}</p>}</div>
        {children}
      </dialog>
  )
}

// Maneja ocupado/error de un modal. Un 409 cierra el modal y activa el banner superior.
function useAccion(onConflicto) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState(null)
  async function ejecutar(fn) {
    setOcupado(true)
    setError(null)
    try {
      await fn()
      return true
    } catch (e) {
      if (e?.status === 409) onConflicto()
      else { setError(e); setOcupado(false) }
      return false
    }
  }
  return { ocupado, error, ejecutar }
}

const ErrorAccion = ({ error }) => (error
    ? <Aviso tipo="error" icono="error" role="alert" titulo="No se pudo completar la acción">{error.mensaje ?? error.message} {error.codigo && <span className="codigo">{error.codigo}</span>}</Aviso>
    : null)

function CampoError({ id, mensaje }) {
  return mensaje ? <span className="campo__error" id={`${id}-err`}>{mensaje}</span> : null
}

function SelectProveedor({ id, valor, onChange, proveedores, sugeridosIds, categoria, invalido, onReintentar }) {
  if (proveedores.todos === null && proveedores.sugeridos.length === 0) {
    return (
        <div className="campo__ayuda" role="alert">
          No se pudo cargar la lista de proveedores.{' '}
          <button type="button" className="enlace" onClick={onReintentar}>Reintentar</button>
        </div>
    )
  }
  const union = new Map([...(proveedores.todos ?? []), ...proveedores.sugeridos].map((p) => [p.id, p]))
  const sug = [...union.values()].filter((p) => sugeridosIds.has(p.id))
  const otros = [...union.values()].filter((p) => !sugeridosIds.has(p.id))
  return (
      <select id={id} className="select" value={valor} aria-invalid={invalido || undefined} aria-describedby={invalido ? `${id}-err` : undefined} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elegí un proveedor…</option>
        {sug.length > 0 && <optgroup label={`De ${categoria}`}>{sug.map((p) => <option key={p.id} value={p.id}>{p.razonSocial}</option>)}</optgroup>}
        {otros.length > 0 && <optgroup label="Otros">{otros.map((p) => <option key={p.id} value={p.id}>{p.razonSocial}</option>)}</optgroup>}
      </select>
  )
}

/* ============================================================
   Aprobación: recorrido y pasos
   ============================================================ */
function pasoDe(item) {
  if (item.estado === 'RECHAZADO') return 'rechazado'
  if (item.estado === 'COMPRADO') return 'comprado'
  if (item.estadoAprobacion === 'APROBADA') return 'comprar'
  if (item.precioTotal != null) return 'aprobacion'
  if (item.cotizaciones.length) return 'precio'
  return 'cotizar'
}

function Recorrido({ item, cadena }) {
  const p = pasoDe(item)
  const nCot = item.cotizaciones.filter((c) => c.estado !== 'DESCARTADA' || item.estado !== 'EN_COTIZACION').length
  const idx = p === 'comprado' ? 4 : p === 'rechazado' ? -1 : ['cotizar', 'precio', 'aprobacion', 'comprar'].indexOf(p)
  const activos = activosDe(cadena)
  const textos = [
    ['Cotizar', nCot ? `${nCot} ${nCot === 1 ? 'cotización' : 'cotizaciones'}` : 'Sin cotizaciones'],
    ['Fijar precio', item.precioTotal != null ? `${item.monedaTotal} ${NF.format(item.precioTotal)}` : 'Elegí una o fijalo a mano'],
    ['Aprobación', item.estadoAprobacion === 'APROBADA' ? 'Aprobada' : activos.length ? `Le toca a ${activos.map((g) => g.quien).join(' y ')}` : 'Se arma al fijar el precio'],
    ['Comprar', item.estado === 'COMPRADO' ? `Comprado${item.ordenNumero ? ` · ${item.ordenNumero}` : ''}` : item.estadoAprobacion === 'APROBADA' ? 'Listo para comprar' : 'Bloqueado hasta aprobar'],
  ]
  return (
      <ol className="recorrido" aria-label="Recorrido del ítem">
        {textos.map(([titulo, sub], i) => {
          let cls = i < idx ? 'is-hecho' : i === idx ? 'is-actual' : ''
          if (p === 'rechazado') cls = i === 0 ? 'is-mal' : ''
          const nodo = cls === 'is-hecho' ? <Svg k="check" /> : cls === 'is-mal' ? <Svg k="x" /> : i + 1
          return (
              <li key={titulo} className={cls} aria-current={cls === 'is-actual' ? 'step' : undefined}>
                <span className="recorrido__nodo">{nodo}</span>
                <span className="recorrido__txt"><strong>{titulo}</strong><span>{p === 'rechazado' && i === 0 ? 'Rechazado por el Encargado' : sub}</span></span>
              </li>
          )
        })}
      </ol>
  )
}

function BadgePaso({ est }) {
  if (est === 'P_APROBADO') return <Badge clase="aprobada" icono="check" chico>Aprobó</Badge>
  if (est === 'P_ACTIVO') return <Badge clase="curso" icono="reloj" chico>Le toca</Badge>
  if (est === 'P_RECHAZADO') return <Badge clase="rechazado" icono="x" chico>Rechazó</Badge>
  return <span className="paso__det">{{ P_OMITIDO: 'Omitido', P_CANCELADO: 'Cancelado' }[est] ?? 'En espera'}</span>
}

function BloqueCadena({ cadena, cargando, error, onReintentar, precioFijado }) {
  let cuerpo
  if (!precioFijado && !cadena) {
    cuerpo = <div className="cadena__vacia">Todavía no hay cadena. Se arma sola cuando fijás el precio, según las reglas de aprobación.</div>
  } else if (!cadena && error) {
    cuerpo = (
        <div className="cadena__vacia cadena__vacia--error" role="alert">
          {error.status === 403 ? 'No tenés permiso para ver la cadena de aprobación.' : (error.mensaje ?? 'No se pudo cargar la cadena.')}
          {error.status !== 403 && <button type="button" className="btn btn--secundario btn--chico" onClick={onReintentar}>Reintentar</button>}
        </div>
    )
  } else if (!cadena) {
    cuerpo = cargando
        ? <div className="cadena__vacia" role="status"><span className="esq" style={{ width: '60%', height: 12 }} /></div>
        : <div className="cadena__vacia">Todavía no hay cadena. Se arma sola cuando fijás el precio, según las reglas de aprobación.</div>
  } else if (cadena.pasos.length === 0) {
    cuerpo = <div className="cadena__vacia">Este monto no necesita aprobación: podés comprarlo directamente.</div>
  } else {
    cuerpo = (
        <>
          <div className="cadena__cab">
            <span className="cadena__regla">{cadena.regla && <>Regla: <b>{cadena.regla}</b></>}</span>
            {cadena.estado === 'APROBADA' && <Badge clase="aprobada" icono="check" chico>Aprobada</Badge>}
            {cadena.estado === 'EN_CURSO' && <Badge clase="curso" icono="reloj" chico>En curso</Badge>}
            {cadena.estado === 'RECHAZADA' && <Badge clase="rechazado" icono="x" chico>Rechazada</Badge>}
            {cadena.estado === 'CANCELADA' && <Badge clase="cancelado" icono="x" chico>Cancelada</Badge>}
          </div>
          <ol className="pasos">
            {cadena.pasos.map(([orden, grupo]) => {
              const hecho = grupo.every((g) => g.est === 'P_APROBADO')
              const rechazado = grupo.some((g) => g.est === 'P_RECHAZADO')
              const activo = grupo.some((g) => g.est === 'P_ACTIVO')
              const clase = hecho ? 'paso--hecho' : rechazado ? 'paso--rechazado' : activo ? 'paso--activo' : ''
              return (
                  <li key={orden} className={`paso ${clase}`.trim()}>
                    <span className="paso__nodo" aria-hidden="true">{hecho ? <Svg k="check" /> : rechazado ? <Svg k="x" /> : orden}</span>
                    <div>
                      {grupo.length > 1 && <div className="paralelo">EN PARALELO · TIENEN QUE APROBAR TODOS</div>}
                      <div className="paso__grupo">
                        {grupo.map((g, i) => (
                            <div key={i} className={`paso__caja${g.est === 'P_ACTIVO' ? ' paso__caja--activa' : ''}`}>
                              <div className="paso__fila"><span className="paso__quien">{g.quien}</span><BadgePaso est={g.est} /></div>
                              {g.est === 'P_APROBADO' && g.por && <div className="paso__det">{[g.por, g.cuando].filter(Boolean).join(' · ')}</div>}
                              {g.est === 'P_ACTIVO' && g.tipo && <div className="paso__det">{g.tipo === 'ROL' ? 'Rol' : 'Sector'}</div>}
                              {g.est === 'P_RECHAZADO' && g.motivo && <div className="paso__motivo">“{g.motivo}”</div>}
                            </div>
                        ))}
                      </div>
                    </div>
                  </li>
              )
            })}
          </ol>
        </>
    )
  }
  return <div><div className="sub">2 · Aprobación</div>{cuerpo}</div>
}

/* ============================================================
   Cotizaciones
   ============================================================ */
function FilaCotizacion({
                          c, item, barata, rapida, tope, hoy, nombre, puedeEditar, ocupado, nueva,
                          adjuntosIniciales, cargarAdjuntos, onElegir, onQuitar, onAdjuntos, onErrorAdjunto,
                        }) {
  const vigente = c.vigente ?? (!c.fechaValidez || diasHasta(c.fechaValidez, hoy) >= 0)
  const elegida = c.estado === 'SELECCIONADA'
  const descartada = c.estado === 'DESCARTADA'
  const t = c.total
  const nVal = c.fechaValidez ? diasHasta(c.fechaValidez, hoy) : null
  const mismaMoneda = c.moneda === item.monedaEstimada

  const chips = []
  if (elegida) chips.push(<span key="e" className="chip chip--elegida">{item.estado === 'COMPRADO' ? 'COMPRADA' : 'ELEGIDA'}</span>)
  if (descartada) chips.push(<span key="d" className="chip chip--descartada">DESCARTADA</span>)
  if (barata && !descartada) chips.push(<span key="b" className="chip chip--barata">MÁS BARATA</span>)
  if (rapida && !descartada) chips.push(<span key="r" className="chip chip--rapida">ENTREGA MÁS RÁPIDA</span>)
  if (!vigente && !descartada) chips.push(<span key="v" className="chip chip--vencida">VENCIDA</span>)
  if (vigente && nVal != null && nVal <= 3 && c.estado === 'CANDIDATA') {
    chips.push(<span key="p" className="chip chip--pronto">VENCE {nVal === 0 ? 'HOY' : `EN ${nVal} ${nVal === 1 ? 'DÍA' : 'DÍAS'}`}</span>)
  }

  let dif = <div className="coti__dif">Otra moneda: no se compara con el estimado</div>
  if (mismaMoneda && item.precioEstimado > 0) {
    const pct = Math.round((t / item.precioEstimado - 1) * 100)
    dif = pct === 0
        ? <div className="coti__dif">En el estimado</div>
        : <div className={`coti__dif coti__dif--${pct > 0 ? 'arriba' : 'abajo'}`}>{pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% {pct > 0 ? 'sobre' : 'bajo'} el estimado</div>
  }

  let accion = null
  if (puedeEditar && !descartada) {
    if (elegida) accion = <button type="button" className="btn btn--fantasma btn--chico" disabled={ocupado} onClick={onQuitar}>Quitar</button>
    else if (vigente) {
      accion = <button type="button" className="btn btn--secundario btn--chico" disabled={ocupado} aria-label={`Elegir la cotización de ${nombre}`} onClick={onElegir}>Elegir</button>
    } else {
      accion = <button type="button" className="btn btn--secundario btn--chico" disabled title={`Venció el ${fmt(c.fechaValidez)}. Cargá una nueva.`}>Vencida</button>
    }
  }

  const dias = c.entregaEstimada ? diasHasta(c.entregaEstimada, hoy) : null
  return (
      <li className={['coti', elegida && 'is-elegida', !vigente && 'is-vencida', barata && 'is-barata', descartada && 'is-descartada', nueva && 'is-nueva'].filter(Boolean).join(' ')}>
        <div className="coti__prov"><strong title={nombre}>{nombre}</strong><div className="coti__chips">{chips}</div></div>
        <div className="coti__monto">
          <div className="coti__total"><Monto valor={t} moneda={c.moneda} /></div>
          <div className="coti__unit">{c.moneda} {NF.format(c.precioUnitario ?? 0)} × {NFC.format(item.cantidad)}</div>
          <div className="barra" aria-hidden="true">
            <span className="barra__relleno" style={{ width: `${Math.min(100, (t / tope) * 100).toFixed(1)}%` }} />
            {mismaMoneda && item.precioEstimado > 0 && <i className="barra__estimado" style={{ left: `${Math.min(100, (item.precioEstimado / tope) * 100).toFixed(1)}%` }} title="Estimado" />}
          </div>
          {dif}
        </div>
        <div className="coti__fechas">
          {c.fechaValidez == null ? 'Sin fecha de validez'
              : vigente ? <>Válida hasta <b className={`num${nVal <= 3 ? ' pronto' : ''}`}>{fmt(c.fechaValidez)}</b></>
                  : <span className="mal">Venció el <b className="num mal">{fmt(c.fechaValidez)}</b></span>}
          <br />
          Entrega {c.entregaEstimada ? <><b className="num">{fmt(c.entregaEstimada)}</b> <span>({dias} d)</span></> : <span>sin dato</span>}
        </div>
        <div className="coti__acciones">
          <Adjuntos
              tipo="cotizacion"
              entidadId={c.id}
              modoClip={true}
              multiple={false}
              soloLectura={!puedeEditar}
              adjuntosIniciales={adjuntosIniciales}
              cargarAlMontar={cargarAdjuntos}
              textoVacio="Sin presupuesto adjunto"
              onCambio={onAdjuntos}
              onError={onErrorAdjunto}
          />
          {accion}
        </div>
        {c.observaciones && <div className="coti__obs">{c.observaciones}</div>}
      </li>
  )
}

/* ============================================================
   Modales
   ============================================================ */
function ModalCotizacion({
                           item, proveedores, sugeridosIds, provInicial, onCerrar, onConflicto, onGuardada, onAvisar, onProveedorNuevo, onReintentarProveedores,
                         }) {
  const hoy = inicioDeHoy()
  const manana7 = new Date(hoy)
  manana7.setDate(manana7.getDate() + 7)
  const [provId, setProvId] = useState(provInicial ? String(provInicial) : '')
  const [moneda, setMoneda] = useState(item.monedaEstimada ?? 'ARS')
  const [unit, setUnit] = useState('')
  const [validez, setValidez] = useState(iso(manana7))
  const [entrega, setEntrega] = useState('')
  const [obs, setObs] = useState('')
  const [archivo, setArchivo] = useState([])
  const [erroresArchivo, setErroresArchivo] = useState(0)
  const [errores, setErrores] = useState({})
  const [alta, setAlta] = useState(false)
  const [razon, setRazon] = useState('')
  const [cuit, setCuit] = useState('')
  const [mail, setMail] = useState('')
  const [erroresAlta, setErroresAlta] = useState({})
  const [creando, setCreando] = useState(false)
  const [errorAlta, setErrorAlta] = useState(null)
  const { ocupado, error, ejecutar } = useAccion(onConflicto)

  const v = parseNum(unit)
  const totalVivo = v > 0 ? `${moneda} ${NF.format(redondear(v * item.cantidad))}` : '—'

  async function crearProveedor() {
    const nuevos = {}
    if (!razon.trim()) nuevos.razon = 'Escribí la razón social.'
    if (cuit.trim() && !/^\d{2}-\d{8}-\d$/.test(cuit.trim())) nuevos.cuit = 'Formato: 30-12345678-9'
    setErroresAlta(nuevos)
    setErrorAlta(null)
    if (Object.keys(nuevos).length) return
    setCreando(true)
    try {
      const cuerpo = { razonSocial: razon.trim() }
      if (cuit.trim()) cuerpo.cuit = cuit.trim()
      if (mail.trim()) cuerpo.email = mail.trim()
      if (item.categoriaId != null) cuerpo.categoriaIds = [item.categoriaId]
      const nuevo = await crearProveedorRapido(cuerpo)
      onProveedorNuevo(nuevo)
      setProvId(String(nuevo.id))
      setAlta(false)
      setRazon(''); setCuit(''); setMail('')
      onAvisar('exito', 'Proveedor creado', `${nuevo.razonSocial} · asociado a ${item.categoria}`)
    } catch (e) {
      setErrorAlta(e)
    } finally {
      setCreando(false)
    }
  }

  async function guardar(e) {
    e.preventDefault()
    const nuevos = {}
    if (!provId) nuevos.prov = 'Elegí el proveedor.'
    if (!(v > 0)) nuevos.unit = 'El precio unitario tiene que ser mayor a cero.'
    if (!validez) nuevos.val = 'Indicá hasta cuándo vale.'
    else if (validez < iso(hoy)) nuevos.val = 'La cotización no puede estar vencida: revisá la fecha de validez.'
    if (entrega && entrega < iso(hoy)) nuevos.ent = 'La entrega no puede ser anterior a hoy.'
    if (erroresArchivo > 0) nuevos.archivo = 'Descartá el archivo con error o elegí otro antes de guardar.'
    setErrores(nuevos)
    if (Object.keys(nuevos).length) return

    let creada = null
    const ok = await ejecutar(async () => {
      creada = await cargarCotizacion(item.id, {
        proveedorId: Number(provId),
        moneda,
        precioUnitario: redondear(v),
        fechaValidez: validez,
        entregaEstimada: entrega || null,
        observaciones: obs.trim() || null,
      })
    })
    if (!ok) return

    let presupuestoOk = true
    if (archivo.length > 0 && creada?.id != null) {
      try {
        await subirAdjuntoCotizacion(creada.id, archivo[0])
      } catch (err) {
        presupuestoOk = false
        onAvisar('error', 'Cotización guardada, pero falta el presupuesto', `${err.mensaje ?? 'No se pudo subir el archivo.'} Podés adjuntarlo después desde el clip de la fila.`)
      }
    }
    onGuardada(creada, presupuestoOk)
  }

  return (
      <Modal titulo="Cargar cotización" subtitulo={<>{item.detalle} · cantidad <b className="num">{NFC.format(item.cantidad)}</b>. El total se calcula solo.</>} onCancelar={ocupado ? () => {} : onCerrar}>
        <form onSubmit={guardar} noValidate>
          <div className="modal__cuerpo">
            <ErrorAccion error={error} />
            <div className="campo">
              <label htmlFor="gi-c-prov">Proveedor</label>
              <SelectProveedor
                  id="gi-c-prov" valor={provId} onChange={(x) => { setProvId(x); setErrores((p) => ({ ...p, prov: null })) }}
                  proveedores={proveedores} sugeridosIds={sugeridosIds} categoria={item.categoria}
                  invalido={!!errores.prov} onReintentar={onReintentarProveedores}
              />
              <CampoError id="gi-c-prov" mensaje={errores.prov} />
              <span className="campo__ayuda">
              Arriba los de la categoría <b>{item.categoria}</b>. ¿No está?{' '}
                <button type="button" className="enlace" onClick={() => setAlta(true)}>Dar de alta uno nuevo</button>
            </span>
            </div>

            {alta && (
                <div className="alta-rapida">
                  <div className="alta-rapida__cab">Proveedor nuevo <button type="button" className="btn btn--fantasma btn--chico" onClick={() => setAlta(false)}>Cancelar</button></div>
                  <div className="campo">
                    <label htmlFor="gi-a-razon">Razón social</label>
                    <input id="gi-a-razon" className="input" placeholder="Ej: Infocentro SRL" value={razon} aria-invalid={!!erroresAlta.razon || undefined} onChange={(e) => setRazon(e.target.value)} autoFocus />
                    <CampoError id="gi-a-razon" mensaje={erroresAlta.razon} />
                  </div>
                  <div className="fila-campos">
                    <div className="campo">
                      <label htmlFor="gi-a-cuit">CUIT <span className="campo__opc">(opcional)</span></label>
                      <input id="gi-a-cuit" className="input num" placeholder="30-12345678-9" value={cuit} aria-invalid={!!erroresAlta.cuit || undefined} onChange={(e) => setCuit(e.target.value)} />
                      <CampoError id="gi-a-cuit" mensaje={erroresAlta.cuit} />
                    </div>
                    <div className="campo">
                      <label htmlFor="gi-a-mail">Email <span className="campo__opc">(opcional)</span></label>
                      <input id="gi-a-mail" className="input" type="email" placeholder="ventas@proveedor.com" value={mail} onChange={(e) => setMail(e.target.value)} />
                    </div>
                  </div>
                  <span className="campo__ayuda">Queda asociado a <b>{item.categoria}</b>. El resto de los datos se completa después en Catálogo.</span>
                  <ErrorAccion error={errorAlta} />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Boton type="button" className="btn btn--primario btn--chico" ocupado={creando} textoOcupado="Creando…" onClick={crearProveedor}>Crear y usar</Boton>
                  </div>
                </div>
            )}

            <div className="fila-campos">
              <div className="campo">
                <label htmlFor="gi-c-unit">Precio unitario</label>
                <div className="monto-campo">
                  <select className="select" aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}><option>ARS</option><option>USD</option></select>
                  <input id="gi-c-unit" className="input input--num" inputMode="decimal" placeholder="0,00" value={unit} aria-invalid={!!errores.unit || undefined} onChange={(e) => { setUnit(e.target.value); setErrores((p) => ({ ...p, unit: null })) }} />
                </div>
                <CampoError id="gi-c-unit" mensaje={errores.unit} />
              </div>
              <div className="campo">
                <span className="campo__titulo">Total (× {NFC.format(item.cantidad)})</span>
                <div className="total-vivo"><span>se guarda así</span><b>{totalVivo}</b></div>
              </div>
            </div>

            <div className="fila-campos">
              <div className="campo">
                <label htmlFor="gi-c-val">Válida hasta</label>
                <input id="gi-c-val" className="input num" type="date" min={iso(hoy)} value={validez} aria-invalid={!!errores.val || undefined} onChange={(e) => { setValidez(e.target.value); setErrores((p) => ({ ...p, val: null })) }} />
                <CampoError id="gi-c-val" mensaje={errores.val} />
              </div>
              <div className="campo">
                <label htmlFor="gi-c-ent">Entrega estimada <span className="campo__opc">(opcional)</span></label>
                <input id="gi-c-ent" className="input num" type="date" min={iso(hoy)} value={entrega} aria-invalid={!!errores.ent || undefined} onChange={(e) => setEntrega(e.target.value)} />
                <CampoError id="gi-c-ent" mensaje={errores.ent} />
              </div>
            </div>

            <div className="campo">
              <label htmlFor="gi-c-obs">Observaciones <span className="campo__opc">(opcional)</span></label>
              <textarea id="gi-c-obs" className="textarea" maxLength={2000} placeholder="Ej: incluye envío, garantía 3 años, precio con IVA" value={obs} onChange={(e) => setObs(e.target.value)} />
            </div>

            <div className="campo">
              <Adjuntos
                  tipo="cotizacion"
                  entidadId={null}
                  archivosMemoria={archivo}
                  onChangeArchivosMemoria={setArchivo}
                  onChangeErrores={setErroresArchivo}
                  multiple={false}
                  compacto={true}
              />
              <CampoError id="gi-c-archivo" mensaje={errores.archivo} />
            </div>
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" disabled={ocupado} onClick={onCerrar}>Cancelar</button>
            <Boton type="submit" className="btn btn--primario" ocupado={ocupado} textoOcupado="Guardando…">Guardar cotización</Boton>
          </div>
        </form>
      </Modal>
  )
}

function ModalComprar({ item, elegida, nombreElegida, cadena, proveedores, sugeridosIds, onCerrar, onConflicto, onHecha, onReintentarProveedores }) {
  const [provId, setProvId] = useState('')
  const [errProv, setErrProv] = useState(null)
  const { ocupado, error, ejecutar } = useAccion(onConflicto)
  const quienesAprobaron = cadena?.pasos.flatMap(([, g]) => g.map((p) => p.quien)) ?? []

  async function confirmar() {
    const proveedorId = elegida ? elegida.proveedorId : Number(provId)
    if (!elegida && !proveedorId) { setErrProv('Indicá el proveedor: no hay una cotización elegida.'); return }
    let respuesta = null
    const ok = await ejecutar(async () => { respuesta = await comprarItem(item.id, { proveedorId, version: item.version }) })
    if (ok) onHecha(respuesta)
  }

  return (
      <Modal titulo="Registrar la compra" subtitulo="El ítem queda Comprado, se descartan las otras cotizaciones y se suma a una orden." onCancelar={ocupado ? () => {} : onCerrar}>
        <div className="modal__cuerpo">
          <dl className="resumen-modal">
            <dt>Ítem</dt><dd>{item.detalle} × {NFC.format(item.cantidad)}</dd>
            <dt>Total</dt><dd className="num">{item.monedaTotal} {NF.format(item.precioTotal)}</dd>
            {elegida && <><dt>Proveedor</dt><dd>{nombreElegida}</dd><dt>Cotización</dt><dd>{elegida.fechaValidez ? `válida hasta ${fmt(elegida.fechaValidez)}` : 'sin fecha de validez'}</dd></>}
            {quienesAprobaron.length > 0 && <><dt>Aprobó</dt><dd>{quienesAprobaron.join(', ')}</dd></>}
          </dl>
          {!elegida && (
              <div className="campo">
                <label htmlFor="gi-comprar-prov">Proveedor</label>
                <SelectProveedor
                    id="gi-comprar-prov" valor={provId} onChange={(x) => { setProvId(x); setErrProv(null) }}
                    proveedores={proveedores} sugeridosIds={sugeridosIds} categoria={item.categoria}
                    invalido={!!errProv} onReintentar={onReintentarProveedores}
                />
                <span className="campo__ayuda">El precio se fijó a mano: indicá a quién le comprás.</span>
                <CampoError id="gi-comprar-prov" mensaje={errProv} />
              </div>
          )}
          <ErrorAccion error={error} />
        </div>
        <div className="modal__pie">
          <button type="button" className="btn btn--fantasma" disabled={ocupado} onClick={onCerrar}>Volver</button>
          <Boton type="button" className="btn btn--acento" ocupado={ocupado} textoOcupado="Registrando…" onClick={confirmar}>Confirmar compra</Boton>
        </div>
      </Modal>
  )
}

const MOTIVOS = ['Hay stock en depósito', 'Fuera de presupuesto', 'No hay proveedor que lo cotice', 'Pedido duplicado']

function ModalRechazar({ item, onCerrar, onConflicto, onHecho }) {
  const [motivo, setMotivo] = useState('')
  const [err, setErr] = useState(null)
  const { ocupado, error, ejecutar } = useAccion(onConflicto)

  async function enviar(e) {
    e.preventDefault()
    if (!motivo.trim()) { setErr('Escribí el motivo: el solicitante lo va a ver.'); return }
    const ok = await ejecutar(() => rechazarItem(item.id, motivo.trim(), item.version))
    if (ok) onHecho()
  }

  return (
      <Modal titulo="Rechazar el ítem" subtitulo={`${item.solicitante} va a ver el motivo en su solicitud. No se puede deshacer.`} onCancelar={ocupado ? () => {} : onCerrar}>
        <form onSubmit={enviar} noValidate>
          <div className="modal__cuerpo">
            <div className="coti__chips">
              {MOTIVOS.map((m) => (
                  <button key={m} type="button" className="btn btn--secundario btn--chico" onClick={() => { setMotivo(`${m}. `); setErr(null) }}>{m}</button>
              ))}
            </div>
            <div className="campo">
              <label htmlFor="gi-r-motivo">Motivo</label>
              <textarea id="gi-r-motivo" className="textarea" maxLength={1000} placeholder="Contale al solicitante por qué no se compra" value={motivo} aria-invalid={!!err || undefined} onChange={(e) => { setMotivo(e.target.value); setErr(null) }} />
              <CampoError id="gi-r-motivo" mensaje={err} />
            </div>
            <ErrorAccion error={error} />
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" disabled={ocupado} onClick={onCerrar}>Volver</button>
            <Boton type="submit" className="btn btn--peligro-lleno" ocupado={ocupado} textoOcupado="Rechazando…">Rechazar ítem</Boton>
          </div>
        </form>
      </Modal>
  )
}

function ModalReinicio({ texto: detalle, onCerrar, onConfirmar }) {
  return (
      <Modal titulo="¿Cambiar el precio?" onCancelar={onCerrar}>
        <div className="modal__cuerpo">
          <Aviso titulo="La aprobación vuelve a empezar">
            {detalle} Las aprobaciones que ya se dieron se pierden y la cadena se vuelve a armar con el monto nuevo.
          </Aviso>
        </div>
        <div className="modal__pie">
          <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Volver</button>
          <button type="button" className="btn btn--primario" onClick={onConfirmar}>Sí, cambiar el precio</button>
        </div>
      </Modal>
  )
}

/* ============================================================
   Formularios del lateral
   ============================================================ */
function FormManual({ item, ocupado, onCancelar, onFijar }) {
  const [mon, setMon] = useState(item.monedaTotal ?? item.monedaEstimada ?? 'ARS')
  const [valor, setValor] = useState(item.precioTotal != null && item.cotizacionElegidaId == null ? NF.format(item.precioTotal) : '')
  const [err, setErr] = useState(null)
  function enviar(e) {
    e.preventDefault()
    const v = parseNum(valor)
    if (!(v > 0)) { setErr('Escribí un precio mayor a cero.'); return }
    onFijar(redondear(v), mon)
  }
  return (
      <form className="manual" onSubmit={enviar} noValidate>
        <div className="campo">
          <label htmlFor="gi-m-total">Precio total a mano</label>
          <div className="monto-campo">
            <select className="select" aria-label="Moneda" value={mon} onChange={(e) => setMon(e.target.value)}><option>ARS</option><option>USD</option></select>
            <input id="gi-m-total" className="input input--num" inputMode="decimal" placeholder="0,00" value={valor} aria-invalid={!!err || undefined} autoFocus onChange={(e) => { setValor(e.target.value); setErr(null) }} />
          </div>
          <CampoError id="gi-m-total" mensaje={err} />
          <span className="campo__ayuda">Para cuando no hay cotización formal (ej: precio de lista). Después vas a tener que indicar el proveedor al comprar.</span>
        </div>
        <div className="manual__acciones">
          <button type="button" className="btn btn--fantasma btn--chico" onClick={onCancelar}>Cancelar</button>
          <Boton type="submit" className="btn btn--primario btn--chico" ocupado={ocupado} textoOcupado="Fijando…">Fijar precio</Boton>
        </div>
      </form>
  )
}

function FormCompra({ item, ocupado, onCancelar, onGuardar }) {
  const [total, setTotal] = useState(NF.format(item.precioTotal))
  const [envio, setEnvio] = useState(item.montoEnvio != null ? NF.format(item.montoEnvio) : '')
  const [err, setErr] = useState(null)
  function enviar(e) {
    e.preventDefault()
    const v = parseNum(total)
    if (!(v > 0)) { setErr('Tiene que ser mayor a cero.'); return }
    const env = envio.trim() === '' ? null : parseNum(envio)
    if (env != null && !(env >= 0)) { setErr('El envío no es válido.'); return }
    onGuardar(redondear(v), env == null ? null : redondear(env))
  }
  return (
      <form className="manual" onSubmit={enviar} noValidate>
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="gi-e-total">Precio total final</label>
            <input id="gi-e-total" className="input input--num" inputMode="decimal" value={total} aria-invalid={!!err || undefined} autoFocus onChange={(e) => { setTotal(e.target.value); setErr(null) }} />
          </div>
          <div className="campo">
            <label htmlFor="gi-e-envio">Envío</label>
            <input id="gi-e-envio" className="input input--num" inputMode="decimal" placeholder="0" value={envio} onChange={(e) => { setEnvio(e.target.value); setErr(null) }} />
          </div>
        </div>
        <CampoError id="gi-e-total" mensaje={err} />
        <span className="campo__ayuda">En {item.monedaTotal}. El cambio queda en el historial con el valor anterior.</span>
        <div className="manual__acciones">
          <button type="button" className="btn btn--fantasma btn--chico" onClick={onCancelar}>Cancelar</button>
          <Boton type="submit" className="btn btn--primario btn--chico" ocupado={ocupado} textoOcupado="Guardando…">Guardar</Boton>
        </div>
      </form>
  )
}

/* ============================================================
   Esqueleto
   ============================================================ */
function Esqueleto() {
  const l = (w, h = 14) => <div className="esq" style={{ width: w, maxWidth: '100%', height: h }} />
  return (
      <main className="gestion-item" aria-busy="true">
        <span className="sr" role="status">Cargando ítem…</span>
        <div style={{ display: 'grid', gap: 14, margin: '10px 0 24px' }}>{l('120px', 12)}{l('360px', 34)}{l('240px', 20)}</div>
        <div className="esq" style={{ height: 52, marginBottom: 24, borderRadius: 8 }} />
        <div className="grilla">
          <div className="columna">
            {[1, 2].map((i) => (
                <div key={i} className="card"><div className="card__cuerpo" style={{ display: 'grid', gap: 14 }}>{l('40%', 18)}{l('100%', 44)}{l('100%', 44)}{l('100%', 44)}</div></div>
            ))}
          </div>
          <div className="card"><div className="card__cuerpo" style={{ display: 'grid', gap: 14 }}>{l('50%', 14)}{l('100%', 64)}{l('100%', 120)}{l('100%', 52)}</div></div>
        </div>
      </main>
  )
}

/* ============================================================
   Pantalla
   ============================================================ */
// Al cambiar de ítem se remonta el contenido: todo el estado (modales, conflicto, etc.) arranca de cero.
export default function GestionItem() {
  const { itemId } = useParams()
  // Un id que no es un número no puede ser un ítem: directo a la bandeja, sin preguntarle al backend.
  if (!/^\d+$/.test(itemId)) return <VolverABandeja itemId={itemId} />
  return <GestionItemContenido key={itemId} itemId={itemId} />
}

// Ítem inexistente (o que ya no está en la bandeja): no se muestra la pantalla, se vuelve a la bandeja con un aviso.
function VolverABandeja({ itemId }) {
  return <Navigate to="/bandeja" replace state={{ itemInexistente: itemId }} />
}

function GestionItemContenido({ itemId }) {
  const { usuario } = useAuth()
  const [consulta, setConsulta] = useState(null) // { id, datos } | { id, error }
  const [intento, setIntento] = useState(0)
  const [proveedores, setProveedores] = useState({ sugeridos: [], todos: null })
  const [conflicto, setConflicto] = useState(false)
  const [modal, setModal] = useState(null) // { tipo: 'cotizacion' | 'comprar' | 'rechazar' | 'reinicio', ... }
  const [manual, setManual] = useState(false)
  const [editandoCompra, setEditandoCompra] = useState(false)
  const [verVencidas, setVerVencidas] = useState(true)
  const [ocupado, setOcupado] = useState(null)
  const [toasts, setToasts] = useState([])
  const [cotiNuevaId, setCotiNuevaId] = useState(null)
  const [flashDecision, setFlashDecision] = useState(false)
  const [adjuntosCoti, setAdjuntosCoti] = useState({}) // cotizaciónId -> lista (la informa <Adjuntos onCambio>)
  const [cadenaRemota, setCadenaRemota] = useState({ paraClave: null, datos: null, error: null })
  const [reintentoCadena, setReintentoCadena] = useState(0)

  const secuencia = useRef(0)
  const temporizadores = useRef(new Set())
  const toastSeq = useRef(0)

  const item = consulta?.id === itemId ? consulta.datos : undefined

  useEffect(() => {
    const timers = temporizadores.current
    return () => timers.forEach(clearTimeout)
  }, [])

  function despues(ms, fn) {
    const t = setTimeout(() => { temporizadores.current.delete(t); fn() }, ms)
    temporizadores.current.add(t)
  }

  function avisar(tipo, titulo, detalle) {
    const clave = ++toastSeq.current
    setToasts((actuales) => [...actuales, { clave, tipo, titulo, detalle }])
    despues(6000, () => setToasts((actuales) => actuales.filter((t) => t.clave !== clave)))
  }

  function resaltarDecision() {
    setFlashDecision(true)
    despues(2400, () => setFlashDecision(false))
  }

  // Carga inicial: el ítem es obligatorio; sugeridos y catálogo de proveedores no bloquean la pantalla.
  useEffect(() => {
    let activo = true
    const mia = ++secuencia.current
    Promise.all([
      cargarGestion(itemId),
      sugerirProveedores(itemId).then((r) => listaDe(r).map(normalizarProveedor)).catch(() => []),
      cargarCatalogo().catch(() => null),
    ]).then(([datos, sugeridos, todos]) => {
      if (!activo || mia !== secuencia.current) return
      setProveedores({ sugeridos, todos })
      setConsulta({ id: itemId, datos })
    }).catch((error) => { if (activo) setConsulta({ id: itemId, error }) })
    return () => { activo = false }
  }, [itemId, intento])

  const itemIdTitulo = item?.id
  useEffect(() => {
    if (itemIdTitulo != null) document.title = `Ítem #${itemIdTitulo} · Compras`
  }, [itemIdTitulo])

  // La cadena viene embebida o se pide aparte; se vuelve a pedir cuando cambia el ítem (versión, precio, estados).
  const cadenaEmbebida = item?.cadena ? normalizarCadena(item.cadena) : null
  const necesitaCadena = !!item && !item.cadena && item.precioTotal != null
  const claveCadena = item ? [item.id, item.version, item.precioTotal, item.monedaTotal, item.estadoAprobacion, item.estado].join('|') : null
  const itemIdActual = item?.id
  // "Cargando" se deriva: hasta que no llega la respuesta de este ítem / intento no hay `paraClave` igual.
  const claveIntento = `${itemIdActual}|${reintentoCadena}`
  useEffect(() => {
    if (!necesitaCadena) return undefined
    let activo = true
    obtenerAprobacion(itemIdActual)
        .then((d) => { if (activo) setCadenaRemota({ paraClave: claveIntento, datos: normalizarCadena(d), error: null }) })
        .catch((e) => { if (activo) setCadenaRemota({ paraClave: claveIntento, datos: null, error: e?.status === 404 ? null : e }) })
    return () => { activo = false }
  }, [necesitaCadena, itemIdActual, claveCadena, claveIntento])
  const cargandoCadena = necesitaCadena && cadenaRemota.paraClave !== claveIntento
  const cadena = cadenaEmbebida ?? (necesitaCadena ? cadenaRemota.datos : null)

  /* ---------- Acciones ---------- */
  async function recargar() {
    const mia = ++secuencia.current
    try {
      const datos = await cargarGestion(itemId)
      if (mia === secuencia.current) setConsulta({ id: itemId, datos })
      return datos
    } catch (e) {
      avisar('error', 'No se pudo actualizar el ítem', e?.mensaje ?? 'Volvé a intentar en un momento.')
      return false
    }
  }

  function activarConflicto() {
    setConflicto(true)
    setModal(null)
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  async function correr(clave, fn, tituloError) {
    setOcupado(clave)
    try {
      await fn()
      return true
    } catch (e) {
      if (e?.status === 409) activarConflicto()
      else avisar('error', tituloError, e?.mensaje ?? e?.message ?? 'Volvé a intentar.')
      return false
    } finally {
      setOcupado(null)
    }
  }

  async function recargarConflicto() {
    setOcupado('recargar')
    const ok = await recargar()
    setOcupado(null)
    if (ok) {
      setConflicto(false)
      avisar('info', 'Ítem actualizado', 'Ya ves la última versión.')
    }
  }

  async function recargarProveedores() {
    const [sugeridos, todos] = await Promise.all([
      sugerirProveedores(itemId).then((r) => listaDe(r).map(normalizarProveedor)).catch(() => proveedores.sugeridos),
      cargarCatalogo().catch(() => null),
    ])
    setProveedores({ sugeridos, todos: todos ?? proveedores.todos })
  }

  // Tiempo real: cuando un aprobador decide o el ítem cambia por otro lado, se recarga y se avisa.
  // Los cambios de precio no: en esta pantalla los hace el propio Encargado.
  useRecargaEnVivo(
      (senal) => String(senal.itemId) === String(itemId) && senal.tipo !== 'PRECIO_ACTUALIZADO',
      async () => {
        if (!item || conflicto || modal) return
        const antes = item.estadoAprobacion
        const nuevo = await recargar()
        if (!nuevo || nuevo.estadoAprobacion === antes) return
        resaltarDecision()
        if (nuevo.estadoAprobacion === 'APROBADA') avisar('exito', 'La compra quedó aprobada', 'Ya podés registrar la compra.')
        else if (nuevo.estadoAprobacion === 'RECHAZADA') avisar('error', 'Un aprobador rechazó el ítem', 'Mirá el motivo en la cadena.')
        else avisar('info', 'La aprobación avanzó', 'Mirá la cadena para ver a quién le toca.')
      },
  )

  // Pide confirmación antes de tocar el precio si la cadena ya tiene aprobaciones.
  function conReinicio(fn, detalle) {
    if (hayAprobado(cadena)) setModal({ tipo: 'reinicio', texto: detalle, fn })
    else fn()
  }

  if (consulta?.id !== itemId) return <Esqueleto />
  const error = consulta.error
  if (error?.status === 404 || error?.status === 400) return <VolverABandeja itemId={itemId} />
  if (error?.status === 403) return <PaginaEstado tipo={403} texto={error.mensaje} />
  if (error) {
    return (
        <main className="contenido-pagina">
          <EstadoPeticion error={error} reintentar={() => { setConsulta(null); setIntento((n) => n + 1) }} />
        </main>
    )
  }

  /* ---------- Derivados ---------- */
  const hoy = inicioDeHoy()
  const esMio = item.encargadoId != null && usuario?.id != null && String(item.encargadoId) === String(usuario.id)
  const enCotizacion = item.estado === 'EN_COTIZACION'
  const puedeEditar = esMio && enCotizacion && !conflicto
  const ajeno = enCotizacion && !esMio && item.encargadoId != null
  const sinTomar = item.encargadoId == null && !['COMPRADO', 'RECHAZADO', 'CANCELADO'].includes(item.estado)
  const sugeridosIds = new Set(proveedores.sugeridos.map((p) => p.id))
  const catalogo = new Map([...(proveedores.todos ?? []), ...proveedores.sugeridos].map((p) => [p.id, p.razonSocial]))
  const nombreProv = (c) => c.proveedorNombre ?? catalogo.get(c.proveedorId) ?? `Proveedor #${c.proveedorId}`
  const vigente = (c) => c.vigente ?? (!c.fechaValidez || diasHasta(c.fechaValidez, hoy) >= 0)
  const elegida = item.cotizaciones.find((c) => c.id === item.cotizacionElegidaId)
  const elegidaVencida = !!elegida && !vigente(elegida)
  const paso = pasoDe(item)
  const listoParaComprar = item.estadoAprobacion === 'APROBADA' && esMio && !conflicto && enCotizacion
  const nombreEncargado = item.encargadoNombre ?? (esMio ? usuario?.nombre : null) ?? 'Sin asignar'
  const necesita = item.fechaNecesaria ? diasHasta(item.fechaNecesaria, hoy) : null
  const ocupadoAlgo = ocupado != null

  /* ---------- Handlers de acciones ---------- */
  const elegir = (c) => conReinicio(async () => {
    const ok = await correr('elegir', () => elegirCotizacion(item.id, c.id, item.version), 'No se pudo elegir la cotización')
    if (ok) {
      await recargar()
      resaltarDecision()
      avisar('nuevo', 'Precio fijado', `${nombreProv(c)} · ${c.moneda} ${NF.format(c.total)}.`)
    }
  }, `Vas a pasar a la cotización de ${nombreProv(c)} (${c.moneda} ${NF.format(c.total)}).`)

  const quitarPrecio = () => conReinicio(async () => {
    const ok = await correr('quitar', () => quitarPrecioTotal(item.id, item.version), 'No se pudo quitar el precio')
    if (ok) {
      setManual(false)
      await recargar()
      avisar('info', 'Precio quitado', 'El ítem vuelve a evaluarse con el precio estimado.')
    }
  }, 'Vas a quitar el precio total.')

  const fijarManual = (valor, moneda) => conReinicio(async () => {
    const ok = await correr('manual', () => fijarPrecioTotal(item.id, { precioTotal: valor, moneda, version: item.version }), 'No se pudo fijar el precio')
    if (ok) {
      setManual(false)
      await recargar()
      resaltarDecision()
      avisar('nuevo', 'Precio fijado a mano', `${moneda} ${NF.format(valor)}.`)
    }
  }, `Vas a fijar ${moneda} ${NF.format(valor)} a mano.`)

  async function guardarCompra(valor, envio) {
    const antes = item.precioTotal
    const ok = await correr('compra', () => editarCompra(item.id, { precioTotal: valor, montoEnvio: envio, version: item.version }), 'No se pudo actualizar la compra')
    if (ok) {
      setEditandoCompra(false)
      await recargar()
      resaltarDecision()
      avisar('exito', 'Compra actualizada', antes !== valor
          ? `Total: ${item.monedaTotal} ${NF.format(antes)} → ${NF.format(valor)}${envio != null ? ` · envío ${NF.format(envio)}` : ''}`
          : `Envío: ${item.monedaTotal} ${NF.format(envio ?? 0)}`)
    }
  }

  async function pasarmelo() {
    const ok = await correr('pasarmelo', () => reasignarItem(item.id), 'No se pudo reasignar el ítem')
    if (ok) {
      await recargar()
      avisar('exito', 'Ahora el ítem es tuyo', `${nombreEncargado} recibe un aviso.`)
    }
  }

  async function tomar() {
    const ok = await correr('tomar', () => tomarItem(item.id), 'No se pudo tomar el ítem')
    if (ok) {
      await recargar()
      avisar('exito', 'Tomaste el ítem', 'Ya podés cargar cotizaciones.')
    }
  }

  /* ---------- Piezas de render ---------- */
  const badgeGestion = {
    EN_COTIZACION: <Badge clase="cotizacion" icono="lupa">En cotización</Badge>,
    COMPRADO: <Badge clase="comprado" icono="check">Comprado</Badge>,
    RECHAZADO: <Badge clase="rechazado" icono="x">Rechazado</Badge>,
    CANCELADO: <Badge clase="cancelado" icono="x">Cancelado</Badge>,
    PENDIENTE: <Badge clase="pendiente" icono="vacio">Pendiente</Badge>,
  }[item.estado] ?? (sinTomar ? <Badge clase="pendiente" icono="vacio">Sin tomar</Badge> : null)
  const badgeAprob = !enCotizacion ? null
      : item.estadoAprobacion === 'APROBADA' ? <Badge clase="aprobada" icono="check">Aprobado · para comprar</Badge>
          : item.estadoAprobacion === 'EN_CURSO' ? <Badge clase="curso" icono="reloj">Aprobación en curso</Badge>
              : <Badge clase="pendiente" icono="vacio">Falta fijar el precio</Badge>

  const hintNecesita = necesita == null ? null
      : necesita < 0 ? <span className="fecha__hint fecha__hint--vencida">vencida</span>
          : necesita <= 3 ? <span className="fecha__hint fecha__hint--pronto">{necesita === 0 ? 'es hoy' : `en ${necesita} ${necesita === 1 ? 'día' : 'días'}`}</span> : null

  const cotizaciones = item.cotizaciones
  const vencidasCount = cotizaciones.filter((c) => !vigente(c) && c.estado !== 'DESCARTADA').length
  const visibles = cotizaciones.filter((c) => verVencidas || vigente(c) || c.estado === 'SELECCIONADA')
  const monedas = [...new Set(visibles.map((c) => c.moneda))].sort()
  const cotizados = new Set(cotizaciones.map((c) => c.proveedorId))
  const sugeridosLista = proveedores.sugeridos
  const adjuntosDe = (c) => (Array.isArray(c.adjuntos) ? c.adjuntos : adjuntosCoti[c.id] ?? (c.tieneAdjunto === false ? [] : null))

  const bloqueSugeridos = puedeEditar && sugeridosLista.length > 0 && (
      <div className="sugeridos">
        <div className="sub">Proveedores de {item.categoria} · {sugeridosLista.filter((p) => !cotizados.has(p.id)).length} sin cotizar</div>
        <div className="sugeridos__lista">
          {sugeridosLista.map((p) => (cotizados.has(p.id)
              ? <span key={p.id} className="sugerido sugerido--hecho"><Svg k="check" /> {p.razonSocial}</span>
              : (
                  <span key={p.id} className="sugerido">{p.razonSocial}{' '}
                    <button type="button" onClick={() => setModal({ tipo: 'cotizacion', provId: p.id })}>Cargar</button>
            </span>
              )))}
        </div>
      </div>
  )

  const cardCotizaciones = (
      <section className="card" aria-label="Cotizaciones">
        <div className="card__cab">
          <h2>Cotizaciones <span className="cuenta">{cotizaciones.length}</span></h2>
          {puedeEditar && <button type="button" className="btn btn--primario btn--chico" onClick={() => setModal({ tipo: 'cotizacion', provId: null })}>+ Cargar cotización</button>}
        </div>
        {cotizaciones.length === 0 ? (
            <>
              <div className="vacio">
                <div className="vacio__icono"><Svg k="lupa" /></div>
                <h3>Todavía no hay cotizaciones</h3>
                <p>Pedile precio a los proveedores de la categoría y cargá cada respuesta acá para compararlas.</p>
              </div>
              {bloqueSugeridos}
            </>
        ) : (
            <>
              {item.todasVencidas && enCotizacion && (
                  <div className="card__cuerpo">
                    <Aviso tipo="error" icono="error" titulo="Todas las cotizaciones están vencidas">Cargá una nueva para poder elegir y comprar.</Aviso>
                  </div>
              )}
              <div className="comparar__barra">
                <div className="leyenda">
                  <span>{item.precioEstimado != null && <><i />Precio estimado por el solicitante ({item.monedaEstimada} {NF.format(item.precioEstimado)})</>}</span>
                  <span>Ordenadas por total, separadas por moneda</span>
                </div>
                {vencidasCount > 0 && (
                    <label className="switch-vencidas">
                      <input type="checkbox" checked={verVencidas} onChange={(e) => setVerVencidas(e.target.checked)} /> Mostrar vencidas ({vencidasCount})
                    </label>
                )}
              </div>
              {monedas.map((m) => {
                const cs = visibles.filter((c) => c.moneda === m).sort((a, b) => (vigente(b) - vigente(a)) || (a.total - b.total))
                const vig = cs.filter((c) => vigente(c) && c.estado !== 'DESCARTADA')
                const min = vig.length ? Math.min(...vig.map((c) => c.total)) : null
                const conEntrega = vig.filter((c) => c.entregaEstimada)
                const minEnt = conEntrega.length ? Math.min(...conEntrega.map((c) => +c.entregaEstimada)) : null
                const tope = (Math.max(...cs.map((c) => c.total), m === item.monedaEstimada ? (item.precioEstimado ?? 0) : 0) * 1.08) || 1
                return (
                    <div key={m}>
                      {monedas.length > 1 && <div className="grupo-mon"><span>EN {m}</span><span>{cs.length} {cs.length === 1 ? 'cotización' : 'cotizaciones'}</span></div>}
                      <ul className="cotis">
                        {cs.map((c) => {
                          const adjuntosIni = adjuntosDe(c)
                          return (
                              <FilaCotizacion
                                  key={c.id}
                                  c={c}
                                  item={item}
                                  hoy={hoy}
                                  tope={tope}
                                  nombre={nombreProv(c)}
                                  barata={vig.length > 1 && c.total === min && vigente(c)}
                                  rapida={vig.length > 1 && !!c.entregaEstimada && +c.entregaEstimada === minEnt && vigente(c)}
                                  puedeEditar={puedeEditar}
                                  ocupado={ocupadoAlgo}
                                  nueva={cotiNuevaId === c.id}
                                  adjuntosIniciales={adjuntosIni}
                                  cargarAdjuntos={!Array.isArray(c.adjuntos) && c.tieneAdjunto !== false}
                                  onElegir={() => elegir(c)}
                                  onQuitar={quitarPrecio}
                                  onAdjuntos={(lista) => setAdjuntosCoti((previos) => ({ ...previos, [c.id]: lista }))}
                                  onErrorAdjunto={(msg) => avisar('error', 'Error con el presupuesto', msg)}
                              />
                          )
                        })}
                      </ul>
                    </div>
                )
              })}
              {enCotizacion && bloqueSugeridos}
            </>
        )}
      </section>
  )

  const cardPedido = (
      <section className="card" aria-label="Lo que pidió el solicitante">
        <div className="card__cab">
          <h2>Lo que pidió el solicitante</h2>
          {item.solicitadoEn && <span className="card__cab-sub">Solicitado el {fmtHora(item.solicitadoEn)}</span>}
        </div>
        <div className="card__cuerpo pedido">
          <div>
            <dl className="datos">
              <dt>Tipo</dt><dd>{item.tipo[0] + item.tipo.slice(1).toLowerCase()}</dd>
              <dt>Detalle</dt><dd>{item.detalle}</dd>
              <dt>Cantidad</dt><dd className="num">{NFC.format(item.cantidad)}</dd>
              <dt>Estimado</dt>
              <dd className="precio">
                {item.precioEstimado != null ? <Monto valor={item.precioEstimado} moneda={item.monedaEstimada} /> : '—'}{' '}
                <span className="campo__opc" style={{ fontFamily: 'var(--sans)' }}>total</span>
              </dd>
            </dl>
            {item.observaciones?.trim() && <div className="obs"><strong>OBSERVACIONES DE LA SOLICITUD</strong>{item.observaciones}</div>}
          </div>
          <div>
            <div className="sub">Adjuntos del solicitante</div>
            <Adjuntos
                tipo="item"
                entidadId={item.id}
                soloLectura={true}
                adjuntosIniciales={Array.isArray(item.adjuntos) ? item.adjuntos : null}
                cargarAlMontar={!Array.isArray(item.adjuntos)}
                textoVacio="Sin adjuntos"
            />
          </div>
        </div>
      </section>
  )

  /* Lateral: precio → aprobación → compra */
  const bloquePrecio = (() => {
    let total = <dd className="falta">Sin fijar</dd>
    if (item.precioTotal != null) {
      const origen = elegida ? `de ${nombreProv(elegida)}` : 'fijado a mano'
      let dif = null
      if (item.monedaTotal === item.monedaEstimada && item.precioEstimado != null) {
        const d = redondear(item.precioTotal - item.precioEstimado)
        dif = d === 0 ? null : <> · <span className={`dif dif--${d > 0 ? 'arriba' : 'abajo'}`}>{d > 0 ? '+' : '−'}{NF.format(Math.abs(d))}</span></>
      }
      total = <dd><Monto valor={item.precioTotal} moneda={item.monedaTotal} /><span className="origen">{origen}{dif}</span></dd>
    }
    let acciones = null
    if (puedeEditar) {
      acciones = manual
          ? <FormManual item={item} ocupado={ocupado === 'manual'} onCancelar={() => setManual(false)} onFijar={fijarManual} />
          : (
              <div className="enlaces">
                <button type="button" className="enlace" disabled={ocupadoAlgo} onClick={() => setManual(true)}>{item.precioTotal != null && !elegida ? 'Cambiar el precio' : 'Fijar a mano'}</button>
                {item.precioTotal != null && <button type="button" className="enlace" disabled={ocupadoAlgo} onClick={quitarPrecio}>Quitar el precio</button>}
              </div>
          )
    }
    return (
        <>
          <div>
            <div className="sub">1 · Precio</div>
            <dl className="precios-lado">
              <div><dt>Estimado</dt><dd>{item.precioEstimado != null ? <Monto valor={item.precioEstimado} moneda={item.monedaEstimada} /> : '—'}</dd></div>
              <div><dt>Total</dt>{total}</div>
            </dl>
            {item.montoEnvio != null && <div className="campo__ayuda" style={{ marginTop: 8 }}>Envío: <span className="num">{item.monedaTotal} {NF.format(item.montoEnvio)}</span></div>}
          </div>
          {item.precioTotal == null && puedeEditar && !manual && (
              <p className="nota-ayuda">
                {cotizaciones.some(vigente) ? <>Tocá <b>Elegir</b> en una cotización vigente</> : 'Cargá una cotización'} o fijalo a mano. Con el precio se arma la cadena de aprobación.
              </p>
          )}
          {acciones}
        </>
    )
  })()

  const bloqueComprar = (() => {
    let motivo = ''
    if (!esMio) motivo = 'Solo puede comprar quien tiene el ítem asignado.'
    else if (item.precioTotal == null) motivo = 'Primero fijá el precio total.'
    else if (item.estadoAprobacion !== 'APROBADA') {
      const activos = activosDe(cadena)
      motivo = `Se habilita cuando aprueben todos.${activos.length ? ` Ahora le toca a ${activos.map((g) => g.quien).join(' y ')}.` : ''}`
    } else if (conflicto) motivo = 'Recargá el ítem antes de seguir.'
    const habilitado = listoParaComprar && !elegidaVencida
    return (
        <div>
          <div className="sub">3 · Compra</div>
          {elegidaVencida && (
              <Aviso tipo="error" icono="error" titulo="La cotización elegida venció">
                Cargá una nueva antes de comprar. <span className="codigo">COTIZACION_VENCIDA</span>
              </Aviso>
          )}
          <button
              type="button" className="btn btn--acento btn--grande" style={elegidaVencida ? { marginTop: 10 } : undefined}
              disabled={!habilitado || ocupadoAlgo} aria-disabled={!habilitado || undefined}
              onClick={() => setModal({ tipo: 'comprar' })}
          >
            {!habilitado && <Svg k="candado" className="candado" />}Registrar la compra
          </button>
          {motivo
              ? <p className="comprar__motivo"><Svg k="info" />{motivo}</p>
              : <p className="comprar__motivo"><Svg k="check" />Aprobado por todos. {elegida ? `Se compra a ${nombreProv(elegida)}.` : 'Vas a indicar el proveedor al confirmar.'}</p>}
        </div>
    )
  })()

  const bloqueComprado = (
      <>
        <div>
          <div className="sub">3 · Compra</div>
          <div className="resultado resultado--ok">
            <strong>Comprado a {item.proveedorCompraNombre ?? (item.proveedorCompraId != null ? catalogo.get(item.proveedorCompraId) : null) ?? (elegida ? nombreProv(elegida) : '—')}</strong>
            <span>
            {item.ordenNumero
                ? <>Se sumó a la orden {item.ordenId != null ? <Link to={`/ordenes/${item.ordenId}`} className="num">{item.ordenNumero}</Link> : <span className="num">{item.ordenNumero}</span>}. La marcás como Enviada desde Órdenes.</>
                : 'La compra quedó registrada.'}
          </span>
          </div>
        </div>
        {esMio && (editandoCompra
            ? <FormCompra item={item} ocupado={ocupado === 'compra'} onCancelar={() => setEditandoCompra(false)} onGuardar={guardarCompra} />
            : <div className="enlaces"><button type="button" className="enlace" disabled={conflicto || ocupadoAlgo} onClick={() => setEditandoCompra(true)}>Corregir precio o cargar envío</button></div>)}
      </>
  )

  const cardDecision = item.estado === 'RECHAZADO' ? (
      <section className="card decision">
        <div className="card__cab"><h2>Resultado</h2></div>
        <div className="card__cuerpo">
          <div className="resultado resultado--no">
            <strong>Rechazado{item.rechazadoPor ? ` por ${item.rechazadoPor}` : ''}</strong>
            {item.motivoRechazo && <span>{item.motivoRechazo}</span>}
          </div>
          <p className="nota-ayuda">
            {item.solicitante} ya ve el motivo en la solicitud {item.solicitudId != null ? <Link to={`/solicitudes/${item.solicitudId}`}>#{item.solicitudId}</Link> : ''}.
          </p>
        </div>
      </section>
  ) : (
      <section className={`card decision${flashDecision ? ' is-flash' : ''}`}>
        <div className="card__cab"><h2>Precio, aprobación y compra</h2></div>
        <div className="card__cuerpo">
          {bloquePrecio}
          <div className="separador" />
          <BloqueCadena
              cadena={cadena} cargando={cargandoCadena} error={necesitaCadena && !cargandoCadena ? cadenaRemota.error : null}
              onReintentar={() => setReintentoCadena((n) => n + 1)} precioFijado={item.precioTotal != null}
          />
          <div className="separador" />
          {item.estado === 'COMPRADO' ? bloqueComprado : bloqueComprar}
          {enCotizacion && esMio && (
              <>
                <div className="separador" />
                <div className="enlaces">
                  <button type="button" className="enlace enlace--peligro" disabled={conflicto || ocupadoAlgo} onClick={() => setModal({ tipo: 'rechazar' })}>Rechazar el ítem…</button>
                </div>
              </>
          )}
        </div>
      </section>
  )

  const barraMovil = puedeEditar && (
      <div className="barra-movil">
        <div className="barra-movil__txt">
          {item.precioTotal != null
              ? <><span>Total</span><b>{item.monedaTotal} {NF.format(item.precioTotal)}</b></>
              : <><span>{cotizaciones.length} {cotizaciones.length === 1 ? 'cotización' : 'cotizaciones'}</span><b>Sin precio</b></>}
        </div>
        {paso === 'comprar'
            ? <button type="button" className="btn btn--acento" disabled={elegidaVencida || ocupadoAlgo} onClick={() => setModal({ tipo: 'comprar' })}>Registrar la compra</button>
            : paso === 'aprobacion'
                ? <button type="button" className="btn btn--secundario" disabled><Svg k="candado" className="candado" />Esperando aprobación</button>
                : <button type="button" className="btn btn--primario" onClick={() => setModal({ tipo: 'cotizacion', provId: null })}>+ Cotización</button>}
      </div>
  )

  return (
      <main className="gestion-item">
        <nav className="migas" aria-label="Migas">
          <Link to="/bandeja">Bandeja</Link><span aria-hidden="true">›</span><span>Ítem <span className="num">#{item.id}</span></span>
        </nav>

        <div className="cabecera">
          <div style={{ minWidth: 0 }}>
            <div className="cabecera__titulo"><h1 className="titulo">{item.detalle}</h1></div>
            <div className="cabecera__badges">{badgeGestion}{badgeAprob}</div>
            <dl className="meta">
              <div>
                <dt>Solicitud</dt>
                <dd>
                  {item.solicitudId != null ? <Link to={`/solicitudes/${item.solicitudId}`} className="num">#{item.solicitudId}</Link> : '—'}
                  {' · '}{item.solicitante}{item.sector ? ` · ${item.sector}` : ''}
                </dd>
              </div>
              <div><dt>Cantidad</dt><dd className="num">{NFC.format(item.cantidad)}</dd></div>
              <div><dt>Categoría</dt><dd>{item.categoria}</dd></div>
              <div><dt>Urgencia</dt><dd><Urgencia valor={item.urgencia} /></dd></div>
              <div><dt>La necesita</dt><dd className="num">{item.fechaNecesaria ? fmt(item.fechaNecesaria) : '—'}{hintNecesita}</dd></div>
            </dl>
          </div>
          <div className="encargado">
            <span className="avatar" aria-hidden="true">{item.encargadoId != null ? iniciales(nombreEncargado) : '—'}</span>
            <span>Encargado<br /><b>{esMio && <><span className="vos">VOS</span>{' '}</>}{nombreEncargado}</b></span>
          </div>
        </div>

        {conflicto && (
            <Aviso
                suelto role="alert" titulo="Alguien modificó este ítem mientras lo tenías abierto"
                acciones={<Boton type="button" className="btn btn--primario btn--chico" ocupado={ocupado === 'recargar'} textoOcupado="Recargando…" onClick={recargarConflicto}>Recargar el ítem</Boton>}
            >
              Para no pisar sus cambios, recargá antes de seguir. <span className="codigo">CONFLICTO_VERSION · 409</span>
            </Aviso>
        )}
        {ajeno && (
            <Aviso
                suelto tipo="info" icono="info" titulo={`Este ítem lo está gestionando ${item.encargadoNombre ?? 'otra persona'}`}
                acciones={<Boton type="button" className="btn btn--secundario btn--chico" ocupado={ocupado === 'pasarmelo'} textoOcupado="Pasando…" onClick={pasarmelo}>Pasármelo</Boton>}
            >
              Podés ver todo, pero solo quien lo tiene asignado puede cotizar, fijar el precio o comprar.
            </Aviso>
        )}
        {sinTomar && (
            <Aviso
                suelto tipo="info" icono="info" titulo="Este ítem todavía no lo tomó nadie"
                acciones={<Boton type="button" className="btn btn--secundario btn--chico" ocupado={ocupado === 'tomar'} textoOcupado="Tomando…" onClick={tomar}>Tomarlo</Boton>}
            >
              Tomalo para cargar cotizaciones, fijar el precio y comprar.
            </Aviso>
        )}

        <Recorrido item={item} cadena={cadena} />

        <div className="grilla">
          <div className="columna">{cardCotizaciones}{cardPedido}</div>
          <aside className="lateral" aria-label="Precio, aprobación y compra">
            {cardDecision}
            <Historial
                entidad="ITEM"
                id={item.id}
                incluirItems={false}
                activo={item.estado === 'EN_COTIZACION'}
            />
          </aside>
        </div>

        {barraMovil}

        {modal?.tipo === 'cotizacion' && (
            <ModalCotizacion
                item={item}
                proveedores={proveedores}
                sugeridosIds={sugeridosIds}
                provInicial={modal.provId}
                onCerrar={() => setModal(null)}
                onConflicto={activarConflicto}
                onAvisar={avisar}
                onReintentarProveedores={recargarProveedores}
                onProveedorNuevo={(p) => setProveedores((previos) => ({
                  sugeridos: [...previos.sugeridos, p],
                  todos: previos.todos ? [...previos.todos, p] : previos.todos,
                }))}
                onGuardada={async (creada, presupuestoOk) => {
                  setModal(null)
                  if (creada?.id != null) {
                    setCotiNuevaId(creada.id)
                    despues(2400, () => setCotiNuevaId(null))
                  }
                  await recargar()
                  if (presupuestoOk) avisar('exito', 'Cotización cargada', creada ? `${nombreProv(normalizarCotizacion(creada, item.cantidad, null))} · ${creada.moneda ?? ''} ${creada.total != null ? NF.format(creada.total) : ''}`.trim() : undefined)
                }}
            />
        )}
        {modal?.tipo === 'comprar' && (
            <ModalComprar
                item={item}
                elegida={elegida}
                nombreElegida={elegida ? nombreProv(elegida) : ''}
                cadena={cadena}
                proveedores={proveedores}
                sugeridosIds={sugeridosIds}
                onCerrar={() => setModal(null)}
                onConflicto={activarConflicto}
                onReintentarProveedores={recargarProveedores}
                onHecha={async (resp) => {
                  setModal(null)
                  await recargar()
                  resaltarDecision()
                  const orden = resp?.ordenNumero ?? resp?.orden?.numero ?? (typeof resp?.orden === 'string' ? resp.orden : null)
                  avisar('exito', 'Compra registrada', `${orden ? `Se sumó a la orden ${orden}. ` : ''}${item.solicitante} recibe el aviso.`)
                }}
            />
        )}
        {modal?.tipo === 'rechazar' && (
            <ModalRechazar
                item={item}
                onCerrar={() => setModal(null)}
                onConflicto={activarConflicto}
                onHecho={async () => {
                  setModal(null)
                  await recargar()
                  avisar('info', 'Ítem rechazado', `${item.solicitante} recibe el aviso con el motivo.`)
                }}
            />
        )}
        {modal?.tipo === 'reinicio' && (
            <ModalReinicio
                texto={modal.texto}
                onCerrar={() => setModal(null)}
                onConfirmar={() => { const fn = modal.fn; setModal(null); fn() }}
            />
        )}

        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
              <div key={t.clave} className={`toast toast--${t.tipo}`} role="status">
                <Svg k={t.tipo === 'exito' ? 'check' : t.tipo === 'error' ? 'error' : 'info'} />
                <div><b>{t.titulo}</b>{t.detalle && <span>{t.detalle}</span>}</div>
                <button type="button" className="toast__cerrar" aria-label="Cerrar" onClick={() => setToasts((actuales) => actuales.filter((x) => x.clave !== t.clave))}>×</button>
              </div>
          ))}
        </div>
      </main>
  )
}