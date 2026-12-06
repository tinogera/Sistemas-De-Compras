import { Navigate, Outlet, useLocation } from 'react-router'
import { titulosRol } from './accesos.js'
import { useAuth } from './useAuth.js'

export default function RutaProtegida({ roles, seccion, children }) {
  const { pathname } = useLocation()
  const { usuario, restaurando, avisoSesion } = useAuth()

  if (restaurando) {
    return <main className="contenido-pagina"><p role="status">Comprobando tu sesión…</p></main>
  }
  if (!usuario) {
    return <Navigate replace to={avisoSesion?.expirada ? '/login?expirada=1' : '/login'} />
  }
  if (roles && !roles.includes(usuario.rol)) {
    const permitidos = roles.map((rol) => titulosRol[rol]).join(' y ')
    return <Navigate replace to="/sin-permiso" state={{ ruta: pathname, texto: seccion + ' requiere el rol de ' + permitidos + '.' }} />
  }
  return children ?? <Outlet />
}
