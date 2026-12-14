import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { accesos, accesosDelRol, titulosRol } from '../auth/accesos.js'
import { iniciales } from '../utils/formato.js'
import { useAuth } from '../auth/useAuth.js'
import TiempoRealProvider from '../tiempoReal/TiempoRealProvider.jsx'
import { useRecargaEnVivo } from '../tiempoReal/useTiempoReal.js'
import { useResumenInicio } from './useResumenInicio.js'
import './Layout.css'

function Menu({ entradas, apertura, contadores, cerrar, pathname }) {
  return (
    <nav id="menu-principal" className={'menu-principal' + (apertura ? ' abierto' : '')} aria-label="Navegación principal">
      {entradas.map(({ ruta, titulo, icono, contador }) => (
        <NavLink key={ruta} to={ruta} end={ruta === '/solicitudes'} onClick={cerrar}
          className={({ isActive }) => isActive || (ruta === accesos.catalogo.ruta && pathname.startsWith('/catalogo/')) ? 'activo' : undefined}>
          {ruta === '/inicio' && <span className="icono-inicio" aria-hidden="true">{icono}</span>}
          {titulo}
          {contadores[contador] > 0 && <span className={contador === 'categorias' ? 'contador contador--aviso' : 'contador'}>{contadores[contador]}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

// La conexión de tiempo real vive mientras haya sesión: Layout solo se monta con usuario y se remonta al cambiar.
export default function Layout() {
  return <TiempoRealProvider><Pantalla /></TiempoRealProvider>
}

function Pantalla() {
  const { usuario, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuEnRuta, setMenuEnRuta] = useState(null)
  const menuAbierto = menuEnRuta === pathname
  const resumen = useResumenInicio(usuario.rol, pathname === '/inicio' || pathname.startsWith('/catalogo'))
  const navegacion = accesosDelRol(usuario.rol, resumen.esAprobador)
  // Los contadores del menú suben solos cuando entra algo nuevo.
  useRecargaEnVivo(() => true, () => resumen.actualizar(), 1000)

  return (
    <>
      <header className="nav" onKeyDown={(evento) => {
        if (evento.key === 'Escape') setMenuEnRuta(null)
      }}>
        <div className="nav-interior">
          <Link className="logo" to="/inicio" onClick={() => setMenuEnRuta(null)}><span aria-hidden="true" />Compras</Link>
          <button className="secundaria menu-toggle" type="button" aria-label="Menú"
            aria-expanded={menuAbierto} aria-controls="menu-principal"
            onClick={() => setMenuEnRuta(menuAbierto ? null : pathname)}>☰</button>
          <Menu entradas={[accesos.inicio, ...navegacion.menu]} apertura={menuAbierto}
            contadores={resumen.contadores} pathname={pathname} cerrar={() => setMenuEnRuta(null)} />
          <div className="cuenta">
            <span className="avatar" aria-hidden="true">{iniciales(usuario.nombre)}</span>
            <span className="cuenta-texto">
              <strong>{usuario.nombre}</strong>
              <small>{[titulosRol[usuario.rol] ?? usuario.rol, usuario.sectorNombre].filter(Boolean).join(' · ')}</small>
            </span>
            <button className="secundaria" type="button" onClick={logout}>Salir</button>
          </div>
        </div>
      </header>
      <Outlet context={{ usuario, navegacion, resumen }} />
    </>
  )
}
