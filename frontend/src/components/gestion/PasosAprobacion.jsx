import Icon from '../ordenes/Icon';
import { BadgeCadena } from './EstadoGestion';
import { fmtF, fmtH } from '../../utils/formato';
import { cx } from '../../utils/formato';

const cuando = (d) => (d ? `${fmtF(d)} ${fmtH(d)}` : '');

/**
 * Cadena de aprobación, variante compacta y de solo lectura (T25.1):
 * así el Encargado sabe quién falta. Los pasos en paralelo se agrupan ("tienen que aprobar todos").
 */
export default function PasosAprobacion({ cadena }) {
  const aprobada = cadena.pasos.every((p) => p.grupo.every((g) => g.est === 'APROBADO'));
  return (
    <div>
      <div className="sub">2 · Aprobación</div>
      <div className="cadena__cab">
        <span className="cadena__regla">{cadena.regla && <>Regla: <b>{cadena.regla}</b></>}</span>
        <BadgeCadena aprobada={aprobada} />
      </div>
      <ol className="pasos">
        {cadena.pasos.map((p) => {
          const hecho = p.grupo.every((g) => g.est === 'APROBADO');
          const activo = p.grupo.some((g) => g.est === 'ACTIVO');
          return (
            <li key={p.orden} className={cx('paso', hecho ? 'paso--hecho' : activo && 'paso--activo')}>
              <span className="paso__nodo">{hecho ? <Icon name="check" /> : p.orden}</span>
              <div>
                {p.grupo.length > 1 && <div className="paralelo">EN PARALELO · TIENEN QUE APROBAR TODOS</div>}
                <div className="paso__grupo">
                  {p.grupo.map((g) => (
                    <div key={g.id ?? g.quien} className={cx('paso__caja', g.est === 'ACTIVO' && 'paso__caja--activa')}>
                      <div className="paso__fila">
                        <span className="paso__quien">{g.quien}</span>
                        {g.est === 'APROBADO' && <span className="badge badge--chico badge--aprobada"><Icon name="check" />Aprobó</span>}
                        {g.est === 'ACTIVO' && <span className="badge badge--chico badge--curso"><Icon name="reloj" />Le toca</span>}
                        {g.est === 'RECHAZADO' && <span className="badge badge--chico badge--rechazado"><Icon name="x" />Rechazó</span>}
                        {g.est === 'ESPERA' && <span className="paso__det">En espera</span>}
                      </div>
                      {(g.est === 'APROBADO' || g.est === 'RECHAZADO') && (g.por || g.cuando) && (
                        <div className="paso__det">{[g.por, cuando(g.cuando)].filter(Boolean).join(' · ')}</div>
                      )}
                      {g.est === 'ACTIVO' && g.tipo && <div className="paso__det">{g.tipo === 'ROL' ? 'Rol' : 'Sector'}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
