import { URGENCIAS } from '../utils/aprobacion.js'
import './aprobaciones.css'

const ICONOS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  cruz: <path d="M6 6l12 12M18 6L6 18" />,
  barra: <><circle cx="12" cy="12" r="8" /><path d="M7 17L17 7" /></>,
  flecha: <path d="M5 12h12M13 7l5 5-5 5" />,
  punto: <circle cx="12" cy="12" r="4" fill="currentColor" />,
  saltar: <path d="M5 7l5 5-5 5M12 7l5 5-5 5" />,
  espera: <><circle cx="6" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="18" cy="12" r="1" /></>,
  reloj: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  rol: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  sector: <><path d="M4 21V7l8-4 8 4v14" /><path d="M9 21v-6h6v6" /><path d="M9 10h.01M15 10h.01" /></>,
  bandera: <path d="M5 21V4h11l-2 4 2 4H5" />,
  carrito: <><circle cx="9" cy="20" r="1.5" /><circle cx="17" cy="20" r="1.5" /><path d="M3 4h2l2.5 11h11L21 8H7" /></>,
  orden: <path d="M4 6h16M7 12h10M10 18h4" />,
  alerta: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5h.01" /></>,
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
}

export function Icono({ nombre }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS[nombre]}</svg>
}

// clave → [clase, texto, icono]
const INSIGNIAS = {
  APROBADO: ['aprobado', 'Aprobado', 'check'],
  RECHAZADO: ['rechazado', 'Rechazado', 'cruz'],
  OMITIDO: ['omitido', 'Omitido', 'saltar'],
  CANCELADO: ['cancelado', 'Cancelado', 'barra'],
  ACTIVO: ['activo', 'Le toca', 'punto'],
  ESPERA: ['espera', 'Aún no le toca', 'espera'],
  EN_CURSO: ['curso', 'En curso', 'flecha'],
  APROBADA: ['aprobada', 'Aprobada', 'check'],
  RECHAZADA: ['rechazada', 'Rechazada', 'cruz'],
  CANCELADA: ['cancelada', 'Cancelada', 'barra'],
  YO_APROBADO: ['aprobado', 'Aprobaste', 'check'],
  YO_RECHAZADO: ['rechazado', 'Rechazaste', 'cruz'],
}

export function Insignia({ clave }) {
  const datos = INSIGNIAS[clave]
  if (!datos) return <span className="ap-badge">{clave}</span>
  const [clase, texto, icono] = datos
  return <span className={`ap-badge ap-badge--${clase}`}><Icono nombre={icono} />{texto}</span>
}

export function Urgencia({ valor }) {
  const datos = URGENCIAS[valor]
  if (!datos) return <span>{valor ?? '—'}</span>
  return (
    <span className={`ap-urg ap-urg--${datos[0]}`}>
      <span className="ap-urg__barras" aria-hidden="true"><i /><i /><i /></span>{datos[1]}
    </span>
  )
}

export function Vos() {
  return <span className="ap-vos">VOS</span>
}

/** Aviso con icono. `tipo`: error | info | exito (por defecto, amarillo). */
export function AvisoAprobacion({ tipo, titulo, children, codigo, accion, ...resto }) {
  const icono = tipo === 'error' ? 'error' : tipo === 'info' ? 'info' : tipo === 'exito' ? 'check' : 'alerta'
  return (
    <div className={`ap-aviso ${tipo ? `ap-aviso--${tipo}` : ''}`} role={tipo === 'info' ? 'status' : 'alert'} {...resto}>
      <Icono nombre={icono} />
      <div className="ap-aviso__cuerpo">
        {titulo && <strong>{titulo}</strong>}
        {children}{codigo && <> <span className="ap-codigo">{codigo}</span></>}
      </div>
      {accion}
    </div>
  )
}
