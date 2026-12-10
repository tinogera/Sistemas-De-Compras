import { Link } from 'react-router';
import Urgencia from '../bandeja/Urgencia';
import EstadoGestion from './EstadoGestion';
import { pistaFecha } from '../../utils/bandeja';
import { fmtDM } from '../../utils/gestion';
import { iniciales } from '../../utils/formato';

/** Migas + título + badges + datos de la solicitud + quién lo gestiona. */
export default function CabeceraItem({ item, yo, ahora }) {
  const pista = pistaFecha(item.fechaNecesaria, ahora);
  const esMio = item.encargadoId != null && item.encargadoId === yo.id;
  const gestor = esMio ? yo.nombre : item.encargadoNombre;
  const quien = [item.solicitante, item.sector].filter(Boolean).join(' · ');

  let aprobacion = null;
  if (item.estado === 'EN_COTIZACION') {
    aprobacion = item.estadoAprobacion ?? 'SIN_PRECIO';
  }

  return (
    <>
      <nav className="migas" aria-label="Migas">
        <Link to="/bandeja">Bandeja</Link>
        <span aria-hidden="true">›</span>
        <span>Ítem <span className="num">#{item.itemId}</span></span>
      </nav>
      <div className="cabecera">
        <div style={{ minWidth: 0 }}>
          <div className="cabecera__titulo"><h1 className="titulo">{item.detalle}</h1></div>
          <div className="cabecera__badges">
            <EstadoGestion valor={item.estado} />
            {aprobacion && <EstadoGestion tipo="aprobacion" valor={aprobacion} />}
          </div>
          <dl className="meta">
            <div>
              <dt>Solicitud</dt>
              <dd>
                <Link to={`/solicitudes/${item.solicitudId}`} className="num">#{item.solicitudId}</Link>
                {quien && <> · {quien}</>}
              </dd>
            </div>
            <div><dt>Cantidad</dt><dd className="num">{item.cantidad}</dd></div>
            <div><dt>Categoría</dt><dd>{item.categoriaNombre}</dd></div>
            <div><dt>Urgencia</dt><dd><Urgencia nivel={item.urgencia} /></dd></div>
            <div>
              <dt>La necesita</dt>
              <dd className="num">
                {fmtDM(item.fechaNecesaria)}
                {pista.tono && <span className={`fecha__hint fecha__hint--${pista.tono}`}>{pista.texto}</span>}
              </dd>
            </div>
          </dl>
        </div>
        <div className="g-enc">
          <span className="avatar" aria-hidden="true">{gestor ? iniciales(gestor) : '—'}</span>
          <span>
            Encargado<br />
            <b style={{ color: 'var(--texto)' }}>
              {gestor ? (<>{esMio && <><span className="vos">VOS</span> </>}{gestor}</>) : 'Sin asignar'}
            </b>
          </span>
        </div>
      </div>
    </>
  );
}
