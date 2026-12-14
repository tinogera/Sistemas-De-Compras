import { URGENCIAS } from '../../utils/bandeja';

/** Tres barras + etiqueta. `sinTexto` deja solo las barras (para los chips del filtro). */
export default function Urgencia({ nivel, sinTexto = false }) {
  const u = URGENCIAS[nivel];
  if (!u) return null;
  return (
    <span className={`urg urg--${u.clase}`}>
      <span className="urg__barras" aria-hidden="true"><i /><i /><i /></span>
      {!sinTexto && u.etiqueta}
    </span>
  );
}
