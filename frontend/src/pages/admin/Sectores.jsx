import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { crearSector, editarSector, listarSectores } from '../../api/admin.js'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import Avisos from './Avisos.jsx'
import DialogoModal from './DialogoModal.jsx'
import Icono from './Icono.jsx'
import Resaltado from './Resaltado.jsx'
import { limpiar, normalizar } from './texto.js'
import { useAvisos } from './useAvisos.js'
import './Abm.css'

const MAX = 100
const FORM_NUEVO = { modo: 'nuevo', id: null, original: '', valor: '', tocado: false, guardando: false, errorServidor: '', aviso: null }

const ordenar = (sectores) => [...sectores].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
const tieneConteo = (valor) => typeof valor === 'number'

function validar(valor, id, sectores) {
  const nombre = limpiar(valor)
  if (!nombre) return 'Escribí el nombre del sector.'
  if (nombre.length > MAX) return `Máximo ${MAX} caracteres.`
  const otro = sectores.find((sector) => sector.id !== id && normalizar(sector.nombre) === normalizar(nombre))
  return otro ? `Ya existe un sector llamado "${otro.nombre}".` : ''
}

export default function Sectores() {
  const { avisos, avisar, quitar } = useAvisos()
  const [intento, setIntento] = useState(0)
  const [carga, setCarga] = useState(null)
  const [buscar, setBuscar] = useState('')
  const [seleccion, setSeleccion] = useState(null)
  const [destacado, setDestacado] = useState(null)
  const [nuevos, setNuevos] = useState([])
  const [form, setForm] = useState(FORM_NUEVO)
  const [descartar, setDescartar] = useState(null)
  const [formAbierto, setFormAbierto] = useState(false)
  const [enfoque, setEnfoque] = useState(null)
  const titulo = useRef(null)
  const campo = useRef(null)

  const cargando = carga?.intento !== intento
  const sectores = carga?.datos ?? []
  const error = !cargando ? carga.error : undefined

  useEffect(() => {
    document.title = 'Sectores · Compras'
    titulo.current?.focus()
  }, [])

  useEffect(() => {
    const solicitud = new AbortController()
    listarSectores({ signal: solicitud.signal })
      .then((datos) => setCarga({ intento, datos: ordenar(datos) }))
      .catch((falla) => {
        if (!solicitud.signal.aborted) setCarga({ intento, error: falla })
      })
    return () => solicitud.abort()
  }, [intento])

  useEffect(() => {
    if (!enfoque || !campo.current) return
    campo.current.focus()
    if (enfoque.seleccionar) campo.current.select()
  }, [enfoque])

  useEffect(() => {
    if (destacado == null) return
    document.querySelector(`.abm-pagina .fila[data-id="${destacado}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    const espera = setTimeout(() => setDestacado(null), 2500)
    return () => clearTimeout(espera)
  }, [destacado])

  const largo = limpiar(form.valor).length
  const sucio = limpiar(form.valor) !== form.original
  const editando = form.modo === 'editar'
  const actual = editando ? sectores.find((sector) => sector.id === form.id) : null
  const errorNombre = form.errorServidor || (form.tocado ? validar(form.valor, form.id, sectores) : '')
  const disponible = form.tocado && !errorNombre && largo > 0 && sucio
  const consulta = limpiar(buscar)
  const visibles = consulta ? sectores.filter((sector) => normalizar(sector.nombre).includes(normalizar(consulta))) : sectores

  const textoDescarte = editando
    ? `Cambiaste el nombre de "${form.original}" y no lo guardaste.`
    : 'Escribiste un sector nuevo y no lo creaste.'

  function conCambios(accion, texto = textoDescarte) {
    if (sucio && limpiar(form.valor)) setDescartar({ accion, texto })
    else accion()
  }

  function abrirNuevo(valor = '') {
    setForm({ ...FORM_NUEVO, valor, tocado: Boolean(valor) })
    setSeleccion(null)
    setFormAbierto(true)
    setEnfoque({ seleccionar: false, n: Date.now() })
  }

  function abrirEditar(sector) {
    setForm({ ...FORM_NUEVO, modo: 'editar', id: sector.id, original: sector.nombre, valor: sector.nombre })
    setSeleccion(sector.id)
    setFormAbierto(true)
    setEnfoque({ seleccionar: true, n: Date.now() })
  }

  function cancelar() {
    conCambios(() => {
      setForm(FORM_NUEVO)
      setSeleccion(null)
      setFormAbierto(false)
    })
  }

  async function recargarEnSilencio() {
    try {
      const datos = await listarSectores()
      setCarga((previa) => ({ ...previa, datos: ordenar(datos) }))
    } catch {
      // La lista queda como estaba; el aviso del formulario ya explica el conflicto.
    }
  }

  async function guardar(evento) {
    evento.preventDefault()
    const falla = validar(form.valor, form.id, sectores)
    setForm((previo) => ({ ...previo, tocado: true }))
    if (falla || !sucio) {
      setEnfoque({ seleccionar: false, n: Date.now() })
      return
    }
    const nombre = limpiar(form.valor)
    const original = form.original
    const modo = form.modo
    const id = form.id
    setForm((previo) => ({ ...previo, guardando: true, aviso: null, errorServidor: '' }))
    try {
      const guardado = modo === 'nuevo' ? await crearSector({ nombre }) : await editarSector(id, { nombre })
      setCarga((previa) => ({
        ...previa,
        datos: ordenar(modo === 'nuevo'
          ? [...previa.datos, guardado]
          : previa.datos.map((sector) => sector.id === guardado.id ? { ...sector, ...guardado } : sector)),
      }))
      if (modo === 'nuevo') {
        setNuevos((previos) => [...previos, guardado.id])
        avisar('exito', `Sector "${guardado.nombre}" creado`, 'Ya lo podés asignar a usuarios.')
        setForm(FORM_NUEVO)
      } else {
        avisar('exito', 'Sector renombrado', `${original} → ${guardado.nombre}`)
        setForm({ ...FORM_NUEVO, modo: 'editar', id: guardado.id, original: guardado.nombre, valor: guardado.nombre })
      }
      setDestacado(guardado.id)
      setBuscar('')
      if (window.matchMedia('(max-width: 1000px)').matches) setFormAbierto(false)
      else setEnfoque({ seleccionar: false, n: Date.now() })
    } catch (errorApi) {
      const conflicto = errorApi.status === 409
      setForm((previo) => ({
        ...previo,
        guardando: false,
        errorServidor: conflicto ? `Ya existe un sector llamado "${nombre}".` : '',
        aviso: conflicto
          ? { tipo: 'aviso', titulo: 'Ese nombre ya existe', texto: 'Otro administrador lo creó mientras escribías. Ya aparece en la lista.', codigo: `${errorApi.codigo} · 409` }
          : { tipo: 'error', titulo: 'No se pudo guardar', texto: `${errorApi.mensaje ?? 'Intentá de nuevo.'} Lo que escribiste sigue acá.`, codigo: errorApi.codigo },
      }))
      if (conflicto) recargarEnSilencio()
      setEnfoque({ seleccionar: conflicto, n: Date.now() })
    }
  }

  function alTeclearFila(evento, sector) {
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault()
      alElegir(sector)
    } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault()
      const vecino = evento.key === 'ArrowDown' ? evento.currentTarget.nextElementSibling : evento.currentTarget.previousElementSibling
      vecino?.focus()
    }
  }

  function alElegir(sector) {
    if (sector.id === form.id) {
      setFormAbierto(true)
      setEnfoque({ seleccionar: false, n: Date.now() })
      return
    }
    conCambios(() => abrirEditar(sector))
  }

  function confirmarDescarte() {
    const pendiente = descartar
    setDescartar(null)
    pendiente?.accion()
  }

  function renderLista() {
    if (cargando) {
      return (
        <ul className="filas" aria-busy="true" aria-label="Cargando sectores">
          {Array.from({ length: 7 }, (_, i) => (
            <li key={i} className="fila" style={{ cursor: 'default' }}>
              <span className="esq" style={{ width: 36, height: 36, borderRadius: 6 }} />
              <span><span className="esq" style={{ width: 160 }} /></span>
              <span className="esq" style={{ width: 40 }} /><span />
            </li>
          ))}
        </ul>
      )
    }
    if (error) {
      return (
        <div className="estado">
          <div className="estado__icono estado__icono--error"><Icono nombre="error" /></div>
          <h3>No pudimos cargar los sectores</h3>
          <EstadoPeticion error={error} reintentar={() => setIntento((n) => n + 1)} />
          <span className="codigo">{error.codigo}</span>
        </div>
      )
    }
    if (!sectores.length) {
      return (
        <div className="estado">
          <div className="estado__icono"><Icono nombre="edificio" /></div>
          <h3>Todavía no hay sectores</h3>
          <p>Creá las áreas de la empresa antes de dar de alta usuarios: cada usuario necesita uno.</p>
          <div className="acciones">
            <button className="btn btn--primario" type="button" onClick={() => abrirNuevo()}>+ Crear el primero</button>
          </div>
        </div>
      )
    }
    if (!visibles.length) {
      return (
        <div className="estado">
          <div className="estado__icono"><Icono nombre="lupa" /></div>
          <h3>Ningún sector se llama así</h3>
          <p>¿Querés crear <b style={{ color: 'var(--texto)' }}>"{consulta}"</b>?</p>
          <div className="acciones">
            <button className="btn btn--primario" type="button"
              onClick={() => conCambios(() => { abrirNuevo(consulta); setBuscar('') }, 'Tenés cambios sin guardar.')}>
              + Crear "{consulta}"
            </button>
            <button className="btn btn--secundario" type="button" onClick={() => setBuscar('')}>Limpiar búsqueda</button>
          </div>
        </div>
      )
    }
    return (
      <ul className="filas">
        {visibles.map((sector) => (
          <li key={sector.id} className={'fila' + (destacado === sector.id ? ' is-flash' : '')} tabIndex={0}
            data-id={sector.id} aria-current={seleccion === sector.id ? 'true' : undefined}
            aria-label={`${sector.nombre}${tieneConteo(sector.usuarios) ? `, ${sector.usuarios} usuarios` : ''}. Editar`}
            onClick={() => alElegir(sector)} onKeyDown={(evento) => alTeclearFila(evento, sector)}>
            <span className="inicial" aria-hidden="true">{sector.nombre[0].toUpperCase()}</span>
            <span style={{ minWidth: 0 }}>
              <span className="fila__nombre"><Resaltado texto={sector.nombre} consulta={consulta} /></span>
              {(nuevos.includes(sector.id) || tieneConteo(sector.usuarios)) && (
                <span className="fila__sub">
                  {nuevos.includes(sector.id)
                    ? <span className="badge badge--nueva">Nuevo</span>
                    : sector.usuarios ? `${sector.usuarios} ${sector.usuarios === 1 ? 'usuario' : 'usuarios'}` : 'Sin usuarios todavía'}
                </span>
              )}
            </span>
            <span className="uso">
              {sector.reglas > 0 && <span className="chip-regla">APRUEBA EN {sector.reglas} {sector.reglas === 1 ? 'REGLA' : 'REGLAS'}</span>}
            </span>
            <Icono nombre="chevron" className="chevron" />
          </li>
        ))}
      </ul>
    )
  }

  const total = !cargando && !error
    ? (consulta ? `${visibles.length} de ${sectores.length}` : `${sectores.length} ${sectores.length === 1 ? 'sector' : 'sectores'}`)
    : ''
  const formListo = !cargando && !error
  const hayImpacto = editando && actual && (tieneConteo(actual.usuarios) || tieneConteo(actual.reglas))

  return (
    <main className="contenido-pagina abm-pagina">
      <div className="encabezado">
        <div>
          <h1 ref={titulo} tabIndex={-1}>Sectores</h1>
          <p className="bajada">Las áreas de la empresa. Cada usuario pertenece a uno y las reglas de aprobación pueden pedir que apruebe un sector.</p>
        </div>
        <button className="btn btn--primario" type="button" onClick={() => conCambios(() => abrirNuevo())}>+ Nuevo sector</button>
      </div>

      <div className="abm">
        <section className="panel" aria-label="Lista de sectores">
          <div className="lista__barra">
            <div className="buscar">
              <Icono nombre="lupa" />
              <input className="input" type="search" placeholder="Buscar sector" aria-label="Buscar sector"
                value={buscar} onChange={(evento) => setBuscar(evento.target.value)} />
            </div>
            <span className="lista__total" aria-live="polite">{total}</span>
          </div>
          {renderLista()}
        </section>

        <section className={'card form-card' + (editando ? ' is-editando' : '') + (formAbierto ? ' is-abierto' : '')}
          aria-labelledby="sector-form-titulo">
          <form onSubmit={guardar} noValidate onKeyDown={(evento) => {
            if (evento.key === 'Escape') { evento.preventDefault(); cancelar() }
          }}>
            {!formListo ? (
              <div className="form__cuerpo"><p className="nota"><Icono nombre="info" />El formulario se habilita cuando carga la lista.</p></div>
            ) : (
              <>
                <div className="form__cab">
                  <div>
                    <span className={'form__modo' + (editando ? ' form__modo--editar' : '')}>{editando ? 'EDITANDO' : 'NUEVO'}</span>
                    <h2 id="sector-form-titulo">{editando ? form.original : 'Nuevo sector'}</h2>
                    <p>{editando ? 'Cambiá el nombre. Usuarios y reglas lo toman solos.' : 'Solo necesita un nombre.'}</p>
                  </div>
                  <button className="btn btn--fantasma btn--icono form__cerrar-movil" type="button" aria-label="Cerrar" onClick={cancelar}>✕</button>
                </div>
                <div className="form__cuerpo">
                  {form.aviso && (
                    <div className={'aviso' + (form.aviso.tipo === 'error' ? ' aviso--error' : '')} role="alert">
                      <Icono nombre={form.aviso.tipo === 'error' ? 'error' : 'aviso'} />
                      <div className="aviso__cuerpo"><strong>{form.aviso.titulo}</strong>{form.aviso.texto} <span className="codigo">{form.aviso.codigo}</span></div>
                    </div>
                  )}
                  <div className="campo">
                    <label htmlFor="sector-nombre">Nombre</label>
                    <input ref={campo} className="input input--grande" id="sector-nombre" maxLength={MAX + 20} autoComplete="off"
                      placeholder="Ej: Legales" value={form.valor} disabled={form.guardando}
                      aria-invalid={errorNombre ? 'true' : undefined} aria-describedby={errorNombre ? 'sector-nombre-error' : undefined}
                      onChange={(evento) => setForm((previo) => ({ ...previo, valor: evento.target.value, tocado: true, aviso: null, errorServidor: '' }))} />
                    <div className="campo__pie">
                      {errorNombre
                        ? <span className="campo__error" id="sector-nombre-error"><Icono nombre="error" />{errorNombre}</span>
                        : disponible ? <span className="campo__ok">Disponible</span>
                          : <span className="campo__ayuda">Como lo conoce la gente: "Ventas", no "VTA".</span>}
                      <span className={'cuenta-letras' + (largo > MAX - 15 ? ' is-cerca' : '')}>{largo}/{MAX}</span>
                    </div>
                  </div>
                  {editando && sucio && largo > 0 && (
                    <div className="antes-despues"><del>{form.original}</del><span aria-hidden="true">→</span><ins>{limpiar(form.valor)}</ins></div>
                  )}
                  {hayImpacto && (
                    <div className="impacto">
                      {tieneConteo(actual.usuarios) && <div className="impacto__fila"><span>Usuarios en este sector</span><b>{actual.usuarios}</b></div>}
                      {tieneConteo(actual.reglas) && <div className="impacto__fila"><span>Reglas donde aprueba</span><b>{actual.reglas}</b></div>}
                    </div>
                  )}
                  {editando ? (
                    <p className="nota"><Icono nombre="info" /><span>Los sectores no se borran: tienen usuarios, solicitudes e historial. Si ya no se usa, dejalo sin usuarios.</span></p>
                  ) : (
                    <p className="nota"><Icono nombre="info" /><span>Después lo asignás a los usuarios desde <Link to="/admin/usuarios">Usuarios</Link> y lo podés usar como aprobador en <Link to="/admin/reglas">Reglas</Link>.</span></p>
                  )}
                </div>
                <div className="form__pie">
                  {(editando || sucio) && <button className="btn btn--fantasma" type="button" onClick={cancelar}>{editando ? 'Cancelar' : 'Limpiar'}</button>}
                  {sucio && editando ? <span className="sin-guardar">Sin guardar</span> : <span className="atajo"><span className="kbd">Enter</span> guarda</span>}
                  <button className="btn btn--primario" type="submit" disabled={form.guardando} aria-busy={form.guardando || undefined}>
                    {form.guardando ? <><span className="girador" />Guardando…</> : editando ? 'Guardar cambios' : 'Crear sector'}
                  </button>
                </div>
              </>
            )}
          </form>
        </section>
      </div>

      <DialogoModal abierto={descartar !== null} onCerrar={() => setDescartar(null)} titulo="¿Descartar los cambios?"
        pie={<>
          <button type="button" className="btn btn--fantasma" onClick={() => { setDescartar(null); setEnfoque({ seleccionar: false, n: Date.now() }) }}>Seguir editando</button>
          <button type="button" className="btn btn--primario" onClick={confirmarDescarte}>Descartar</button>
        </>}>
        <p>{descartar?.texto}</p>
      </DialogoModal>
      <Avisos avisos={avisos} quitar={quitar} />
    </main>
  )
}
