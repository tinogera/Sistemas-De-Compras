import Icon from './Icon';

// GENERADA se muestra como "Sin enviar"
export default function EstadoBadge({ estado }) {
  return estado === 'GENERADA' ? (
    <span className="badge badge--generada">
      <Icon name="reloj" />
      Sin enviar
    </span>
  ) : (
    <span className="badge badge--enviada">
      <Icon name="check" />
      Enviada
    </span>
  );
}
