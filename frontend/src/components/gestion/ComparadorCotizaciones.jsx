import { useMemo } from 'react';
import Icon from '../ordenes/Icon';
import FilaCotizacion from './FilaCotizacion';
import ProveedoresSugeridos from './ProveedoresSugeridos';
import { NF, agruparCotizaciones, vigente } from '../../utils/gestion';

/**
 * Cotizaciones agrupadas por moneda y ordenadas por total (vencidas al final),
 * con el switch "Mostrar vencidas" y los proveedores sugeridos de la categoría.
 */
export default function ComparadorCotizaciones({
  item, sugeridos, ahora, editable, verVencidas, nuevaId, adjuntandoId,
  onVerVencidas, onCargar, onElegir, onQuitar, onVerPresupuesto, onAdjuntar,
}) {
  const lista = item.cotizaciones;
  const grupos = useMemo(() => agruparCotizaciones(item, verVencidas, ahora), [item, verVencidas, ahora]);
  const vencidas = lista.filter((c) => !vigente(c, ahora) && c.estado !== 'DESCARTADA').length;
  const mostrarSugeridos = item.estado === 'EN_COTIZACION' && editable;
  const comprado = item.estado === 'COMPRADO';

  return (
    <section className="card" aria-label="Cotizaciones">
      <div className="card__cab">
        <h2>Cotizaciones <span className="cuenta">{lista.length}</span></h2>
        {editable && (
          <button type="button" className="btn btn--primario btn--chico" onClick={() => onCargar(null)}>+ Cargar cotización</button>
        )}
      </div>

      {!lista.length ? (
        <div className="vacio">
          <div className="vacio__icono"><Icon name="lupa" /></div>
          <h3>Todavía no hay cotizaciones</h3>
          <p>Pedile precio a los proveedores de la categoría y cargá cada respuesta acá para compararlas.</p>
        </div>
      ) : (
        <>
          <div className="comparar__barra">
            <div className="leyenda">
              <span><i />Precio estimado por el solicitante ({item.monedaEstimada} {NF.format(item.precioEstimado)})</span>
              <span>Ordenadas por total, separadas por moneda</span>
            </div>
            {vencidas > 0 && (
              <label className="switch-vencidas">
                <input type="checkbox" checked={verVencidas} onChange={(e) => onVerVencidas(e.target.checked)} />
                Mostrar vencidas ({vencidas})
              </label>
            )}
          </div>
          {grupos.map((g) => (
            <div key={g.moneda}>
              {grupos.length > 1 && (
                <div className="grupo-mon">
                  <span>EN {g.moneda}</span>
                  <span>{g.filas.length} {g.filas.length === 1 ? 'cotización' : 'cotizaciones'}</span>
                </div>
              )}
              <ul className="cotis">
                {g.filas.map((fila) => (
                  <FilaCotizacion key={fila.c.id} fila={fila} tope={g.tope} item={item} ahora={ahora}
                    editable={editable} comprado={comprado} nueva={nuevaId === fila.c.id}
                    adjuntando={adjuntandoId === fila.c.id}
                    onElegir={onElegir} onQuitar={onQuitar} onVerPresupuesto={onVerPresupuesto} onAdjuntar={onAdjuntar} />
                ))}
              </ul>
            </div>
          ))}
        </>
      )}

      {mostrarSugeridos && (
        <ProveedoresSugeridos sugeridos={sugeridos} categoria={item.categoriaNombre}
          cotizados={new Set(lista.map((c) => c.proveedorId))} onCargar={onCargar} />
      )}
    </section>
  );
}
