import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { obtenerAprobacion } from './api/aprobaciones.js'
import { obtenerGestionItem } from './api/compras.js'
import { obtenerOrden } from './api/ordenes.js'
import { accesos } from './auth/accesos.js'
import RutaProtegida from './auth/RutaProtegida.jsx'
import DetallePendiente from './components/DetallePendiente.jsx'
import Layout from './components/Layout.jsx'
import PaginaEstado from './components/PaginaEstado.jsx'
import { useAuth } from './auth/useAuth.js'
import Inicio from './pages/Inicio.jsx'
import Login from './pages/Login.jsx'
import DetalleSolicitud from './pages/solicitante/DetalleSolicitud.jsx'
import MisSolicitudes from './pages/solicitante/MisSolicitudes.jsx'
import NuevaSolicitud from './pages/solicitante/NuevaSolicitud.jsx'

function SinPermiso() {
  const { state } = useLocation()
  return <PaginaEstado tipo={403} estado={state} texto={state?.texto} />
}

const catalogo = [
  { ruta: '/catalogo/categorias', titulo: 'Categorías' },
  { ruta: '/catalogo/proveedores', titulo: 'Proveedores' },
]

const rutasPendientes = [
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
  const { usuario, restaurando } = useAuth()

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/inicio" replace />} />
        <Route path="/login" element={<Login />} />
        <Route element={<RutaProtegida />}>
          <Route element={usuario && <Layout key={usuario.id} />}>
            <Route path="/inicio" element={<Inicio />} />
            <Route path="/solicitudes" element={<MisSolicitudes />} />
            <Route path="/solicitudes/nueva" element={<NuevaSolicitud />} />
            <Route path="/solicitudes/:id" element={<DetalleSolicitud />} />
            {rutasPendientes.map(([acceso, ruta = acceso.ruta, titulo = acceso.titulo, cargar]) => {
              const enlaces = acceso === accesos.catalogo ? catalogo.filter((pagina) => pagina.ruta !== ruta) : []
              const pantalla = cargar
                ? <DetallePendiente key={ruta} cargar={cargar} titulo={titulo} />
                : <PaginaEstado tipo="obra" seccion={titulo} enlaces={enlaces} />
              return (
                <Route key={ruta} path={ruta} element={
                  <RutaProtegida roles={acceso.roles} seccion={titulo}>{pantalla}</RutaProtegida>
                } />
              )
            })}
            <Route path="/sin-permiso" element={<SinPermiso />} />
            {usuario && <Route path="*" element={<PaginaEstado tipo={404} />} />}
          </Route>
        </Route>
        <Route path="*" element={restaurando ? <RutaProtegida /> : <PaginaEstado tipo={404} />} />
      </Routes>
    </BrowserRouter>
  )
}
