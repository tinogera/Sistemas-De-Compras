import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { crearRegla, editarRegla } from '../../../api/reglas.js'
import {
  OPERADORES, ROLES_APROBADORES, agregarAprobador, agregarPaso, aBorrador, aprobadorDesdeClave, borradorARegla, borradorNuevo,
  cuerpoRegla, firmaBorrador, fraseCondicion, moverAprobador, moverPaso, ordenarReglas, parsearMonto, quitarAprobador,
  sinGente, validarBorrador,
} from '../../../utils/reglas.js'
import DialogoModal from '../DialogoModal.jsx'
import { Asa, ErrorLinea, IconoRegla } from './Piezas.jsx'
import ProbadorReglas from './ProbadorReglas.jsx'

const ERRORES_DE_PASOS = ['SIN_APROBADORES', 'ROL_NO_APROBADOR', 'APROBADOR_REPETIDO']

/** Traduce el error del backend a lo que muestra el editor (409 nombre repetido; 422 por código; `campos` por campo). */
function interpretarError(error) {
  if (error.status === 409 && error.codigo === 'CONFLICTO_VERSION') return { version: true }
  if (error.status === 409) return { nombre: error.mensaje || 'Ya hay una regla con ese nombre.' }
  if (ERRORES_DE_PASOS.includes(error.codigo)) return { pasos: { codigo: error.codigo, mensaje: error.mensaje } }
  if (error.codigo === 'REGLA_POR_DEFECTO_SIN_PASOS') return { pasosGeneral: { codigo: error.codigo, mensaje: error.mensaje } }
  const campos = Object.entries(error.campos ?? {})
  if (error.status === 400 || error.status === 422) {
    const resultado = { condiciones: {} }
    const otros = []
    for (const [campo, mensaje] of campos) {
      const condicion = /^condiciones\[(\d+)\]/.exec(campo)
      if (campo === 'nombre') resultado.nombre = mensaje
      else if (condicion) resultado.condiciones[Number(condicion[1])] = mensaje
      else otros.push(mensaje)
    }
    if (!resultado.nombre && Object.keys(resultado.condiciones).length === 0) {
      resultado.general = { codigo: error.codigo, mensaje: [error.mensaje, ...otros].filter(Boolean).join(' ') }
    } else if (otros.length) resultado.general = { codigo: error.codigo, mensaje: otros.join(' ') }
    return resultado
  }
  return { general: { codigo: error.codigo, mensaje: error.mensaje || 'No se pudo guardar la regla.' } }
}

function OpcionesAprobador({ rotulo, sectores }) {
  return (
    <>
      <option value="">{rotulo}</option>
      <optgroup label="Por rol">
        {Object.entries(ROLES_APROBADORES).map(([rol, nombre]) => <option key={rol} value={`R${rol}`}>{nombre}</option>)}
      </optgroup>
      <optgroup label="Por sector (cualquiera del sector)">
        {sectores.map((sector) => (
          <option key={sector.id} value={`S${sector.id}`}>
            {sector.nombre}{typeof sector.usuarios === 'number' ? ` · ${sector.usuarios ? `${sector.usuarios} usuarios` : 'sin usuarios'}` : ''}
          </option>
        ))}
      </optgroup>
    </>
  )
}

export default function EditorRegla({ regla, reglas, sectores, prueba, onPrueba, onVolver, onGuardada, onRecargar, avisar }) {
  const ids = useId()
  const [borrador, setBorrador] = useState(() => (regla ? aBorrador(regla) : borradorNuevo(reglas)))
  const [base] = useState(() => firmaBorrador(borrador))
  const [intento, setIntento] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [errorServidor, setErrorServidor] = useState(null)
  const [descartar, setDescartar] = useState(false)
  const [arrastre, setArrastre] = useState(null) // { tipo: 'ap', paso, indice } | { tipo: 'paso', paso }
  const [destino, setDestino] = useState(null) // { zona } | { paso, arriba }
  const enfoque = useRef(null)
  const titulo = useRef(null)

  const sucio = firmaBorrador(borrador) !== base
  const errores = validarBorrador(borrador, reglas, sectores)
  const mostrar = intento || !borrador.nueva

  useEffect(() => {
    titulo.current?.focus()
  }, [])

  // Si quedó algo por enfocar (después de mover un aprobador o un paso), se hace cuando el DOM ya se actualizó.
  useEffect(() => {
    if (!enfoque.current) return
    document.querySelector(enfoque.current)?.focus()
    enfoque.current = null
  })

  useEffect(() => {
    if (!sucio) return undefined
    const avisarSalida = (evento) => { evento.preventDefault() }
    window.addEventListener('beforeunload', avisarSalida)
    return () => window.removeEventListener('beforeunload', avisarSalida)
  }, [sucio])

  const reglaBorrador = useMemo(() => borradorARegla(borrador), [borrador])
  const reglasConBorrador = useMemo(
    () => [...reglas.filter((otra) => otra.id !== borrador.id), reglaBorrador],
    [reglas, borrador.id, reglaBorrador],
  )
  const normales = ordenarReglas(reglasConBorrador).filter((otra) => !otra.porDefecto)
  const posicion = normales.findIndex((otra) => otra.id === reglaBorrador.id) + 1

  function cambiar(cambios) {
    setBorrador((actual) => ({ ...actual, ...(typeof cambios === 'function' ? cambios(actual) : cambios) }))
    if (!errorServidor?.version) setErrorServidor(null)
  }
  const cambiarPasos = (pasos) => cambiar({ pasos })
  const cambiarCondicion = (indice, cambios) => cambiar((actual) => ({
    condiciones: actual.condiciones.map((condicion, i) => (i === indice ? { ...condicion, ...cambios } : condicion)),
  }))

  function pedirVolver() {
    if (sucio) setDescartar(true)
    else onVolver()
  }

  async function guardar() {
    setIntento(true)
    if (errores.hay) {
      avisar('error', 'Revisá lo marcado en rojo')
      setTimeout(() => {
        const primero = document.querySelector('.reglas-pagina [aria-invalid="true"], .reglas-pagina .rg-paso.is-mal')
        primero?.scrollIntoView({ block: 'center', behavior: 'smooth' })
        primero?.focus?.()
      }, 0)
      return
    }
    if (!borrador.nueva && !sucio) {
      avisar('info', 'No hay cambios para guardar')
      return
    }
    setGuardando(true)
    setErrorServidor(null)
    const cuerpo = cuerpoRegla(reglaBorrador, { version: borrador.version })
    try {
      const guardada = borrador.nueva ? await crearRegla(cuerpo) : await editarRegla(borrador.id, cuerpo)
      onGuardada(guardada, borrador.nueva, reglaBorrador.nombre)
    } catch (error) {
      setGuardando(false)
      if (error.name === 'AbortError') return
      setErrorServidor(interpretarError(error))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  // ----- Pasos -----
  function soltarAprobador(destinoMovimiento) {
    if (arrastre?.tipo !== 'ap') return
    const { pasos, fin } = moverAprobador(borrador.pasos, arrastre.paso, arrastre.indice, destinoMovimiento)
    enfoque.current = `.rg-ap-ed[data-ap="${fin}-${pasos[fin].length - 1}"]`
    cambiarPasos(pasos)
  }

  function soltarPaso(indiceDestino, arriba) {
    if (arrastre?.tipo !== 'paso') return
    let final = indiceDestino
    if (final > arrastre.paso) final -= 1
    if (!arriba) final += 1
    enfoque.current = `[data-paso-subir="${final}"]`
    cambiarPasos(moverPaso(borrador.pasos, arrastre.paso, final))
  }

  function teclaAprobador(evento, paso, indice) {
    if (evento.target !== evento.currentTarget) return
    const { pasos } = borrador
    if (evento.altKey && (evento.key === 'ArrowUp' || evento.key === 'ArrowDown')) {
      evento.preventDefault()
      const arriba = evento.key === 'ArrowUp'
      const hayMas = pasos[paso].length > 1
      const hayOtroPaso = arriba ? paso > 0 : paso < pasos.length - 1
      let destinoMovimiento = null
      if (hayOtroPaso) destinoMovimiento = { a: arriba ? paso - 1 : paso + 1 }
      else if (hayMas) destinoMovimiento = { nuevo: arriba ? 0 : pasos.length }
      if (!destinoMovimiento) return
      const resultado = moverAprobador(pasos, paso, indice, destinoMovimiento)
      enfoque.current = `.rg-ap-ed[data-ap="${resultado.fin}-${resultado.pasos[resultado.fin].length - 1}"]`
      cambiarPasos(resultado.pasos)
    } else if (evento.key === 'Delete' || evento.key === 'Backspace') {
      evento.preventDefault()
      cambiarPasos(quitarAprobador(pasos, paso, indice))
    }
  }

  function intercambiarPaso(indice, delta) {
    enfoque.current = `[data-paso-${delta < 0 ? 'subir' : 'bajar'}="${indice + delta}"]`
    cambiarPasos(moverPaso(borrador.pasos, indice, indice + delta))
  }

  const condicionesValidas = borrador.condiciones.length > 0 && borrador.condiciones.every((condicion) => parsearMonto(condicion.valor) > 0)
  const monedas = new Set(reglaBorrador.condiciones.map((condicion) => condicion.moneda))
  const nombreError = errorServidor?.nombre || (mostrar && errores.nombre)
  const pasosGeneral = errorServidor?.pasosGeneral ?? (mostrar ? errores.pasosGeneral : undefined)
  const errorPasosServidor = errorServidor?.pasos
  const nombreMostrado = (borrador.nueva ? 'Nueva regla' : (regla?.nombre || 'Regla'))

  return (
    <>
      <nav className="rg-migas" aria-label="Migas">
        <button type="button" onClick={pedirVolver}>Reglas de aprobación</button>
        <span aria-hidden="true">›</span>
        <span>{borrador.nueva ? 'Nueva regla' : (borrador.nombre || 'Sin nombre')}</span>
      </nav>
      <div className="encabezado" style={{ marginBottom: 20 }}>
        <div>
          <h1 ref={titulo} tabIndex={-1} style={{ fontSize: 34 }}>{nombreMostrado}</h1>
          <p className="bajada">
            {borrador.porDefecto
              ? 'Atrapa todo lo que no cumplió ninguna otra regla. Siempre activa, sin condiciones, va última.'
              : <>Se prueba en el lugar <b className="num" style={{ color: 'var(--texto)' }}>{posicion}</b> de {normales.length}. El orden se cambia desde la lista.</>}
          </p>
        </div>
      </div>

      {errorServidor?.version && (
        <div className="aviso rg-banner" role="alert">
          <IconoRegla nombre="aviso" />
          <div className="aviso__cuerpo">
            <strong>Otro Admin cambió esta regla mientras la editabas</strong>
            Para no pisar sus cambios, recargala. Tus cambios se pierden: anotalos si los necesitás. <span className="codigo">CONFLICTO_VERSION · 409</span>
            <div className="aviso__acciones">
              <button type="button" className="btn btn--primario btn--chico" onClick={onRecargar}>Recargar la regla</button>
            </div>
          </div>
        </div>
      )}
      {errorServidor?.general && (
        <div className="aviso aviso--error rg-banner" role="alert">
          <IconoRegla nombre="error" />
          <div className="aviso__cuerpo">
            <strong>No se pudo guardar la regla</strong>
            {errorServidor.general.mensaje} {errorServidor.general.codigo && <span className="codigo">{errorServidor.general.codigo}</span>}
          </div>
        </div>
      )}

      <div className="rg-grid">
        <div className="rg-editor">
          {/* 1 · Nombre */}
          <section className="rg-bloque" aria-labelledby={`${ids}-b1`}>
            <div className="rg-bloque__cab"><h2 id={`${ids}-b1`}><span className="rg-n">1</span>Nombre</h2></div>
            <div className="rg-bloque__cuerpo">
              <div className="rg-fila-nombre">
                <div className="campo">
                  <label htmlFor={`${ids}-nombre`}>Nombre de la regla</label>
                  <input className="input" id={`${ids}-nombre`} maxLength={140} placeholder="Ej: Más de 500.000 ARS" value={borrador.nombre}
                    aria-invalid={nombreError ? true : undefined} aria-describedby={nombreError ? `${ids}-nombre-err` : undefined}
                    onChange={(evento) => cambiar({ nombre: evento.target.value })} />
                  <ErrorLinea id={`${ids}-nombre-err`} mensaje={nombreError || undefined} />
                </div>
                {borrador.porDefecto
                  ? <span className="rg-alerta rg-alerta--tenue"><IconoRegla nombre="candado" />Siempre activa</span>
                  : (
                    <label className="interruptor">
                      <input type="checkbox" checked={borrador.activa} onChange={(evento) => cambiar({ activa: evento.target.checked })} />
                      <span className="interruptor__pista" aria-hidden="true" />
                      {borrador.activa ? 'Activa' : 'Desactivada'}
                    </label>
                  )}
              </div>
            </div>
          </section>

          {/* 2 · Condiciones */}
          <section className="rg-bloque" aria-labelledby={`${ids}-b2`}>
            <div className="rg-bloque__cab">
              <div><h2 id={`${ids}-b2`}><span className="rg-n">2</span>Cuándo se aplica</h2><p>Se tienen que cumplir <b>todas</b> las condiciones.</p></div>
            </div>
            <div className="rg-bloque__cuerpo">
              {borrador.porDefecto
                ? <div className="rg-frase">Sin condiciones: se aplica a <b>cualquier ítem</b> que no haya cumplido una regla de arriba.</div>
                : (
                  <>
                    {borrador.condiciones.map((condicion, indice) => {
                      const error = errorServidor?.condiciones?.[indice] || (mostrar && errores.condiciones[indice])
                      return (
                        // Las condiciones no tienen id: se identifican por su posición.
                        <div key={indice} style={{ display: 'grid', gap: 6 }}>
                          {indice > 0 && <span className="rg-cond__y">Y ADEMÁS</span>}
                          <div className="rg-cond">
                            <span className="rg-cond__tipo">Monto del ítem</span>
                            <select className="select" aria-label="Operador" value={condicion.operador}
                              onChange={(evento) => cambiarCondicion(indice, { operador: evento.target.value })}>
                              {Object.entries(OPERADORES).map(([clave, [texto, simbolo]]) => <option key={clave} value={clave}>{texto} ({simbolo})</option>)}
                            </select>
                            <input className="input input--num" inputMode="decimal" placeholder="500.000" aria-label="Monto" value={condicion.valor}
                              aria-invalid={error ? true : undefined}
                              onChange={(evento) => cambiarCondicion(indice, { valor: evento.target.value })} />
                            <select className="select" aria-label="Moneda" style={{ fontFamily: 'var(--mono)' }} value={condicion.moneda}
                              onChange={(evento) => cambiarCondicion(indice, { moneda: evento.target.value })}>
                              <option>ARS</option>
                              <option>USD</option>
                            </select>
                            <button type="button" className="rg-quitar" aria-label="Quitar condición"
                              onClick={() => cambiar({ condiciones: borrador.condiciones.filter((_, i) => i !== indice) })}>×</button>
                          </div>
                          <ErrorLinea mensaje={error || undefined} />
                        </div>
                      )
                    })}
                    <ErrorLinea mensaje={errores.condicionesGeneral} aviso={!mostrar} />
                    <div className="rg-agregar-cond">
                      <button type="button" className="btn btn--secundario btn--chico"
                        onClick={() => cambiar({ condiciones: [...borrador.condiciones, { tipo: 'MONTO', operador: 'MAYOR', valor: '', moneda: borrador.condiciones[0]?.moneda ?? 'ARS' }] })}>
                        + Condición de monto
                      </button>
                      <span className="campo__ayuda">
                        Próximamente: categoría<span className="rg-pronto">PRONTO</span> proveedor<span className="rg-pronto">PRONTO</span> centro de costo<span className="rg-pronto">PRONTO</span>
                      </span>
                    </div>
                    {condicionesValidas && (
                      <div className="rg-frase">
                        Se aplica a ítems de {reglaBorrador.condiciones.map((condicion, indice) => <span key={indice}>{indice > 0 && ' y '}<b>{fraseCondicion(condicion)}</b></span>)}.{' '}
                        {monedas.size === 1
                          ? <span style={{ color: 'var(--apagado)' }}>Un ítem en {[...monedas][0] === 'ARS' ? 'USD' : 'ARS'} no la cumple: no hay conversión.</span>
                          : <span style={{ color: 'var(--aviso)' }}>Mezcla ARS y USD: un ítem tiene una sola moneda, así que nunca se cumple.</span>}
                      </div>
                    )}
                  </>
                )}
            </div>
          </section>

          {/* 3 · Pasos */}
          <section className="rg-bloque" aria-labelledby={`${ids}-b3`}>
            <div className="rg-bloque__cab">
              <div>
                <h2 id={`${ids}-b3`}><span className="rg-n">3</span>Quién aprueba</h2>
                <p>Los pasos van en orden. Pasos con el mismo número se aprueban <b>en paralelo</b>: el siguiente se activa cuando todos aprobaron.</p>
              </div>
              <span className="rg-teclado"><span className="kbd">Alt</span>+<span className="kbd">↑</span><span className="kbd">↓</span> mueve un aprobador de paso</span>
            </div>
            <div className="rg-bloque__cuerpo">
              {borrador.pasos.length === 0 ? (
                <div className="rg-automatica">
                  <IconoRegla nombre="rayo" />
                  <span><b>Esta regla aprueba sola.</b> Los ítems que la cumplan quedan listos para comprar sin que nadie apruebe.</span>
                </div>
              ) : (
                <ol className="rg-pasos" aria-label="Pasos">
                  {borrador.pasos.map((grupo, indice) => {
                    const errorPaso = errorPasosServidor && indice === 0 ? errorPasosServidor : (mostrar ? errores.pasos[indice] : undefined)
                    const clases = [
                      'rg-paso', errorPaso && 'is-mal',
                      arrastre?.tipo === 'paso' && arrastre.paso === indice && 'is-arrastrando',
                      destino?.zona === `paso-${indice}` && 'is-sobre',
                      destino?.paso === indice && (destino.arriba ? 'is-destino-arriba' : 'is-destino-abajo'),
                    ].filter(Boolean).join(' ')
                    return (
                      // Los pasos no tienen id propio: su número ES su identidad.
                      <li key={indice} style={{ display: 'contents' }}>
                        {indice > 0 && (
                          <div
                            className={`rg-entre${destino?.zona === `entre-${indice}` ? ' is-sobre' : ''}`} aria-hidden="true"
                            onDragOver={(evento) => { if (arrastre?.tipo === 'ap') { evento.preventDefault(); setDestino({ zona: `entre-${indice}` }) } }}
                            onDrop={(evento) => { evento.preventDefault(); soltarAprobador({ nuevo: indice }); setArrastre(null); setDestino(null) }}
                          >
                            <span className="rg-hueco" /><span /><small>DESPUÉS</small>
                          </div>
                        )}
                        <div
                          className={clases} draggable data-paso={indice}
                          onDragStart={(evento) => {
                            setArrastre((actual) => actual ?? { tipo: 'paso', paso: indice })
                            evento.dataTransfer.effectAllowed = 'move'
                            evento.dataTransfer.setData('text/plain', 'paso')
                          }}
                          onDragOver={(evento) => {
                            if (arrastre?.tipo === 'ap') {
                              evento.preventDefault()
                              setDestino({ zona: `paso-${indice}` })
                            } else if (arrastre?.tipo === 'paso' && arrastre.paso !== indice) {
                              evento.preventDefault()
                              const caja = evento.currentTarget.getBoundingClientRect()
                              setDestino({ paso: indice, arriba: evento.clientY < caja.top + caja.height / 2 })
                            }
                          }}
                          onDrop={(evento) => {
                            evento.preventDefault()
                            if (arrastre?.tipo === 'ap') soltarAprobador({ a: indice })
                            else if (destino?.paso === indice) soltarPaso(indice, destino.arriba)
                            setArrastre(null)
                            setDestino(null)
                          }}
                          onDragEnd={() => { setArrastre(null); setDestino(null) }}
                        >
                          <span className="rg-asa" title="Arrastrar el paso" aria-hidden="true"><Asa /></span>
                          <span className="rg-paso__n" role="img" aria-label={`Paso ${indice + 1}`}>{indice + 1}</span>
                          <div className="rg-paso__cuerpo">
                            <div className="rg-paso__tit">
                              {grupo.length > 1 ? <span className="rg-paralelo" style={{ width: 'auto' }}>EN PARALELO · TIENEN QUE APROBAR TODOS</span> : <b>Paso {indice + 1}</b>}
                            </div>
                            <div className="rg-aps">
                              {grupo.map((aprobador, k) => {
                                const mal = sinGente(aprobador, sectores)
                                const usuarios = aprobador.tipo === 'SECTOR' ? sectores.find((sector) => sector.id === aprobador.sectorId)?.usuarios : undefined
                                return (
                                  <span
                                    key={aprobador.tipo + (aprobador.rol ?? aprobador.sectorId)} draggable tabIndex={0} data-ap={`${indice}-${k}`}
                                    className={`rg-ap-ed rg-ap-ed--${aprobador.tipo}${mal ? ' is-mal' : ''}${arrastre?.tipo === 'ap' && arrastre.paso === indice && arrastre.indice === k ? ' is-arrastrando' : ''}`}
                                    aria-label={`${aprobador.tipo === 'ROL' ? 'Rol' : 'Sector'} ${aprobador.nombre}, paso ${indice + 1}. Alt más flechas para mover de paso; Suprimir para quitar`}
                                    onKeyDown={(evento) => teclaAprobador(evento, indice, k)}
                                    onDragStart={(evento) => {
                                      evento.stopPropagation()
                                      setArrastre({ tipo: 'ap', paso: indice, indice: k })
                                      evento.dataTransfer.effectAllowed = 'move'
                                      evento.dataTransfer.setData('text/plain', 'aprobador')
                                    }}
                                  >
                                    <span className="rg-ap__tipo">{aprobador.tipo}</span>{aprobador.nombre}
                                    {typeof usuarios === 'number' && <span className="rg-ap-ed__usu">{usuarios} {usuarios === 1 ? 'usuario' : 'usuarios'}</span>}
                                    <button type="button" aria-label={`Quitar ${aprobador.nombre}`}
                                      onClick={() => cambiarPasos(quitarAprobador(borrador.pasos, indice, k))}>×</button>
                                  </span>
                                )
                              })}
                              <span className="rg-agregar-ap">
                                <select className="select" aria-label={`Agregar aprobador al paso ${indice + 1}`} value=""
                                  onChange={(evento) => evento.target.value && cambiarPasos(agregarAprobador(borrador.pasos, indice, aprobadorDesdeClave(evento.target.value, sectores)))}>
                                  <OpcionesAprobador rotulo="+ En paralelo…" sectores={sectores} />
                                </select>
                              </span>
                            </div>
                            <ErrorLinea mensaje={errorPaso?.mensaje} codigo={errorPaso?.codigo} />
                          </div>
                          <span className="rg-paso__ord rg-ord">
                            <button type="button" data-paso-subir={indice} disabled={indice === 0} aria-label={`Subir paso ${indice + 1}`} onClick={() => intercambiarPaso(indice, -1)}>▲</button>
                            <button type="button" data-paso-bajar={indice} disabled={indice === borrador.pasos.length - 1} aria-label={`Bajar paso ${indice + 1}`} onClick={() => intercambiarPaso(indice, 1)}>▼</button>
                            <button type="button" aria-label={`Quitar paso ${indice + 1}`} title="Quitar paso"
                              onClick={() => cambiarPasos(borrador.pasos.filter((_, i) => i !== indice))}>×</button>
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
              <ErrorLinea mensaje={pasosGeneral?.mensaje} codigo={pasosGeneral?.codigo} />
              <div
                className={`rg-nuevo-paso${destino?.zona === 'nuevo' ? ' is-sobre' : ''}`}
                onDragOver={(evento) => { if (arrastre?.tipo === 'ap') { evento.preventDefault(); setDestino({ zona: 'nuevo' }) } }}
                onDrop={(evento) => { evento.preventDefault(); soltarAprobador({ nuevo: borrador.pasos.length }); setArrastre(null); setDestino(null) }}
              >
                <span>Soltá un aprobador acá para crear un paso nuevo, o</span>
                <select className="select" aria-label="Agregar un paso al final" value=""
                  onChange={(evento) => evento.target.value && cambiarPasos(agregarPaso(borrador.pasos, aprobadorDesdeClave(evento.target.value, sectores)))}>
                  <OpcionesAprobador rotulo="+ Agregar paso…" sectores={sectores} />
                </select>
              </div>
            </div>
          </section>

          <div className="rg-guardar">
            <button type="button" className="btn btn--fantasma" onClick={pedirVolver}>{sucio ? 'Cancelar' : 'Volver'}</button>
            {sucio && <span className="sin-guardar">Sin guardar</span>}
            <span className="campo__ayuda" style={{ marginLeft: 8 }}>Vale para las cadenas que se armen desde ahora: los pedidos en curso conservan la suya.</span>
            <button type="button" className="btn btn--primario" disabled={guardando} aria-busy={guardando || undefined} onClick={guardar}>
              {guardando ? <><span className="girador" />Guardando…</> : (borrador.nueva ? 'Crear regla' : 'Guardar cambios')}
            </button>
          </div>
        </div>

        <aside className="rg-lateral">
          <ProbadorReglas reglas={reglasConBorrador} sectores={sectores} prueba={prueba} onPrueba={onPrueba}
            conBorrador idBorrador={reglaBorrador.id} sucio={sucio} />
        </aside>
      </div>

      <DialogoModal
        abierto={descartar} onCerrar={() => setDescartar(false)} titulo="¿Descartar los cambios?"
        pie={(
          <>
            <button type="button" className="btn btn--fantasma" onClick={() => setDescartar(false)}>Seguir editando</button>
            <button type="button" className="btn btn--primario" onClick={onVolver}>Descartar</button>
          </>
        )}
      >
        <p>Cambiaste la regla y no la guardaste. Si salís, se pierde.</p>
      </DialogoModal>
    </>
  )
}
