import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import Aprobaciones from './pages/aprobador/Aprobaciones.jsx'
import DetalleAprobacion from './pages/aprobador/DetalleAprobacion.jsx'
import { obtenerOrden } from './api/ordenes.js'
import { accesos } from './auth/accesos.js'
import RutaProtegida from './auth/RutaProtegida.jsx'
import DetallePendiente from './components/DetallePendiente.jsx'
import Layout from './components/Layout.jsx'
import PaginaEstado from './components/PaginaEstado.jsx'
import { useAuth } from './auth/useAuth.js'
import GestionItem from './pages/bandeja/GestionItem.jsx'
import Inicio from './pages/Inicio.jsx'
import Login from './pages/Login.jsx'
import MisSolicitudes from './pages/solicitante/MisSolicitudes.jsx'
import Reportes from './pages/reportes/Reportes.jsx'
import Sectores from './pages/admin/Sectores.jsx'
import Usuarios from './pages/admin/Usuarios.jsx'
import DetalleSolicitud from './solicitudes/DetalleSolicitud.jsx'
import NuevaSolicitud from './solicitudes/NuevaSolicitud.jsx'
import Reglas from './pages/admin/Reglas.jsx'

function SinPermiso() {
    const { state } = useLocation()
    return <PaginaEstado tipo={403} estado={state} texto={state?.texto} />
}

const catalogo = [
    { ruta: '/catalogo/categorias', titulo: 'Categorías' },
    { ruta: '/catalogo/proveedores', titulo: 'Proveedores' },
]

const rutasAdmin = [
    [accesos.usuarios, <Usuarios />],
    [accesos.sectores, <Sectores />],
    [accesos.reglas, <Reglas />],
]

const rutasPendientes = [
    [accesos.bandeja],
    [accesos.ordenes],
    [accesos.ordenes, '/ordenes/:id', 'Detalle de la orden', obtenerOrden],
    [accesos.catalogo, '/catalogo/proveedores', 'Proveedores'],
    [accesos.catalogo, '/catalogo/categorias', 'Categorías'],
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
                        <Route path={accesos.aprobaciones.ruta} element={<Aprobaciones />} />
                        <Route path="/aprobaciones/items/:itemId" element={<DetalleAprobacion />} />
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
                        {rutasAdmin.map(([acceso, pantalla]) => (
                            <Route key={acceso.ruta} path={acceso.ruta} element={
                                <RutaProtegida roles={acceso.roles} seccion={acceso.titulo}>{pantalla}</RutaProtegida>
                            } />
                        ))}
                        <Route path={accesos.solicitudes.ruta} element={
                            <RutaProtegida roles={accesos.solicitudes.roles} seccion={accesos.solicitudes.titulo}><MisSolicitudes /></RutaProtegida>
                        } />
                        <Route path={accesos.nueva.ruta} element={
                            <RutaProtegida roles={accesos.nueva.roles} seccion={accesos.nueva.titulo}><NuevaSolicitud /></RutaProtegida>
                        } />
                        <Route path="/solicitudes/:id" element={
                            <RutaProtegida roles={accesos.solicitudes.roles} seccion="Detalle de la solicitud"><DetalleSolicitud /></RutaProtegida>
                        } />
                        <Route path="/bandeja/:itemId" element={
                            <RutaProtegida roles={accesos.bandeja.roles} seccion="Gestión del ítem"><GestionItem /></RutaProtegida>
                        } />
                        <Route path={accesos.reportes.ruta} element={
                            <RutaProtegida roles={accesos.reportes.roles} seccion={accesos.reportes.titulo}><Reportes /></RutaProtegida>
                        } />
                        <Route path="/sin-permiso" element={<SinPermiso />} />
                        {usuario && <Route path="*" element={<PaginaEstado tipo={404} />} />}
                    </Route>
                </Route>
                <Route path="*" element={restaurando ? <RutaProtegida /> : <PaginaEstado tipo={404} />} />
            </Routes>
        </BrowserRouter>
    )
}
