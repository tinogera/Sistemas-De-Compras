import BandejaFila from './BandejaFila';

function Cabecera() {
  return (
    <thead>
      <tr>
        <th scope="col">Ítem</th>
        <th scope="col">Urgencia</th>
        <th scope="col">Necesaria</th>
        <th scope="col" className="der">Estimado / Total</th>
        <th scope="col" data-c="b-est">Estado</th>
        <th scope="col">Encargado</th>
        <th scope="col"><span className="sr">Acción</span></th>
      </tr>
    </thead>
  );
}

export function BandejaTablaEsqueleto({ filas = 6 }) {
  const celdas = [[240, 140], [60], [70, 60], [90, 100], [100, 120], [110], [70]];
  return (
    <>
      <table className="tabla" aria-busy="true">
        <Cabecera />
        <tbody>
          {Array.from({ length: filas }, (_, i) => (
            <tr key={i}>
              {celdas.map(([ancho, ancho2], j) => (
                <td key={j} data-c={j === 4 ? 'b-est' : undefined}>
                  <span className="esq" style={{ width: ancho }} />
                  {ancho2 && <span className="esq" style={{ width: ancho2, height: 10, marginTop: 8 }} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr" role="status">Cargando la bandeja…</span>
    </>
  );
}

/** nuevas / resaltadas / tomando son Sets de itemId. */
export default function BandejaTabla({ items, nuevas, resaltadas, tomando, ...resto }) {
  return (
    <table className="tabla">
      <Cabecera />
      <tbody>
        {items.map((item) => (
          <BandejaFila
            key={item.itemId}
            item={item}
            nueva={nuevas.has(item.itemId) && item.encargadoId == null}
            resaltada={resaltadas.has(item.itemId)}
            tomando={tomando.has(item.itemId)}
            {...resto}
          />
        ))}
      </tbody>
    </table>
  );
}
