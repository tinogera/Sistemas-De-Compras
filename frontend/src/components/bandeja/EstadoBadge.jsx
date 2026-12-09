import Icon from '../ordenes/Icon';
import { cx } from '../../utils/formato';

// [clase, texto, icono]
const GESTION = {
  PENDIENTE: ['pendiente', 'Sin tomar', 'vacio'],
  EN_COTIZACION: ['cotizacion', 'En cotización', 'lupa'],
};
const APROBACION = {
  EN_CURSO: ['curso', 'Aprobación en curso', 'reloj'],
  APROBADA: ['aprobada', 'Aprobado · para comprar', 'check'],
};

/**
 * tipo 'gestion' (EstadoGestion del ítem) o 'aprobacion' (EstadoAprobacion).
 * Si el valor no se conoce no dibuja nada.
 */
export default function EstadoBadge({ tipo = 'gestion', valor, chico = false }) {
  const def = (tipo === 'aprobacion' ? APROBACION : GESTION)[valor];
  if (!def) return null;
  const [clase, texto, icono] = def;
  return (
    <span className={cx('badge', `badge--${clase}`, chico && 'badge--chico')}>
      <Icon name={icono} />
      {texto}
    </span>
  );
}
