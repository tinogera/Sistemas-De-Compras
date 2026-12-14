import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { obtenerAprobacion } from './api/aprobaciones.js'
import { obtenerOrden } from './api/ordenes.js'
import { obtenerSolicitud } from './api/solicitudes.js'
import { accesos } from './auth/accesos.js'
import RutaProtegida from './auth/RutaProtegida.jsx'
import DetallePendiente from './components/DetallePendiente.jsx'
import Layout from './components/Layout.jsx'
import PaginaEstado from './components/PaginaEstado.jsx'
import { useAuth } from './auth/useAuth.js'
import Bandeja from './pages/encargado/Bandeja.jsx'
import Categorias from './pages/encargado/Categorias.jsx'
import GestionItem from './pages/encargado/GestionItem.jsx'
import Proveedores from './pages/encargado/Proveedores.jsx'
import Ordenes from './pages/encargado/Ordenes.jsx'

import Inicio from './pages/Inicio.jsx'
import Login from './pages/Login.jsx'

function SinPermiso() {
  const { state } = useLocation()
  return <PaginaEstado tipo={403} estado={state} texto={state?.texto} />
}

const rutasPendientes = [
  [accesos.solicitudes], [accesos.nueva],
  [accesos.solicitudes, '/solicitudes/:id', 'Detalle de la solicitud', obtenerSolicitud],
  [accesos.aprobaciones],
  [accesos.aprobaciones, '/aprobaciones/items/:itemId', 'Detalle de aprobación', obtenerAprobacion],
  [accesos.ordenes],
  [accesos.ordenes, '/ordenes/:id', 'Detalle de la orden', obtenerOrden],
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
            <Route path="/bandeja" element={
              <RutaProtegida roles={accesos.bandeja.roles} seccion="Bandeja"><Bandeja /></RutaProtegida>
            } />
            <Route path="/bandeja/:itemId" element={
              <RutaProtegida roles={accesos.bandeja.roles} seccion="Gestión del ítem"><GestionItem /></RutaProtegida>
            } />
            <Route path="/catalogo/proveedores" element={
              <RutaProtegida roles={accesos.catalogo.roles} seccion="Proveedores"><Proveedores /></RutaProtegida>
            } />
            <Route path="/catalogo/categorias" element={
              <RutaProtegida roles={accesos.catalogo.roles} seccion="Categorías"><Categorias /></RutaProtegida>
            } />
            <Route path="/ordenes" element={
              <RutaProtegida roles={accesos.catalogo.roles} seccion="Órdenes"><Ordenes /></RutaProtegida>
            } /> 
            {rutasPendientes.map(([acceso, ruta = acceso.ruta, titulo = acceso.titulo, cargar]) => {
              const pantalla = cargar
                ? <DetallePendiente key={ruta} cargar={cargar} titulo={titulo} />
                : <PaginaEstado tipo="obra" seccion={titulo} />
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
