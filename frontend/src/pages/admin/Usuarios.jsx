import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { crearUsuario, editarUsuario, listarSectores, listarUsuarios } from '../../api/admin.js'
import { useAuth } from '../../auth/useAuth.js'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import { iniciales } from '../../utils/formato.js'
import Avisos from './Avisos.jsx'
import { DialogoClave, DialogoCredenciales } from './DialogosUsuario.jsx'
import DialogoModal from './DialogoModal.jsx'
import Icono from './Icono.jsx'
import Resaltado from './Resaltado.jsx'
import { limpiar } from './texto.js'
import { useAvisos } from './useAvisos.js'
import {
  CLAVES_ROL, contarEncargadosActivos, EMAIL_VALIDO, fuerza, generarClave, ROLES, TAMANIO_PAGINA,
} from './usuarioUtil.js'
import './Abm.css'
import './Usuarios.css'

const FORM_NUEVO = {
  modo: 'nuevo', id: null, usuario: null, nombre: '', email: '', sectorId: '', rol: 'SOLICITANTE', activo: true, clave: '',
  tocado: {}, intento: false, guardando: false, aviso: null, base: '',
}

const valores = (f) => JSON.stringify([
  limpiar(f.nombre), f.email.trim().toLowerCase(), String(f.sectorId), f.rol, f.activo, f.modo === 'nuevo' ? f.clave : '',
])
const abierto = (f) => ({ ...f, base: valores(f) })
const deUsuario = (u) => abierto({
  ...FORM_NUEVO, modo: 'editar', id: u.id, usuario: u, nombre: u.nombre, email: u.email,
  sectorId: String(u.sectorId), rol: u.rol, activo: u.activo,
})
const nombreDePila = (nombre) => nombre.trim().split(/\s+/)[0]
const ordenarSectores = (sectores) => [...sectores].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

function validar(f, bloqueo) {
  const e = {}
  const nombre = limpiar(f.nombre)
  if (!nombre) e.nombre = 'Escribí el nombre y apellido.'
  else if (nombre.length > 150) e.nombre = 'Máximo 150 caracteres.'
  if (f.modo === 'nuevo') {
    const email = f.email.trim()
    if (!email) e.email = 'Escribí el email de la empresa.'
    else if (!EMAIL_VALIDO.test(email)) e.email = 'Ese email no parece válido. Ej: nombre@empresa.com'
    else if (email.length > 255) e.email = 'Máximo 255 caracteres.'
    if (!f.clave) e.clave = 'Generá o escribí una contraseña.'
    else if (f.clave.length < 8 || f.clave.length > 72) e.clave = 'Tiene que tener entre 8 y 72 caracteres.'
  }
  if (!f.sectorId) e.sector = 'Elegí el sector.'
  if (bloqueo) e.rol = bloqueo
  if (f.errorServidor?.email) e.email = f.errorServidor.email
  return e
}

export default function Usuarios() {
  const { usuario: yo } = useAuth()
  const { avisos, avisar, quitar } = useAvisos()
  const [buscar, setBuscar] = useState('')
  const [q, setQ] = useState('')
  const [rol, setRol] = useState('')
  const [sectorFiltro, setSectorFiltro] = useState('')
  const [desactivados, setDesactivados] = useState(false)
  const [pagina, setPagina] = useState(0)
  const [intento, setIntento] = useState(0)
  const [lista, setLista] = useState(null)
  const [totales, setTotales] = useState(null)
  const [catalogo, setCatalogo] = useState(null)
  const [intentoSectores, setIntentoSectores] = useState(0)
  const [form, setForm] = useState(FORM_NUEVO)
  const [encargados, setEncargados] = useState(null)
  const [descartar, setDescartar] = useState(null)
  const [reinicio, setReinicio] = useState(null)
  const [credenciales, setCredenciales] = useState(null)
  const [nuevos, setNuevos] = useState([])
  const [destacado, setDestacado] = useState(null)
  const [formAbierto, setFormAbierto] = useState(false)
  const [enfoque, setEnfoque] = useState(null)
  const titulo = useRef(null)
  const campoNombre = useRef(null)

  const clave = `${q}|${rol}|${pagina}`
  const claveTotales = q
  const cargando = lista?.clave !== clave
  const filas = lista?.filas ?? []
  const total = lista?.total ?? 0
  const errorLista = !cargando ? lista.error : undefined
  const sectores = catalogo?.datos ?? []
  const editando = form.modo === 'editar'
  const sucio = valores(form) !== form.base
  const esYo = editando && form.usuario.id === yo.id

  useEffect(() => {
    document.title = 'Usuarios · Compras'
    titulo.current?.focus()
  }, [])

  // La búsqueda espera 300 ms antes de consultar al backend.
  useEffect(() => {
    const espera = setTimeout(() => {
      setQ(buscar.trim())
      setPagina(0)
    }, 300)
    return () => clearTimeout(espera)
  }, [buscar])

  useEffect(() => {
    const solicitud = new AbortController()
    listarUsuarios({ q, rol, page: pagina }, { signal: solicitud.signal })
      .then((datos) => setLista({ clave, filas: datos.contenido ?? [], total: datos.totalElementos ?? 0 }))
      .catch((falla) => {
        if (!solicitud.signal.aborted) setLista({ clave, error: falla })
      })
    return () => solicitud.abort()
  }, [q, rol, pagina, intento, clave])

  // Conteo por rol: un total por cada rol (el backend no devuelve conteos agrupados).
  useEffect(() => {
    const solicitud = new AbortController()
    const opciones = { signal: solicitud.signal }
    const roles = ['', ...CLAVES_ROL]
    Promise.allSettled(roles.map((r) => listarUsuarios({ q, rol: r, page: 0 }, opciones))).then((resultados) => {
      if (solicitud.signal.aborted) return
      setTotales({ clave: claveTotales, porRol: Object.fromEntries(roles.map((r, i) => [r, resultados[i].value?.totalElementos])) })
    })
    return () => solicitud.abort()
  }, [q, intento, claveTotales])

  useEffect(() => {
    const solicitud = new AbortController()
    listarSectores({ signal: solicitud.signal })
      .then((datos) => setCatalogo({ datos: ordenarSectores(datos) }))
      .catch((falla) => {
        if (!solicitud.signal.aborted) setCatalogo({ error: falla })
      })
    return () => solicitud.abort()
  }, [intentoSectores])

  const idConteo = editando && form.usuario.rol === 'ENCARGADO' && form.usuario.activo ? form.id : null
  useEffect(() => {
    if (idConteo == null) return
    const solicitud = new AbortController()
    contarEncargadosActivos(solicitud.signal)
      .then((cantidad) => setEncargados({ id: idConteo, cantidad }))
      .catch(() => {
        if (!solicitud.signal.aborted) setEncargados({ id: idConteo })
      })
    return () => solicitud.abort()
  }, [idConteo, intento])

  useEffect(() => {
    if (!enfoque || !campoNombre.current) return
    campoNombre.current.focus()
  }, [enfoque])

  useEffect(() => {
    if (destacado == null) return
    document.querySelector(`.abm-pagina .fila[data-id="${destacado}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    const espera = setTimeout(() => setDestacado(null), 2500)
    return () => clearTimeout(espera)
  }, [destacado, lista])

  const dejaDeSerEncargado = editando && form.usuario.rol === 'ENCARGADO' && form.usuario.activo
    && !(form.rol === 'ENCARGADO' && form.activo)
  const bloqueo = dejaDeSerEncargado && encargados?.id === form.id && encargados.cantidad <= 1
    ? 'Es el único Encargado activo: asigná otro antes de cambiarle el rol o desactivarlo.'
    : ''
  const errores = validar(form, bloqueo)
  const mostrar = (campo) => (form.tocado[campo] || form.intento) && errores[campo]
  const invalido = (campo) => mostrar(campo) ? { 'aria-invalid': 'true', 'aria-describedby': 'usuario-error-' + campo } : {}
  const error = (campo) => mostrar(campo) && (
    <span className="campo__error" id={'usuario-error-' + campo}><Icono nombre="error" />{errores[campo]}</span>
  )

  const visibles = filas.filter((fila) => (desactivados || fila.activo)
    && (!sectorFiltro || String(fila.sectorId) === sectorFiltro))
  const desactivadosOcultos = filas.filter((fila) => !fila.activo).length
  const paginas = Math.ceil(total / TAMANIO_PAGINA)
  const hayFiltros = Boolean(q || rol || sectorFiltro)
  const conteos = totales?.clave === claveTotales && !sectorFiltro ? totales.porRol : {}

  const textoDescarte = editando
    ? `Cambiaste datos de ${form.usuario.nombre} y no los guardaste.`
    : 'Empezaste a cargar un usuario nuevo y no lo creaste.'

  function conCambios(accion) {
    if (sucio) setDescartar({ accion, texto: textoDescarte })
    else accion()
  }

  function parchar(parche, campo) {
    setForm((previo) => ({
      ...previo, ...parche, aviso: null, errorServidor: undefined, tocado: campo ? { ...previo.tocado, [campo]: true } : previo.tocado,
    }))
  }

  function abrirNuevo() {
    setForm(abierto(FORM_NUEVO))
    setFormAbierto(true)
    setEnfoque(Date.now())
  }

  function abrirEditar(fila) {
    setForm(deUsuario(fila))
    setEncargados(null)
    setFormAbierto(true)
  }

  function cancelar() {
    conCambios(() => {
      setForm(abierto(FORM_NUEVO))
      setFormAbierto(false)
    })
  }

  function elegir(fila) {
    if (fila.id === form.id) setFormAbierto(true)
    else conCambios(() => abrirEditar(fila))
  }

  function alTeclearFila(evento, fila) {
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault()
      elegir(fila)
    } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault()
      const vecino = evento.key === 'ArrowDown' ? evento.currentTarget.nextElementSibling : evento.currentTarget.previousElementSibling
      vecino?.focus()
    }
  }

  function filtrarRol(nuevoRol) {
    setRol(nuevoRol)
    setPagina(0)
  }

  function quitarFiltros() {
    setBuscar('')
    setQ('')
    setRol('')
    setSectorFiltro('')
    setPagina(0)
  }

  async function guardar(evento) {
    evento.preventDefault()
    setForm((previo) => ({ ...previo, intento: true, aviso: null }))
    if (Object.keys(errores).length) {
      requestAnimationFrame(() => document.querySelector('.abm-pagina form [aria-invalid="true"]')?.focus())
      return
    }
    if (editando && !sucio) {
      avisar('info', 'No hay cambios para guardar')
      return
    }
    setForm((previo) => ({ ...previo, guardando: true }))
    const { modo, id, usuario: original } = form
    try {
      if (modo === 'nuevo') {
        const email = form.email.trim()
        const creado = await crearUsuario({
          email, nombre: limpiar(form.nombre), sectorId: Number(form.sectorId), rol: form.rol, passwordInicial: form.clave,
        })
        setNuevos((previos) => [...previos, creado.id])
        setCredenciales({ titulo: `Listo: ${nombreDePila(creado.nombre)} ya puede entrar`, email: creado.email, clave: form.clave })
        setForm(abierto(FORM_NUEVO))
        setDestacado(creado.id)
      } else {
        const editado = await editarUsuario(id, {
          nombre: limpiar(form.nombre), sectorId: Number(form.sectorId), rol: form.rol, activo: form.activo,
        })
        const cambios = []
        if (original.rol !== editado.rol) cambios.push(`rol ${ROLES[original.rol]?.nombre ?? original.rol} → ${ROLES[editado.rol]?.nombre ?? editado.rol}`)
        if (original.sectorId !== editado.sectorId) cambios.push(`sector ${original.sector} → ${editado.sector}`)
        if (original.activo !== editado.activo) cambios.push(editado.activo ? 'reactivado' : 'desactivado')
        if (original.nombre !== editado.nombre) cambios.push('nombre')
        avisar('exito', `${editado.nombre} actualizado`, cambios.join(' · '))
        setEncargados(null)
        setDestacado(editado.id)
        setForm(!editado.activo && !desactivados ? abierto(FORM_NUEVO) : deUsuario({ ...original, ...editado }))
      }
      setIntento((n) => n + 1)
      if (window.matchMedia('(max-width: 1000px)').matches) setFormAbierto(false)
    } catch (falla) {
      if (falla.status === 409) {
        setForm((previo) => ({
          ...previo, guardando: false, errorServidor: { email: 'Ya hay un usuario con ese email.' },
          aviso: { tipo: 'aviso', titulo: 'Ese email ya está en uso', texto: `Ya existe un usuario con ${form.email.trim()}. Buscalo en la lista.`, codigo: `${falla.codigo} · 409` },
        }))
      } else if (falla.status === 422 && falla.codigo === 'ULTIMO_ENCARGADO') {
        setEncargados({ id, cantidad: 1 })
        setForm((previo) => ({
          ...previo, guardando: false,
          aviso: { tipo: 'error', titulo: 'No se puede dejar al sistema sin Encargado', texto: 'Es el único Encargado activo. Primero asigná otro usuario como Encargado, o dá de alta uno nuevo, y después volvé a cambiarlo.', codigo: `${falla.codigo} · 422` },
        }))
      } else {
        setForm((previo) => ({
          ...previo, guardando: false,
          aviso: { tipo: 'error', titulo: 'No se pudo guardar', texto: `${falla.mensaje ?? 'Intentá de nuevo.'} Lo que cargaste sigue acá.`, codigo: falla.codigo },
        }))
      }
    }
  }

  function alRestablecer(clavePuesta) {
    const objetivo = reinicio
    setReinicio(null)
    setCredenciales({ titulo: `Contraseña nueva para ${nombreDePila(objetivo.nombre)}`, email: objetivo.email, clave: clavePuesta })
    setForm((previo) => previo.id === objetivo.id ? { ...previo, usuario: { ...previo.usuario, bloqueado: 0 } } : previo)
    setIntento((n) => n + 1)
  }

  function consecuencias() {
    const u = form.usuario
    const items = []
    if (dejaDeSerEncargado && u.items > 0) items.push(<>Sus <b>{u.items} ítems</b> en cotización vuelven a la Bandeja sin Encargado (las cotizaciones se conservan).</>)
    if (u.rol === 'SUPERVISOR' && form.rol !== 'SUPERVISOR' && u.pasos > 0) items.push(<>Tiene <b>{u.pasos} pasos</b> para decidir como Supervisor: los decide otro Supervisor.</>)
    if (u.activo && !form.activo) items.push('No va a poder entrar. Sus solicitudes abiertas siguen su curso.')
    if (!u.activo && form.activo) items.push('Vuelve a poder entrar con su contraseña de antes.')
    if (String(u.sectorId) !== form.sectorId && form.sectorId) {
      const nuevo = sectores.find((s) => String(s.id) === form.sectorId)?.nombre
      if (nuevo) items.push(<>Pasa de <b>{u.sector}</b> a <b>{nuevo}</b>: sus solicitudes nuevas van con el sector nuevo.</>)
    }
    return items
  }

  function renderLista() {
    if (cargando) {
      return (
        <ul className="filas" aria-busy="true" aria-label="Cargando usuarios">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="fila fila-u" style={{ cursor: 'default' }}>
              <span className="esq" style={{ width: 36, height: 36, borderRadius: '50%' }} />
              <span><span className="esq" style={{ width: 150 }} /><span className="esq" style={{ width: 190, marginTop: 6, height: 10 }} /></span>
              <span className="esq" style={{ width: 90 }} /><span className="esq" style={{ width: 80 }} /><span />
            </li>
          ))}
        </ul>
      )
    }
    if (errorLista) {
      return (
        <div className="estado">
          <div className="estado__icono estado__icono--error"><Icono nombre="error" /></div>
          <h3>No pudimos cargar los usuarios</h3>
          <EstadoPeticion error={errorLista} reintentar={() => setIntento((n) => n + 1)} />
          <span className="codigo">{errorLista.codigo}</span>
        </div>
      )
    }
    if (!visibles.length) {
      return (
        <div className="estado">
          <div className="estado__icono"><Icono nombre="lupa" /></div>
          <h3>{hayFiltros || filas.length ? 'No hay usuarios con esos filtros' : 'Todavía no hay usuarios'}</h3>
          <p>
            {!desactivados && desactivadosOcultos > 0 && `Hay ${desactivadosOcultos} desactivados ocultos en esta página. `}
            {hayFiltros ? 'Probá con otro nombre, rol o sector.' : ''}
          </p>
          {hayFiltros && <div className="acciones"><button className="btn btn--secundario" type="button" onClick={quitarFiltros}>Quitar filtros</button></div>}
        </div>
      )
    }
    return (
      <ul className="filas">
        {visibles.map((fila) => (
          <li key={fila.id} tabIndex={0} data-id={fila.id}
            className={'fila fila-u' + (fila.activo ? '' : ' is-inactivo') + (destacado === fila.id ? ' is-flash' : '')}
            aria-current={form.id === fila.id ? 'true' : undefined}
            aria-label={`${fila.nombre}, ${ROLES[fila.rol]?.nombre ?? fila.rol}, ${fila.sector}${fila.activo ? '' : ', desactivado'}. Editar`}
            onClick={() => elegir(fila)} onKeyDown={(evento) => alTeclearFila(evento, fila)}>
            <span className="avatar-u" aria-hidden="true">{iniciales(fila.nombre)}</span>
            <span style={{ minWidth: 0 }}>
              <span className="fila__nombre">
                <Resaltado texto={fila.nombre} consulta={q} />
                {fila.id === yo.id && <span className="yo">VOS</span>}
                {nuevos.includes(fila.id) && <> <span className="badge badge--nueva">Nuevo</span></>}
              </span>
              <span className="fila__mail"><Resaltado texto={fila.email} consulta={q} /></span>
            </span>
            <span className="fila__sector">{fila.sector}</span>
            <span className="fila__estado">
              <span className={'rol rol--' + fila.rol}>{(ROLES[fila.rol]?.nombre ?? fila.rol).toUpperCase()}</span>
              {!fila.activo
                ? <span className="estado-u estado-u--off">Desactivado</span>
                : fila.bloqueado > 0 && <span className="estado-u estado-u--bloq">Bloqueado {fila.bloqueado} min</span>}
            </span>
            <Icono nombre="chevron" className="chevron" />
          </li>
        ))}
      </ul>
    )
  }

  const items = editando ? consecuencias() : []
  const deshabilitado = form.guardando
  const etiquetaTotal = cargando || errorLista ? '' : `${total} ${total === 1 ? 'usuario' : 'usuarios'}${visibles.length !== filas.length ? ` · ${visibles.length} visibles` : ''}`

  return (
    <main className="contenido-pagina abm-pagina">
      <div className="encabezado">
        <div>
          <h1 ref={titulo} tabIndex={-1}>Usuarios</h1>
          <p className="bajada">Quién entra al sistema y qué puede hacer. Las cuentas las crea un Admin: nadie se registra solo.</p>
        </div>
        <button className="btn btn--primario" type="button" onClick={() => conCambios(abrirNuevo)}>+ Nuevo usuario</button>
      </div>

      <div className="abm">
        <section className="panel" aria-label="Lista de usuarios">
          <div className="lista__barra">
            <div className="buscar">
              <Icono nombre="lupa" />
              <input className="input" type="search" placeholder="Nombre o email" aria-label="Buscar por nombre o email"
                value={buscar} onChange={(evento) => setBuscar(evento.target.value)} />
            </div>
            <select className="select f-sector" aria-label="Sector" value={sectorFiltro}
              onChange={(evento) => setSectorFiltro(evento.target.value)}>
              <option value="">Todos los sectores</option>
              {sectores.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
            <span className="lista__total" aria-live="polite">{etiquetaTotal}</span>
          </div>
          <div className="filtros-lista">
            <div className="chips-rol" role="group" aria-label="Filtrar por rol">
              {[['', 'Todos'], ...CLAVES_ROL.map((r) => [r, ROLES[r].nombre])].map(([valor, texto]) => (
                <button key={valor} type="button" className="chip-filtro" aria-pressed={rol === valor} onClick={() => filtrarRol(valor)}>
                  {texto} {conteos[valor] != null && <span>{conteos[valor]}</span>}
                </button>
              ))}
            </div>
            <label className="check-desact">
              <input type="checkbox" checked={desactivados} onChange={(evento) => setDesactivados(evento.target.checked)} /> Mostrar desactivados
            </label>
          </div>
          {renderLista()}
          {paginas > 1 && !cargando && !errorLista && (
            <nav className="paginacion" aria-label="Paginación">
              <span>Página {pagina + 1} de {paginas}</span>
              <div className="paginas">
                <button type="button" className="btn btn--secundario btn--chico" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</button>
                <button type="button" className="btn btn--secundario btn--chico" disabled={pagina + 1 >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
              </div>
            </nav>
          )}
        </section>

        <section className={'card form-card' + (editando ? ' is-editando' : '') + (formAbierto ? ' is-abierto' : '')}
          aria-labelledby="usuario-form-titulo">
          <form onSubmit={guardar} noValidate onKeyDown={(evento) => {
            if (evento.key === 'Escape') { evento.preventDefault(); cancelar() }
          }}>
            <div className="form__cab">
              <div>
                <span className={'form__modo' + (editando ? ' form__modo--editar' : '')}>
                  {editando ? (form.usuario.activo ? 'EDITANDO' : 'EDITANDO · DESACTIVADO') : 'NUEVO'}
                </span>
                <h2 id="usuario-form-titulo">{editando ? form.usuario.nombre : 'Nuevo usuario'}</h2>
                <p>{editando ? form.usuario.email : 'Cuenta para entrar con email y contraseña.'}</p>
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
                <label htmlFor="usuario-nombre">Nombre y apellido</label>
                <input ref={campoNombre} className="input" id="usuario-nombre" maxLength={170} autoComplete="off" placeholder="Ej: Sofía Álvarez"
                  value={form.nombre} disabled={deshabilitado} {...invalido('nombre')}
                  onChange={(evento) => parchar({ nombre: evento.target.value }, 'nombre')} />
                {mostrar('nombre') && <div className="campo__pie">{error('nombre')}</div>}
              </div>
              <div className="campo">
                <label htmlFor="usuario-email">Email</label>
                {editando ? (
                  <>
                    <input className="input input--ro" id="usuario-email" value={form.usuario.email} readOnly aria-describedby="usuario-email-ayuda" />
                    <span className="campo__ayuda" id="usuario-email-ayuda">El email no se cambia: es con lo que entra. Si cambió, creá otro usuario y desactivá este.</span>
                  </>
                ) : (
                  <>
                    <input className="input" id="usuario-email" type="email" inputMode="email" autoComplete="off" placeholder="nombre@empresa.com"
                      value={form.email} disabled={deshabilitado} {...invalido('email')}
                      onChange={(evento) => parchar({ email: evento.target.value }, 'email')} />
                    <div className="campo__pie">{error('email') || <span className="campo__ayuda">Con este email entra al sistema.</span>}</div>
                  </>
                )}
              </div>
              <div className="campo">
                <label htmlFor="usuario-sector">Sector</label>
                {catalogo?.error ? (
                  <EstadoPeticion error={catalogo.error} reintentar={() => { setCatalogo(null); setIntentoSectores((n) => n + 1) }} />
                ) : (
                  <select className="select" id="usuario-sector" value={form.sectorId} disabled={deshabilitado || !catalogo} {...invalido('sector')}
                    onChange={(evento) => parchar({ sectorId: evento.target.value }, 'sector')}>
                    <option value="">{catalogo ? 'Elegí el sector…' : 'Cargando sectores…'}</option>
                    {sectores.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                  </select>
                )}
                <div className="campo__pie">{error('sector') || <span className="campo__ayuda">¿Falta uno? Crealo en <Link to="/admin/sectores">Sectores</Link>.</span>}</div>
              </div>
              <fieldset className="roles" disabled={esYo || deshabilitado}>
                <legend>Rol</legend>
                {CLAVES_ROL.map((r) => (
                  <label key={r} className="rol-op" style={{ '--c': `var(--${ROLES[r].color})` }}>
                    <input type="radio" name="rol" value={r} checked={form.rol === r} onChange={() => parchar({ rol: r }, 'rol')} />
                    <span className="rol-op__punto" aria-hidden="true" />
                    <span><span className="rol-op__nombre">{ROLES[r].nombre}</span><span className="rol-op__desc">{ROLES[r].descripcion}</span></span>
                  </label>
                ))}
                {esYo && <p className="nota"><Icono nombre="info" /><span>No podés cambiar tu propio rol ni desactivarte: pedíselo a otro Admin.</span></p>}
              </fieldset>
              {editando ? (
                <div className="seccion">
                  <span className="seccion__tit">Acceso</span>
                  <div className="interruptor-fila">
                    <span className="interruptor-fila__txt">
                      {form.activo ? 'Puede entrar' : 'No puede entrar'}
                      <small>{form.activo ? 'Desactivalo si se va de la empresa: no se borra nada.' : 'Sus solicitudes e historial se conservan.'}</small>
                    </span>
                    <label className="interruptor" aria-label="Usuario activo">
                      <input type="checkbox" checked={form.activo} disabled={esYo || deshabilitado} onChange={(evento) => parchar({ activo: evento.target.checked })} />
                      <span className="interruptor__pista" aria-hidden="true" />
                    </label>
                  </div>
                  {errores.rol ? (
                    <div className="consecuencia consecuencia--error" role="alert">
                      <strong>No se puede</strong>{errores.rol} <span className="codigo">ULTIMO_ENCARGADO</span>
                    </div>
                  ) : items.length > 0 && (
                    <div className="consecuencia"><strong>Al guardar</strong><ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                  )}
                  <div className="interruptor-fila">
                    <span className="interruptor-fila__txt">
                      Contraseña
                      {form.usuario.bloqueado > 0
                        ? <small style={{ color: 'var(--aviso)' }}>Bloqueado {form.usuario.bloqueado} min por intentos fallidos. Restablecerla lo destraba.</small>
                        : <small>Si se la olvidó, generale una nueva.</small>}
                    </span>
                    <button className="btn btn--secundario btn--chico" type="button" disabled={deshabilitado}
                      onClick={() => setReinicio(form.usuario)}>Restablecer</button>
                  </div>
                </div>
              ) : (
                <div className="campo">
                  <label htmlFor="usuario-clave">Contraseña inicial</label>
                  <div className="clave-fila">
                    <input className="input" id="usuario-clave" autoComplete="new-password" placeholder="Entre 8 y 72 caracteres"
                      value={form.clave} disabled={deshabilitado} {...invalido('clave')}
                      onChange={(evento) => parchar({ clave: evento.target.value }, 'clave')} />
                    <button className="btn btn--secundario" type="button" disabled={deshabilitado}
                      onClick={() => parchar({ clave: generarClave() }, 'clave')}>Generar</button>
                  </div>
                  <div className="fuerza" data-n={fuerza(form.clave)} aria-hidden="true"><i /><i /><i /></div>
                  <div className="campo__pie">{error('clave') || <span className="campo__ayuda">Al crear te mostramos los datos para pasárselos.</span>}</div>
                </div>
              )}
            </div>
            <div className="form__pie">
              {(editando || sucio) && <button className="btn btn--fantasma" type="button" onClick={cancelar}>{editando ? 'Cancelar' : 'Limpiar'}</button>}
              {sucio && editando && <span className="sin-guardar">Sin guardar</span>}
              <button className="btn btn--primario" type="submit" disabled={form.guardando || (editando && Boolean(errores.rol))} aria-busy={form.guardando || undefined}>
                {form.guardando ? <><span className="girador" />Guardando…</> : editando ? 'Guardar cambios' : 'Crear usuario'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <DialogoModal abierto={descartar !== null} onCerrar={() => setDescartar(null)} titulo="¿Descartar los cambios?"
        pie={<>
          <button type="button" className="btn btn--fantasma" onClick={() => setDescartar(null)}>Seguir editando</button>
          <button type="button" className="btn btn--primario" onClick={() => { const pendiente = descartar; setDescartar(null); pendiente?.accion() }}>Descartar</button>
        </>}>
        <p>{descartar?.texto}</p>
      </DialogoModal>
      {reinicio && <DialogoClave usuario={reinicio} onCerrar={() => setReinicio(null)} onListo={alRestablecer} />}
      {credenciales && <DialogoCredenciales datos={credenciales} onCerrar={() => setCredenciales(null)} />}
      <Avisos avisos={avisos} quitar={quitar} />
    </main>
  )
}
