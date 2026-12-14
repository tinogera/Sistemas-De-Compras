import { Fragment } from 'react'

// Piezas chicas compartidas por la lista, el probador y el editor de reglas.

const TRAZOS = {
  aviso: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  candado: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  rayo: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
}

export function IconoRegla({ nombre }) {
  return <svg className="rg-icono" viewBox="0 0 24 24" aria-hidden="true">{TRAZOS[nombre]}</svg>
}

export function Asa() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
    </svg>
  )
}

/** Chip de un aprobador: ROL en violeta, SECTOR en azul, rojo si nadie podría decidir. */
export function ChipAprobador({ aprobador, sinGente }) {
  const titulo = (aprobador.tipo === 'ROL' ? 'Rol' : 'Sector') + (sinGente ? ' · nadie puede aprobar' : '')
  return (
    <span className={`rg-ap rg-ap--${aprobador.tipo}${sinGente ? ' rg-ap--mal' : ''}`} title={titulo}>
      <span className="rg-ap__tipo">{aprobador.tipo}</span>{aprobador.nombre}
    </span>
  )
}

/** "Supervisor → Gerencia General + Finanzas" o "Se aprueba solo". */
export function CadenaMini({ pasos, sinGente }) {
  if (pasos.length === 0) return <span className="rg-auto"><IconoRegla nombre="rayo" />Se aprueba solo</span>
  return pasos.map((grupo, indice) => (
    // Los pasos no tienen id propio: su posición ES su identidad.
    <Fragment key={indice}>
      {indice > 0 && <span className="rg-cadena__flecha" aria-hidden="true">→</span>}
      <span className="rg-cadena__paso">
        {grupo.map((aprobador, k) => (
          <Fragment key={`${aprobador.tipo}${aprobador.rol ?? aprobador.sectorId}`}>
            {k > 0 && <span className="rg-mas">+</span>}
            <ChipAprobador aprobador={aprobador} sinGente={sinGente(aprobador)} />
          </Fragment>
        ))}
      </span>
    </Fragment>
  ))
}

export function ErrorLinea({ id, mensaje, codigo, aviso = false }) {
  if (!mensaje) return null
  return (
    <span className={`rg-error${aviso ? ' rg-error--aviso' : ''}`} id={id}>
      <IconoRegla nombre={aviso ? 'aviso' : 'error'} />
      <span>{mensaje}{codigo && <> <span className="codigo">{codigo}</span></>}</span>
    </span>
  )
}
