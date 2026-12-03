import { useEffect, useState } from 'react'
import { identificar, iniciarSesion } from '../api/auth.js'
import { AuthContext } from './useAuth.js'
import { CLAVE_TOKEN, guardarToken, leerToken, quitarToken, quitarTokenAnterior, SESION_VENCIDA } from './token.js'

const AVISO_VENCIMIENTO = { texto: 'Tu sesión venció. Volvé a ingresar.', tipo: 'conexion', expirada: true }
const AVISO_RESTAURACION = { texto: 'No se pudo verificar tu sesión. Volvé a ingresar.', tipo: 'conexion' }

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(leerToken)
  const [identidad, setIdentidad] = useState(null)
  const [avisoSesion, setAvisoSesion] = useState(null)
  const usuario = identidad?.token === token ? identidad.usuario : null
  const restaurando = Boolean(token && !usuario)

  useEffect(() => {
    function alVencer(evento) {
      evento.preventDefault()
      setToken(null)
      setIdentidad(null)
      setAvisoSesion(AVISO_VENCIMIENTO)
    }

    function alCambiarAlmacenamiento(evento) {
      if (evento.storageArea !== localStorage || (evento.key !== CLAVE_TOKEN && evento.key !== null)) return
      quitarTokenAnterior()
      const nuevoToken = leerToken()
      setIdentidad((actual) => actual?.token === nuevoToken ? actual : null)
      setToken(nuevoToken)
      setAvisoSesion(null)
    }

    window.addEventListener(SESION_VENCIDA, alVencer)
    window.addEventListener('storage', alCambiarAlmacenamiento)
    return () => {
      window.removeEventListener(SESION_VENCIDA, alVencer)
      window.removeEventListener('storage', alCambiarAlmacenamiento)
    }
  }, [])

  useEffect(() => {
    if (!restaurando) return
    const solicitud = new AbortController()
    identificar(token, solicitud.signal).then((datos) => {
      if (solicitud.signal.aborted || leerToken() !== token) return
      guardarToken(token)
      setIdentidad({ token, usuario: datos })
    }).catch((error) => {
      if (solicitud.signal.aborted || leerToken() !== token) return
      quitarToken()
      setToken(null)
      setIdentidad(null)
      setAvisoSesion(error.status === 401 || error.status === 403 ? AVISO_VENCIMIENTO : AVISO_RESTAURACION)
    })
    return () => solicitud.abort()
  }, [token, restaurando])

  async function login(email, password) {
    const { token: nuevoToken } = await iniciarSesion(email, password)
    const datos = await identificar(nuevoToken)
    guardarToken(nuevoToken)
    setToken(nuevoToken)
    setIdentidad({ token: nuevoToken, usuario: datos })
    setAvisoSesion(null)
  }

  function logout() {
    quitarToken()
    setToken(null)
    setIdentidad(null)
    setAvisoSesion(null)
  }

  return (
    <AuthContext value={{ usuario, restaurando, avisoSesion, login, logout }}>
      {children}
    </AuthContext>
  )
}
