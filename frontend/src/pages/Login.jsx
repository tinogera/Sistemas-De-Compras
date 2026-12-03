import { useEffect } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import LoginPage from './login/LoginPage.jsx'
import EstadoPeticion from '../components/EstadoPeticion.jsx'

const AVISO_VENCIMIENTO = { texto: 'Tu sesión venció. Volvé a ingresar.', tipo: 'conexion' }

export default function Login({ sesion }) {
  const [params] = useSearchParams()
  const expirada = params.has('expirada') || sesion.expirada

  useEffect(() => {
    if (!sesion.usuario) document.title = 'Ingresar · Compras'
  }, [sesion.usuario])

  if (sesion.usuario) return <Navigate to="/inicio" replace />
  return (
    <>
      <header className="nav">
        <div className="nav-interior"><span className="logo"><span aria-hidden="true" />Compras</span></div>
      </header>
      {sesion.restaurando ? (
        <main className="contenido-pagina">
          {sesion.errorSesion ? (
            <>
              <EstadoPeticion error={sesion.errorSesion} reintentar={sesion.reintentar} />
              <button type="button" className="secundaria" onClick={sesion.salir}>Salir</button>
            </>
          ) : <p role="status">Comprobando tu sesión…</p>}
        </main>
      ) : <LoginPage key={expirada} avisoInicial={expirada ? AVISO_VENCIMIENTO : null} alIngresar={sesion.ingresar} />}
    </>
  )
}
