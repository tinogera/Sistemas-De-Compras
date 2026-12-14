import { useCallback, useEffect, useRef, useState } from 'react'
import { activarRegla, desactivarRegla, editarRegla, listarReglas, listarSectoresParaReglas, obtenerRegla } from '../../api/reglas.js'
import { cuerpoRegla, normalizarRegla, normalizarReglas, ordenarReglas, probar } from '../../utils/reglas.js'
import './reglas/Reglas.css'
import './Abm.css'
import EditorRegla from './reglas/EditorRegla.jsx'
import ListaReglas from './reglas/ListaReglas.jsx'
import { IconoRegla } from './reglas/Piezas.jsx'
import ProbadorReglas from './reglas/ProbadorReglas.jsx'

const PRUEBA_INICIAL = { monto: '600.000', moneda: 'ARS' }
const ICONO_AVISO = { exito: 'check', info: 'info', error: 'error' }

/** Avisos temporales; los que traen `deshacer` duran más y muestran el botón. */
function useAvisosReglas() {
  const [avisos, setAvisos] = useState([])
  const contador = useRef(0)
  const temporizadores = useRef(new Set())

  useEffect(() => {
    const activos = temporizadores.current
    return () => activos.forEach(clearTimeout)
  }, [])

  const quitar = useCallback((id) => setAvisos((actuales) => actuales.filter((aviso) => aviso.id !== id)), [])
  const avisar = useCallback((tipo, titulo, texto, deshacer) => {
    const id = ++contador.current
    setAvisos((actuales) => [...actuales, { id, tipo, titulo, texto, deshacer }])
    const temporizador = setTimeout(() => { temporizadores.current.delete(temporizador); quitar(id) }, deshacer ? 8000 : 6000)
    temporizadores.current.add(temporizador)
  }, [quitar])
  return { avisos, avisar, quitar }
}

async function traer(opciones) {
  const [crudas, sectoresCrudos] = await Promise.all([listarReglas(opciones), listarSectoresParaReglas(opciones)])
  const sectores = Array.isArray(sectoresCrudos) ? sectoresCrudos : (sectoresCrudos?.contenido ?? sectoresCrudos?.content ?? [])
  return { sectores, reglas: normalizarReglas(crudas, sectores) }
}

export default function Reglas() {
  const { avisos, avisar, quitar } = useAvisosReglas()
  const [intento, setIntento] = useState(0)
  const [carga, setCarga] = useState(null)
  const [vista, setVista] = useState({ tipo: 'lista' })
  const [prueba, setPrueba] = useState(PRUEBA_INICIAL)
  const [destacada, setDestacada] = useState(null)
  const titulo = useRef(null)

  const cargando = carga?.intento !== intento
  const error = !cargando ? carga.error : undefined
  const reglas = carga?.reglas ?? []
  const sectores = carga?.sectores ?? []

  useEffect(() => {
    document.title = 'Reglas de aprobación · Compras'
    titulo.current?.focus()
  }, [])

  useEffect(() => {
    const solicitud = new AbortController()
    traer({ signal: solicitud.signal })
      .then((datos) => setCarga({ intento, ...datos }))
      .catch((falla) => {
        if (!solicitud.signal.aborted) setCarga({ intento, error: falla })
      })
    return () => solicitud.abort()
  }, [intento])

  useEffect(() => {
    if (destacada == null) return undefined
    const espera = setTimeout(() => setDestacada(null), 2500)
    return () => clearTimeout(espera)
  }, [destacada])

  /** Vuelve a pedir todo sin mostrar el "cargando" (después de guardar, activar u ordenar). */
  const refrescar = useCallback(async () => {
    try {
      const datos = await traer()
      setCarga((actual) => ({ intento: actual?.intento ?? 0, ...datos }))
      return datos
    } catch (falla) {
      avisar('error', 'No se pudo actualizar la lista', falla.mensaje)
      return null
    }
  }, [avisar])

  // ----- Lista -----
  async function activar(regla, valor) {
    try {
      await (valor ? activarRegla(regla.id) : desactivarRegla(regla.id))
      setDestacada(regla.id)
      avisar('exito', `"${regla.nombre}" ${valor ? 'activada' : 'desactivada'}`, 'Vale para las cadenas que se armen desde ahora.')
    } catch (falla) {
      const texto = falla.codigo === 'SIN_APROBADORES'
        ? `${falla.mensaje} Cambiá ese paso o sumá usuarios. (SIN_APROBADORES)`
        : `${falla.mensaje ?? 'Probá de nuevo.'}${falla.codigo ? ` (${falla.codigo})` : ''}`
      avisar('error', valor ? 'No se puede activar' : 'No se puede desactivar', texto)
    }
    await refrescar()
  }

  /** Guarda el nuevo orden: hoy son N PUT (uno por regla que cambia de prioridad), de a uno. */
  async function guardarOrden(porRegla) {
    let version = new Map(reglas.map((regla) => [regla.id, regla.version]))
    for (const [id, prioridad] of porRegla) {
      const regla = reglas.find((otra) => otra.id === id)
      const guardada = await editarRegla(id, cuerpoRegla(regla, { prioridad, version: version.get(id) }))
      if (guardada?.version != null) version = new Map(version).set(id, guardada.version)
    }
  }

  async function reordenar(nuevoOrden, idMovida) {
    const anteriores = new Map(reglas.map((regla) => [regla.id, regla.prioridad]))
    const nuevas = new Map(nuevoOrden.map((regla, indice) => [regla.id, (indice + 1) * 10]))
    const cambios = [...nuevas].filter(([id, prioridad]) => anteriores.get(id) !== prioridad)
    setCarga((actual) => ({ ...actual, reglas: actual.reglas.map((regla) => (nuevas.has(regla.id) ? { ...regla, prioridad: nuevas.get(regla.id) } : regla)) }))
    setDestacada(idMovida)
    try {
      await guardarOrden(cambios)
      const lugar = nuevoOrden.findIndex((regla) => regla.id === idMovida) + 1
      avisar('exito', 'Orden guardado', `"${nuevoOrden[lugar - 1].nombre}" ahora se prueba en el lugar ${lugar}.`, async () => {
        const actuales = await refrescar()
        const deshechos = [...anteriores].filter(([id, prioridad]) => actuales?.reglas.find((regla) => regla.id === id)?.prioridad !== prioridad)
        try {
          await guardarOrdenDesde(actuales, deshechos)
          avisar('info', 'Orden anterior restaurado')
        } catch (falla) {
          avisar('error', 'No se pudo deshacer', falla.mensaje)
        }
        await refrescar()
      })
    } catch (falla) {
      avisar('error', falla.codigo === 'CONFLICTO_VERSION' ? 'Otro Admin cambió las reglas' : 'No se pudo guardar el orden', falla.mensaje)
    }
    await refrescar()
  }

  async function guardarOrdenDesde(datos, porRegla) {
    for (const [id, prioridad] of porRegla) {
      const regla = datos.reglas.find((otra) => otra.id === id)
      if (regla) await editarRegla(id, cuerpoRegla(regla, { prioridad }))
    }
  }

  function mover(id, delta) {
    const normales = ordenarReglas(reglas).filter((regla) => !regla.porDefecto)
    const i = normales.findIndex((regla) => regla.id === id)
    const j = i + delta
    if (i < 0 || j < 0 || j >= normales.length) return
    ;[normales[i], normales[j]] = [normales[j], normales[i]]
    reordenar(normales, id)
  }

  // ----- Editor -----
  async function recargarRegla(id) {
    try {
      const cruda = await obtenerRegla(id)
      const fresca = normalizarRegla(cruda, sectores)
      setCarga((actual) => ({ ...actual, reglas: actual.reglas.map((regla) => (regla.id === id ? fresca : regla)) }))
      setVista((actual) => ({ ...actual, clave: actual.clave + 1 }))
      avisar('info', 'Regla recargada', 'Ya ves la última versión.')
    } catch (falla) {
      avisar('error', 'No se pudo recargar la regla', falla.mensaje)
    }
  }

  async function alGuardar(guardada, nueva, nombre) {
    const datos = await refrescar()
    const id = guardada?.id ?? datos?.reglas.find((regla) => regla.nombre === nombre)?.id ?? null
    setVista({ tipo: 'lista' })
    setDestacada(id)
    avisar('exito', nueva ? `Regla "${nombre}" creada` : `"${nombre}" guardada`, 'Vale para las cadenas que se armen desde ahora. Los pedidos en curso conservan su cadena.')
    window.scrollTo({ top: 0 })
  }

  const enEditor = vista.tipo === 'editor' && !cargando && !error
  const reglaEnEdicion = enEditor && vista.id != null ? reglas.find((regla) => regla.id === vista.id) : null
  const evaluacion = probar(reglas, prueba)

  return (
    <main className="contenido-pagina abm-pagina reglas-pagina">
      {enEditor && (vista.id == null || reglaEnEdicion) ? (
        <EditorRegla
          key={vista.clave} regla={reglaEnEdicion} reglas={reglas} sectores={sectores} prueba={prueba} onPrueba={setPrueba}
          onVolver={() => setVista({ tipo: 'lista' })} onGuardada={alGuardar}
          onRecargar={() => recargarRegla(vista.id)} avisar={avisar}
        />
      ) : (
        <>
          <div className="encabezado">
            <div>
              <h1 ref={titulo} tabIndex={-1}>Reglas de aprobación</h1>
              <p className="bajada">Quién tiene que aprobar cada compra según su monto. Cuando se fija el precio de un ítem, se elige una regla y se arma su cadena de pasos.</p>
            </div>
            <button type="button" className="btn btn--primario" disabled={cargando || Boolean(error)}
              onClick={() => setVista({ tipo: 'editor', id: null, clave: 0 })}>+ Nueva regla</button>
          </div>

          {cargando && (
            <div className="rg-grid" aria-busy="true">
              <ul className="rg-lista">
                {[0, 1, 2, 3, 4].map((n) => (
                  <li key={n} className="rg-regla" style={{ cursor: 'default' }}>
                    <span /><span className="esq" style={{ width: 40, height: 40, borderRadius: 8 }} />
                    <span><span className="esq" style={{ width: 200 }} /><span className="esq" style={{ width: 280, marginTop: 10, height: 20 }} /></span><span />
                  </li>
                ))}
              </ul>
              <div />
            </div>
          )}

          {error && (
            <div className="panel">
              <div className="estado">
                <div className="estado__icono estado__icono--error"><IconoRegla nombre="error" /></div>
                <h3>No pudimos cargar las reglas</h3>
                <p>{error.mensaje ?? 'Revisá tu conexión e intentá de nuevo.'} <span className="codigo">{error.codigo ?? 'ERROR_RED'}</span></p>
                <div className="acciones">
                  <button type="button" className="btn btn--primario" onClick={() => setIntento((actual) => actual + 1)}>Reintentar</button>
                </div>
              </div>
            </div>
          )}

          {!cargando && !error && (
            <div className="rg-grid">
              <section aria-label="Reglas por prioridad">
                <div className="rg-explica">
                  <IconoRegla nombre="info" />
                  <span>Para cada ítem se recorren <b>de arriba hacia abajo</b> y <b>gana la primera</b> que se cumple. Arrastrá para cambiar el orden. La regla por defecto va siempre última y atrapa todo lo demás.</span>
                </div>
                <ListaReglas
                  reglas={reglas} sectores={sectores} evaluacion={evaluacion} destacada={destacada}
                  onEditar={(id) => setVista({ tipo: 'editor', id, clave: 0 })}
                  onActivar={activar} onMover={mover} onReordenar={reordenar}
                />
              </section>
              <aside className="rg-lateral">
                <ProbadorReglas reglas={reglas} sectores={sectores} prueba={prueba} onPrueba={setPrueba} />
              </aside>
            </div>
          )}
        </>
      )}

      <div className="toasts" aria-live="polite">
        {avisos.map(({ id, tipo, titulo: texto, texto: detalle, deshacer }) => (
          <div key={id} className={`toast toast--${tipo}`} role="status">
            <IconoRegla nombre={ICONO_AVISO[tipo]} />
            <div>
              <b>{texto}</b>
              {detalle && <span>{detalle}</span>}
              {deshacer && <button type="button" className="btn btn--secundario btn--chico" onClick={() => { quitar(id); deshacer() }}>Deshacer</button>}
            </div>
            <button type="button" className="toast__cerrar" aria-label="Cerrar" onClick={() => quitar(id)}>×</button>
          </div>
        ))}
      </div>
    </main>
  )
}
