import Icon from './Icon';
import { cx } from '../utils/formato';

// [clase, texto, icono]
const GESTION = {
  PENDIENTE: ['pendiente', 'Sin tomar', 'vacio'],
  EN_COTIZACION: ['cotizacion', 'En cotización', 'lupa'],
};
const APROBACION = {
  EN_CURSO: ['curso', 'Aprobación en curso', 'reloj'],
  APROBADA: ['aprobada', 'Aprobado · para comprar', 'check'],
};
const ORDEN = {
  GENERADA: ['generada', 'Sin enviar', 'reloj'],
  ENVIADA: ['enviada', 'Enviada', 'check'],
};
const TIPOS = { gestion: GESTION, aprobacion: APROBACION, orden: ORDEN };

/**
 * tipo 'gestion' (EstadoGestion del ítem), 'aprobacion' (EstadoAprobacion) u 'orden' (EstadoOrden).
 * Si el valor no se conoce no dibuja nada.
 */
export default function EstadoBadge({ tipo = 'gestion', valor, chico = false }) {
  const def = TIPOS[tipo]?.[valor];
  if (!def) return null;
  const [clase, texto, icono] = def;
  return (
    <span className={cx('badge', `badge--${clase}`, chico && 'badge--chico')}>
      <Icon name={icono} />
      {texto}
    </span>
  );
}
