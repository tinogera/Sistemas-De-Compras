import { Navigate, Outlet, useLocation } from 'react-router'
import EstadoPeticion from '../components/EstadoPeticion.jsx'
import { titulosRol } from './accesos.js'

export default function RutaProtegida({ sesion, roles, seccion, children }) {
  const { pathname } = useLocation()
  if (sesion.restaurando) {
    return (
      <main className="contenido-pagina">
        {sesion.errorSesion ? (
          <>
            <EstadoPeticion error={sesion.errorSesion} reintentar={sesion.reintentar} />
            <button type="button" className="secundaria" onClick={sesion.salir}>Salir</button>
          </>
        ) : <p role="status">Comprobando tu sesión…</p>}
      </main>
    )
  }
  if (!sesion.usuario) {
    return <Navigate replace to={sesion.expirada ? '/login?expirada=1' : '/login'} />
  }
  if (roles && !roles.includes(sesion.usuario.rol)) {
    const permitidos = roles.map((rol) => titulosRol[rol]).join(' y ')
    return <Navigate replace to="/sin-permiso" state={{ ruta: pathname, texto: seccion + ' requiere el rol de ' + permitidos + '.' }} />
  }
  return children ?? <Outlet />
}
