import { agruparPasos, estadoGrupo, estadoPaso, fechaHora, hace } from '../utils/aprobacion.js'
import { Icono, Insignia, Vos } from './InsigniasAprobacion.jsx'
import './aprobaciones.css'

function Aprobador({ paso }) {
  const estado = estadoPaso(paso)
  const clase = paso.puedoDecidir ? 'ap-aprobador--vos' : estado === 'ACTIVO' ? 'ap-aprobador--activo' : estado === 'ESPERA' ? 'ap-aprobador--espera' : ''
  let detalle = null
  if (paso.decididoPorNombre) {
    detalle = (
      <>{paso.estado === 'APROBADO' ? 'Aprobó' : 'Rechazó'} <b>{paso.decididoPorNombre}</b> · <time dateTime={paso.decididoEn} title={fechaHora(paso.decididoEn)}>{fechaHora(paso.decididoEn)}</time> <span>({hace(paso.decididoEn)})</span></>
    )
  } else if (estado === 'ACTIVO') {
    detalle = <><span className="ap-pulso" aria-hidden="true" />{paso.puedoDecidir ? 'Te toca a vos' : 'Le toca ahora'}{paso.activoDesde && ` · desde ${hace(paso.activoDesde)}`}</>
  } else if (estado === 'ESPERA') {
    detalle = paso.mio ? 'Te va a tocar cuando terminen los pasos anteriores' : 'Se activa cuando terminen los pasos anteriores'
  } else if (estado === 'OMITIDO') {
    detalle = 'No hizo falta: la cadena ya terminó'
  } else if (estado === 'CANCELADO') {
    detalle = 'Se canceló el ítem'
  }
  return (
    <div className={`ap-aprobador ${clase}`}>
      <span className="ap-aprobador__icono" aria-hidden="true"><Icono nombre={paso.tipo === 'ROL' ? 'rol' : 'sector'} /></span>
      <div>
        <div className="ap-aprobador__fila">
          <span className="ap-aprobador__nombre">
            {paso.aprobadorNombre}{(paso.puedoDecidir || paso.mio) && <Vos />}
            {paso.tipo && <span className="ap-aprobador__tipo">{paso.tipo}</span>}
          </span>
          <Insignia clave={estado} />
        </div>
        {detalle && <div className="ap-aprobador__det">{detalle}</div>}
        {paso.motivo && <div className="ap-aprobador__motivo">“{paso.motivo}”</div>}
      </div>
    </div>
  )
}

function Paso({ grupo, indice }) {
  const estado = estadoGrupo(grupo)
  const aprobaron = grupo.filter((p) => p.estado === 'APROBADO').length
  const icono = estado === 'hecho' ? 'check' : estado === 'rechazado' ? 'cruz' : null
  return (
    <li className={`ap-paso ap-paso--${estado}`}>
      <span className="ap-paso__nodo" aria-hidden="true">{icono ? <Icono nombre={icono} /> : indice + 1}</span>
      <div>
        <div className="ap-paso__cab">
          <span className="ap-paso__titulo">PASO {indice + 1}</span>
          {grupo.length > 1 && (
            <>
              <span className="ap-paso__paralelo">EN PARALELO · TIENEN QUE APROBAR TODOS</span>
              <span className="ap-paso__cuenta">{aprobaron} de {grupo.length} aprobaron</span>
            </>
          )}
        </div>
        <div className="ap-paso__grupo">{grupo.map((paso) => <Aprobador key={paso.id} paso={paso} />)}</div>
      </div>
    </li>
  )
}

function Final({ estado }) {
  if (estado === 'APROBADA') {
    return (
      <li className="ap-paso ap-paso--fin ap-paso--hecho">
        <span className="ap-paso__nodo" aria-hidden="true"><Icono nombre="carrito" /></span>
        <p className="ap-paso__fin"><b>Aprobado.</b> Compras ya puede registrar la compra.</p>
      </li>
    )
  }
  if (estado === 'RECHAZADA') {
    return (
      <li className="ap-paso ap-paso--fin">
        <span className="ap-paso__nodo" aria-hidden="true"><Icono nombre="bandera" /></span>
        <p className="ap-paso__fin">La cadena terminó: el ítem quedó <b style={{ color: 'var(--peligro)' }}>Rechazado</b>.</p>
      </li>
    )
  }
  if (estado === 'CANCELADA') {
    return (
      <li className="ap-paso ap-paso--fin">
        <span className="ap-paso__nodo" aria-hidden="true"><Icono nombre="barra" /></span>
        <p className="ap-paso__fin">La cadena se cerró porque el ítem se canceló.</p>
      </li>
    )
  }
  return (
    <li className="ap-paso ap-paso--fin">
      <span className="ap-paso__nodo" aria-hidden="true"><Icono nombre="carrito" /></span>
      <p className="ap-paso__fin">Cuando aprueben todos los pasos, <b>Compras puede comprar</b>.</p>
    </li>
  )
}

/**
 * Cadena de aprobación de un ítem. Recibe el detalle ya normalizado (normalizarDetalle):
 * { estado, reglaNombre, condicion, pasos }. Se reutiliza en DetalleSolicitud y GestionItem.
 */
export default function PasosAprobacion({ estado, reglaNombre, condicion, pasos }) {
  const grupos = agruparPasos(pasos ?? [])
  const estados = grupos.map(estadoGrupo)
  const completos = estados.filter((e) => e === 'hecho').length
  const texto = estado === 'APROBADA' ? 'Todos los pasos aprobados'
    : estado === 'RECHAZADA' ? 'Cadena terminada por rechazo'
      : estado === 'CANCELADA' ? 'Cadena cancelada'
        : `${completos} de ${grupos.length} ${grupos.length === 1 ? 'paso completo' : 'pasos completos'}`

  return (
    <div className="ap-cadena">
      <div className="ap-cadena__cab">
        <div className="ap-cadena__regla">
          {reglaNombre && <span className="ap-cadena__regla-nombre">Regla aplicada: <b>{reglaNombre}</b></span>}
          {condicion && <span className="ap-cadena__condicion">Condición <code>{condicion}</code></span>}
        </div>
        <Insignia clave={estado} />
      </div>
      <div className="ap-cadena__progreso">
        <div className="ap-cadena__segmentos" role="img" aria-label={texto}>
          {grupos.map((grupo, i) => {
            const porcentaje = Math.round((grupo.filter((p) => p.estado === 'APROBADO').length / grupo.length) * 100)
            return <i key={i} className={estados[i]} style={{ '--p': `${porcentaje}%` }} />
          })}
        </div>
        <span className="ap-cadena__progreso-txt">{texto}</span>
      </div>
      <ol className="ap-pasos" aria-label="Pasos de aprobación">
        {grupos.map((grupo, i) => <Paso key={grupo[0].orden} grupo={grupo} indice={i} />)}
        <Final estado={estado} />
      </ol>
    </div>
  )
}
