import Icon from '../ordenes/Icon';

/**
 * Aviso del 409 YA_ASIGNADO al tomar: otro Encargado se adelantó.
 * `quien` puede ser null si el backend no informa el nombre.
 */
export default function AvisoYaAsignado({ detalle, quien, onPasarmelo, onCerrar }) {
  return (
    <div className="aviso" role="alert">
      <Icon name="aviso" />
      <div className="aviso__cuerpo">
        <strong>
          {quien ? `${quien} tomó «${detalle}» antes que vos` : 'Otro Encargado lo tomó recién'}
        </strong>
        Actualizamos la fila. Si lo necesitás igual, podés pedir que pase a vos.
        <div className="codigo" style={{ marginTop: 4 }}>YA_ASIGNADO · 409</div>
      </div>
      <div className="aviso__acciones">
        <button type="button" className="btn btn--secundario btn--chico" onClick={onPasarmelo}>Pasármelo</button>
        <button type="button" className="btn btn--fantasma btn--chico" onClick={onCerrar}>Entendido</button>
      </div>
    </div>
  );
}
