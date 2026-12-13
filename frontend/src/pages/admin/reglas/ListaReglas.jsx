import { useState } from 'react'
import { aprobadoresSinGente, ordenarReglas, reglaQueLaTapa, sinGente, textoCondicion } from '../../../utils/reglas.js'
import { Asa, CadenaMini, IconoRegla } from './Piezas.jsx'

function Alertas({ regla, reglas, sectores }) {
  const sinAprobadores = aprobadoresSinGente(regla, sectores)
  const tapa = reglaQueLaTapa(regla, reglas)
  if (sinAprobadores.length === 0 && !tapa) return null
  return (
    <div className="rg-regla__alertas">
      {sinAprobadores.length > 0 && (regla.activa
        ? <span className="rg-alerta rg-alerta--error"><IconoRegla nombre="error" />{sinAprobadores[0].nombre}: nadie puede aprobar</span>
        : <span className="rg-alerta"><IconoRegla nombre="aviso" />{sinAprobadores[0].nombre} no tiene usuarios</span>)}
      {tapa && <span className="rg-alerta"><IconoRegla nombre="aviso" />Nunca se aplica: "{tapa.nombre}" va antes con lo mismo</span>}
    </div>
  )
}

/**
 * Reglas por prioridad: gana la primera que se cumple. Se reordenan arrastrando o con ▲▼.
 * La regla por defecto va siempre última, con candado, y no se desactiva.
 */
export default function ListaReglas({ reglas, sectores, evaluacion, destacada, onEditar, onActivar, onMover, onReordenar }) {
  const [arrastrada, setArrastrada] = useState(null)
  const [destino, setDestino] = useState(null)
  const lista = ordenarReglas(reglas)
  const normales = lista.filter((regla) => !regla.porDefecto)
  const elegida = evaluacion?.elegida?.id
  const descartadas = new Set(evaluacion?.descartes.map(({ regla }) => regla.id))

  function terminarArrastre() {
    setArrastrada(null)
    setDestino(null)
  }

  function alSoltar(evento, regla) {
    evento.preventDefault()
    if (arrastrada == null || regla.porDefecto || !destino) return terminarArrastre()
    const nuevoOrden = normales.filter((otra) => otra.id !== arrastrada)
    const posicion = nuevoOrden.findIndex((otra) => otra.id === regla.id) + (destino.arriba ? 0 : 1)
    nuevoOrden.splice(posicion, 0, normales.find((otra) => otra.id === arrastrada))
    terminarArrastre()
    if (nuevoOrden.some((otra, indice) => otra.id !== normales[indice].id)) onReordenar(nuevoOrden, arrastrada)
  }

  function alPasarPor(evento, regla) {
    if (arrastrada == null || regla.porDefecto || regla.id === arrastrada) return
    evento.preventDefault()
    const caja = evento.currentTarget.getBoundingClientRect()
    setDestino({ id: regla.id, arriba: evento.clientY < caja.top + caja.height / 2 })
  }

  return (
    <ol className="rg-lista">
      {lista.map((regla) => {
        const puesto = normales.findIndex((otra) => otra.id === regla.id)
        const clases = [
          'rg-regla',
          regla.porDefecto && 'rg-regla--defecto',
          !regla.activa && 'is-inactiva',
          elegida === regla.id && 'is-elegida',
          descartadas.has(regla.id) && elegida !== regla.id && 'is-descartada',
          destacada === regla.id && 'is-flash',
          arrastrada === regla.id && 'is-arrastrando',
          destino?.id === regla.id && (destino.arriba ? 'is-destino-arriba' : 'is-destino-abajo'),
        ].filter(Boolean).join(' ')

        return (
          <li
            key={regla.id} className={clases} tabIndex={0} draggable={!regla.porDefecto}
            aria-label={`${regla.porDefecto ? 'Regla por defecto' : `${puesto + 1}. ${regla.nombre}`}${regla.activa ? '' : ', desactivada'}. Editar`}
            onClick={(evento) => { if (!evento.target.closest('button, input, label')) onEditar(regla.id) }}
            onKeyDown={(evento) => {
              if (evento.target === evento.currentTarget && (evento.key === 'Enter' || evento.key === ' ')) {
                evento.preventDefault()
                onEditar(regla.id)
              }
            }}
            onDragStart={(evento) => {
              setArrastrada(regla.id)
              evento.dataTransfer.effectAllowed = 'move'
              evento.dataTransfer.setData('text/plain', String(regla.id))
            }}
            onDragOver={(evento) => alPasarPor(evento, regla)}
            onDrop={(evento) => alSoltar(evento, regla)}
            onDragEnd={terminarArrastre}
          >
            {regla.porDefecto
              ? <span className="rg-asa rg-asa--fija" title="Siempre última"><IconoRegla nombre="candado" /></span>
              : <span className="rg-asa" title="Arrastrar para cambiar el orden" aria-hidden="true"><Asa /></span>}
            <span className="rg-prio" aria-hidden="true">{regla.porDefecto ? '∞' : puesto + 1}</span>

            <div className="rg-regla__cuerpo">
              <div className="rg-regla__nombre">
                {regla.nombre}
                {regla.porDefecto && <span className="rg-etq rg-etq--defecto">POR DEFECTO</span>}
                {!regla.activa && <span className="rg-etq rg-etq--off">DESACTIVADA</span>}
                {elegida === regla.id && <span className="rg-etq rg-etq--elegida">LA ELIGE EL PROBADOR</span>}
              </div>
              <div className="rg-regla__cond">
                {regla.porDefecto
                  ? 'Todo lo que no cumplió ninguna regla de arriba'
                  : regla.condiciones.map((condicion, indice) => (
                    // Una regla puede repetir condición: la posición distingue.
                    <span key={indice}>{indice > 0 && ' y '}<b>{textoCondicion(condicion)}</b></span>
                  ))}
              </div>
              <div className="rg-cadena"><CadenaMini pasos={regla.pasos} sinGente={(aprobador) => sinGente(aprobador, sectores)} /></div>
              <Alertas regla={regla} reglas={reglas} sectores={sectores} />
            </div>

            <div className="rg-regla__der">
              {regla.porDefecto
                ? <span className="rg-alerta rg-alerta--tenue" title="La regla por defecto no se puede desactivar">Siempre activa</span>
                : (
                  <label className="interruptor" title={regla.activa ? 'Activa' : 'Desactivada'}>
                    <input type="checkbox" checked={regla.activa} aria-label={`${regla.activa ? 'Desactivar' : 'Activar'} ${regla.nombre}`}
                      onChange={(evento) => onActivar(regla, evento.target.checked)} />
                    <span className="interruptor__pista" aria-hidden="true" />
                  </label>
                )}
              {!regla.porDefecto && (
                <span className="rg-ord">
                  <button type="button" disabled={puesto === 0} aria-label={`Subir ${regla.nombre}`} onClick={() => onMover(regla.id, -1)}>▲</button>
                  <button type="button" disabled={puesto === normales.length - 1} aria-label={`Bajar ${regla.nombre}`} onClick={() => onMover(regla.id, 1)}>▼</button>
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
