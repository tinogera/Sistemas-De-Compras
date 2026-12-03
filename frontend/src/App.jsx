import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { obtenerAprobacion } from './api/aprobaciones.js'
import { obtenerGestionItem } from './api/compras.js'
import { obtenerOrden } from './api/ordenes.js'
import { obtenerSolicitud } from './api/solicitudes.js'
import { accesos } from './auth/accesos.js'
import RutaProtegida from './auth/RutaProtegida.jsx'
import DetallePendiente from './components/DetallePendiente.jsx'
import Layout from './components/Layout.jsx'
import PaginaEstado from './components/PaginaEstado.jsx'
import { useSession } from './features/auth/useSession.js'
import Inicio from './pages/Inicio.jsx'
import Login from './pages/Login.jsx'

function SinPermiso() {
  const { state } = useLocation()
  return <PaginaEstado tipo={403} estado={state} texto={state?.texto} />
}

const catalogo = [
  { ruta: '/catalogo/categorias', titulo: 'Categorías' },
  { ruta: '/catalogo/proveedores', titulo: 'Proveedores' },
]

const rutasPendientes = [
  [accesos.solicitudes], [accesos.nueva],
  [accesos.solicitudes, '/solicitudes/:id', 'Detalle de la solicitud', obtenerSolicitud],
  [accesos.aprobaciones],
  [accesos.aprobaciones, '/aprobaciones/items/:itemId', 'Detalle de aprobación', obtenerAprobacion],
  [accesos.bandeja],
  [accesos.bandeja, '/bandeja/:itemId', 'Gestión del ítem', obtenerGestionItem],
  [accesos.ordenes],
  [accesos.ordenes, '/ordenes/:id', 'Detalle de la orden', obtenerOrden],
  [accesos.catalogo, '/catalogo/proveedores', 'Proveedores'],
  [accesos.catalogo, '/catalogo/categorias', 'Categorías'],
  [accesos.usuarios], [accesos.sectores], [accesos.reglas], [accesos.reportes],
]

export default function App() {
  const sesion = useSession()

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/inicio" replace />} />
        <Route path="/login" element={<Login sesion={sesion} />} />
        <Route element={<RutaProtegida sesion={sesion} />}>
          <Route element={sesion.usuario && <Layout key={sesion.usuario.id} usuario={sesion.usuario} salir={sesion.salir} />}>
            <Route path="/inicio" element={<Inicio />} />
            {rutasPendientes.map(([acceso, ruta = acceso.ruta, titulo = acceso.titulo, cargar]) => {
              const enlaces = acceso === accesos.catalogo ? catalogo.filter((pagina) => pagina.ruta !== ruta) : []
              const pantalla = cargar
                ? <DetallePendiente key={ruta} cargar={cargar} titulo={titulo} />
                : <PaginaEstado tipo="obra" seccion={titulo} enlaces={enlaces} />
              return (
                <Route key={ruta} path={ruta} element={
                  <RutaProtegida sesion={sesion} roles={acceso.roles} seccion={titulo}>{pantalla}</RutaProtegida>
                } />
              )
            })}
            <Route path="/sin-permiso" element={<SinPermiso />} />
            {sesion.usuario && <Route path="*" element={<PaginaEstado tipo={404} />} />}
          </Route>
        </Route>
        <Route path="*" element={sesion.restaurando ? <RutaProtegida sesion={sesion} /> : <PaginaEstado tipo={404} />} />
      </Routes>
    </BrowserRouter>
  )
}
