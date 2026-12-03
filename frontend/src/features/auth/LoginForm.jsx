import { useRef, useState } from 'react'
import { ApiError } from '../../api/cliente.js'
import { useAuth } from '../../auth/useAuth.js'
import './LoginForm.css'

export default function LoginForm({ avisoInicial }) {
  const { login } = useAuth()
  const [aviso, setAviso] = useState(avisoInicial)
  const [errores, setErrores] = useState({})
  const [visible, setVisible] = useState(false)
  const [mayus, setMayus] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const emailRef = useRef(null)
  const claveRef = useRef(null)

  async function ingresar(evento) {
    evento.preventDefault()
    if (enviando) return

    const email = emailRef.current
    const clave = claveRef.current
    const erroresCampo = {}
    if (!email.value) {
      erroresCampo.email = 'Ingresá tu email.'
    } else if (!email.validity.valid || !email.value.split('@')[1]?.includes('.')) {
      erroresCampo.email = 'Ingresá un email válido.'
    }
    if (!clave.value.trim()) erroresCampo.clave = 'Ingresá tu contraseña.'

    setAviso(null)
    setErrores(erroresCampo)
    if (erroresCampo.email || erroresCampo.clave) {
      const campo = erroresCampo.email ? email : clave
      campo.focus()
      return
    }

    setEnviando(true)
    let enfocarClave = false
    try {
      await login(email.value.trim(), clave.value)
    } catch (error) {
      if (error instanceof ApiError) {
        setAviso({ texto: error.mensaje, tipo: error.codigo === 'ERROR_RED' ? 'conexion' : 'error' })
        if (error.codigo === 'CREDENCIALES_INVALIDAS') {
          clave.value = ''
          enfocarClave = true
        }
      } else {
        setAviso({ texto: 'No se pudo conectar con Compras. Volvé a intentar.', tipo: 'conexion' })
      }
    } finally {
      setEnviando(false)
      if (enfocarClave) requestAnimationFrame(() => claveRef.current?.focus())
    }
  }

  const detectarMayus = (evento) => setMayus(evento.getModifierState('CapsLock'))

  return (
    <>
      {aviso && <p className={'aviso ' + aviso.tipo} role="alert">{aviso.texto}</p>}
      <form className="login-form" noValidate onSubmit={ingresar} aria-busy={enviando}>
        <div className="campo">
          <label htmlFor="email">Email</label>
          <input ref={emailRef} id="email" name="email" type="email" autoComplete="username"
            placeholder="nombre@empresa.com" required disabled={enviando}
            aria-invalid={Boolean(errores.email)} aria-describedby={errores.email ? 'email-error' : undefined} />
          {errores.email && <p className="error-campo" id="email-error">{errores.email}</p>}
        </div>
        <div className="campo">
          <label htmlFor="clave">Contraseña</label>
          <div className="clave">
            <input ref={claveRef} id="clave" name="password" type={visible ? 'text' : 'password'}
              autoComplete="current-password" required disabled={enviando}
              onKeyDown={detectarMayus} onKeyUp={detectarMayus} onBlur={() => setMayus(false)}
              aria-invalid={Boolean(errores.clave)} aria-describedby="clave-ayuda" />
            <button className="mostrar" type="button" aria-controls="clave" disabled={enviando}
              onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Mostrar'}</button>
          </div>
          <div className="clave-ayuda" id="clave-ayuda">
            {errores.clave && <p className="error-campo">{errores.clave}</p>}
            {mayus && <p className="mayus">Tenés activado Bloq Mayús.</p>}
          </div>
        </div>
        <button className="accion" type="submit" disabled={enviando}>
          {enviando && <span className="spinner" aria-hidden="true" />}
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </>
  )
}
