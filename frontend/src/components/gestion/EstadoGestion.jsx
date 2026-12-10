import Icon from '../ordenes/Icon';
import { cx } from '../../utils/formato';

// [clase, texto, icono]
const GESTION = {
  PENDIENTE: ['pendiente', 'Sin tomar', 'vacio'],
  EN_COTIZACION: ['cotizacion', 'En cotización', 'lupa'],
  COMPRADO: ['comprado', 'Comprado', 'check'],
  RECHAZADO: ['rechazado', 'Rechazado', 'x'],
};

/** Estado del ítem en la gestión, o de la aprobación (`tipo="aprobacion"`, o `sinPrecio` si todavía no hay cadena). */
export default function EstadoGestion({ tipo = 'gestion', valor, chico = false }) {
  const def = tipo === 'aprobacion'
    ? {
        APROBADA: ['aprobada', 'Aprobado · para comprar', 'check'],
        EN_CURSO: ['curso', 'Aprobación en curso', 'reloj'],
        SIN_PRECIO: ['pendiente', 'Falta fijar el precio', 'vacio'],
      }[valor]
    : GESTION[valor];
  if (!def) return null;
  const [clase, texto, icono] = def;
  return (
    <span className={cx('badge', `badge--${clase}`, chico && 'badge--chico')}>
      <Icon name={icono} />
      {texto}
    </span>
  );
}

/** Chico, para la cadena compacta: "Aprobada" / "En curso". */
export function BadgeCadena({ aprobada }) {
  return (
    <span className={cx('badge badge--chico', aprobada ? 'badge--aprobada' : 'badge--curso')}>
      <Icon name={aprobada ? 'check' : 'reloj'} />
      {aprobada ? 'Aprobada' : 'En curso'}
    </span>
  );
}
