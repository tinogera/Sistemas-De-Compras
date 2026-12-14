import OrdenFila from './OrdenFila';

export function OrdenesTablaEsqueleto({ filas = 6 }) {
  return (
    <table className="tabla">
      <tbody>
        {Array.from({ length: filas }, (_, i) => (
          <tr key={i}>
            <td><span className="esq" style={{ width: 70 }} /></td>
            <td>
              <span className="esq" style={{ width: 240 }} />
              <span className="esq" style={{ width: 120, marginTop: 8 }} />
            </td>
            <td><span className="esq" style={{ width: 160 }} /></td>
            <td><span className="esq" style={{ width: 100, marginLeft: 'auto' }} /></td>
            <td data-c="emi"><span className="esq" style={{ width: 80 }} /></td>
            <td><span className="esq" style={{ width: 90 }} /></td>
            <td />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function OrdenesTabla({ ordenes, abiertaId, flashId, ahora, ...acciones }) {
  return (
    <table className="tabla">
      <thead>
        <tr>
          <th scope="col">N°</th>
          <th scope="col">Ítem</th>
          <th scope="col">Proveedor</th>
          <th scope="col" className="der">Total</th>
          <th scope="col" data-c="emi">Emitida</th>
          <th scope="col">Estado</th>
          <th scope="col"><span className="sr">Acciones</span></th>
        </tr>
      </thead>
      <tbody>
        {ordenes.map((o) => (
          <OrdenFila
            key={o.id}
            orden={o}
            ahora={ahora}
            abierta={abiertaId === o.id}
            flash={flashId === o.id}
            {...acciones}
          />
        ))}
      </tbody>
    </table>
  );
}
