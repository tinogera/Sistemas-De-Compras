import { useEffect, useState } from 'react'
import { identificar, iniciarSesion } from '../../api/auth.js'
import { guardarToken, leerToken, quitarToken, SESION_VENCIDA } from '../../auth/token.js'

export function useSession() {
  const [usuario, setUsuario] = useState(null)
  const [restaurando, setRestaurando] = useState(() => Boolean(leerToken()))
  const [errorSesion, setErrorSesion] = useState(null)
  const [expirada, setExpirada] = useState(false)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    function alVencer(evento) {
      evento.preventDefault()
      setUsuario(null)
      setRestaurando(false)
      setErrorSesion(null)
      setExpirada(true)
    }
    window.addEventListener(SESION_VENCIDA, alVencer)
    return () => window.removeEventListener(SESION_VENCIDA, alVencer)
  }, [])

  useEffect(() => {
    if (!leerToken()) return
    let vigente = true
    identificar().then((datos) => {
      if (vigente) {
        setUsuario(datos)
        setRestaurando(false)
      }
    }).catch((error) => {
      if (!vigente || error.status === 401) return
      if (error.status === 403) {
        quitarToken()
        setRestaurando(false)
        setExpirada(true)
      } else {
        setErrorSesion(error)
      }
    })
    return () => { vigente = false }
  }, [intento])

  async function ingresar(email, password) {
    const { token } = await iniciarSesion(email, password)
    const datos = await identificar(token)
    guardarToken(token)
    setUsuario(datos)
    setExpirada(false)
  }

  function salir() {
    quitarToken()
    setUsuario(null)
    setRestaurando(false)
    setErrorSesion(null)
    setExpirada(false)
  }

  function reintentar() {
    setErrorSesion(null)
    setIntento((actual) => actual + 1)
  }

  return { usuario, restaurando, errorSesion, expirada, ingresar, salir, reintentar }
}
