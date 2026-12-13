import { useId } from 'react'
import { aprobadoresSinGente, fraseCondicion, ordenarReglas, probar, sinGente } from '../../../utils/reglas.js'
import { ChipAprobador, IconoRegla } from './Piezas.jsx'

const EJEMPLOS = [['30.000', 'ARS'], ['600.000', 'ARS'], ['2.500.000', 'ARS'], ['800', 'USD'], ['1.500', 'USD']]

/**
 * Probador: "si un ítem cuesta X, ¿qué regla se aplica y quién aprueba?". No guarda nada.
 * En el editor recibe la lista con el borrador ya puesto (`conBorrador`) y evalúa con los cambios sin guardar.
 */
export default function ProbadorReglas({ reglas, sectores, prueba, onPrueba, conBorrador = false, idBorrador = null, sucio = false }) {
  const idMonto = useId()
  const resultado = probar(reglas, prueba)
  const orden = ordenarReglas(reglas)
  const puesto = (regla) => (regla.porDefecto ? '∞' : `${orden.filter((otra) => !otra.porDefecto).findIndex((otra) => otra.id === regla.id) + 1}.`)
  const sinAprobadoresElegida = resultado?.elegida ? aprobadoresSinGente(resultado.elegida, sectores) : []

  return (
    <section className="card rg-probador" aria-labelledby={`${idMonto}-t`}>
      <div className="rg-probador__cab">
        <h2 id={`${idMonto}-t`}>Probador</h2>
        {conBorrador && sucio ? <span className="rg-borrador">CON TUS CAMBIOS</span> : <span className="rg-sub">no guarda nada</span>}
      </div>
      <div className="rg-probador__cuerpo">
        <div className="campo">
          <label htmlFor={idMonto}>Si un ítem cuesta…</label>
          <div className="rg-monto">
            <select className="select" aria-label="Moneda" value={prueba.moneda}
              onChange={(evento) => onPrueba({ ...prueba, moneda: evento.target.value })}>
              <option>ARS</option>
              <option>USD</option>
            </select>
            <input className="input" id={idMonto} inputMode="decimal" autoComplete="off" value={prueba.monto}
              onChange={(evento) => onPrueba({ ...prueba, monto: evento.target.value })} />
          </div>
        </div>
        <div className="rg-rapidos" role="group" aria-label="Montos de ejemplo">
          {EJEMPLOS.map(([monto, moneda]) => (
            <button key={monto + moneda} type="button" onClick={() => onPrueba({ monto, moneda })}>{moneda} {monto}</button>
          ))}
        </div>

        <div aria-live="polite">
          {!resultado && <p className="campo__ayuda">Escribí un monto (por ejemplo 600.000) para ver qué regla se aplica y quién tendría que aprobar.</p>}
          {resultado && !resultado.elegida && (
            <div className="aviso aviso--error">
              <IconoRegla nombre="error" />
              <div className="aviso__cuerpo"><strong>Ninguna regla se cumple</strong>Falta una regla por defecto activa.</div>
            </div>
          )}
          {resultado?.elegida && (
            <div className="rg-resultado">
              <div className="rg-resultado__regla">
                <span>
                  <small>Se aplica</small>
                  <b>{resultado.elegida.nombre}</b>
                  <small>{resultado.elegida.porDefecto ? 'No se cumplió ninguna otra' : resultado.elegida.condiciones.map(fraseCondicion).join(' y ')}</small>
                </span>
                {conBorrador && resultado.elegida.id === idBorrador && <span className="rg-borrador">TU BORRADOR</span>}
              </div>
              {resultado.elegida.pasos.length > 0 ? (
                <ol className="rg-pasos-p">
                  {resultado.elegida.pasos.map((grupo, indice) => (
                    // El número de paso es su identidad.
                    <li key={indice}>
                      <span className="rg-pasos-p__n">{indice + 1}</span>
                      <span className="rg-pasos-p__aps">
                        {grupo.length > 1 && <span className="rg-paralelo">EN PARALELO · TODOS</span>}
                        {grupo.map((aprobador) => (
                          <ChipAprobador key={aprobador.tipo + (aprobador.rol ?? aprobador.sectorId)} aprobador={aprobador} sinGente={sinGente(aprobador, sectores)} />
                        ))}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="rg-automatica">
                  <IconoRegla nombre="rayo" />
                  <span><b>Aprobación automática.</b> El ítem queda listo para comprar sin que nadie apruebe.</span>
                </div>
              )}
              {sinAprobadoresElegida.length > 0 && (
                <span className="rg-error"><IconoRegla nombre="error" />
                  <span>{sinAprobadoresElegida[0].nombre} no tiene usuarios: el ítem quedaría trabado.</span>
                </span>
              )}
            </div>
          )}
          {resultado && resultado.descartes.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="rg-sub" style={{ marginBottom: 6 }}>Antes se probaron</div>
              <ul className="rg-descartes">
                {resultado.descartes.map(({ regla, por }) => (
                  <li key={regla.id}>
                    <span className="num">{puesto(regla)}</span>
                    <span><b>{regla.nombre}</b> · no: {por}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
