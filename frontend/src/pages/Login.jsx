import { useEffect } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/useAuth.js'
import LoginVista from './login/LoginVista.jsx'

const AVISO_VENCIMIENTO = { texto: 'Tu sesión venció. Volvé a ingresar.', tipo: 'conexion' }

export default function Login() {
  const { usuario, restaurando, avisoSesion } = useAuth()
  const [params] = useSearchParams()
  const aviso = avisoSesion ?? (params.has('expirada') ? AVISO_VENCIMIENTO : null)

  useEffect(() => {
    if (!usuario) document.title = 'Ingresar · Compras'
  }, [usuario])

  if (usuario) return <Navigate to="/inicio" replace />
  return (
    <>
      <header className="nav">
        <div className="nav-interior"><Link className="logo" to="/"><span aria-hidden="true" />Compras</Link></div>
      </header>
      {restaurando ? (
        <main className="contenido-pagina"><p role="status">Comprobando tu sesión…</p></main>
      ) : <LoginVista key={aviso?.texto} avisoInicial={aviso} />}
    </>
  )
}
