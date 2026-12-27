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
import Bandeja from './pages/encargado/Bandeja.jsx'
import Categorias from './pages/encargado/Categorias.jsx'
import Ordenes from './pages/encargado/Ordenes.jsx'
import Proveedores from './pages/encargado/Proveedores.jsx'
import Inicio from './pages/Inicio.jsx'
import Landing from './pages/landing/Landing.jsx'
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

const rutasConPantalla = [
    [accesos.bandeja, <Bandeja />],
    [accesos.ordenes, <Ordenes />],
    [accesos.catalogo, <Categorias />, '/catalogo/categorias', 'Categorías'],
    [accesos.catalogo, <Proveedores />, '/catalogo/proveedores', 'Proveedores'],
    [accesos.usuarios, <Usuarios />],
    [accesos.sectores, <Sectores />],
    [accesos.reglas, <Reglas />],
]

const rutasPendientes = [
    [accesos.ordenes, '/ordenes/:id', 'Detalle de la orden', obtenerOrden],
]

export default function App() {
    const { usuario, restaurando } = useAuth()

    return (
        <BrowserRouter>
            <Routes>
                {/* Sin sesión, / es la landing pública; con sesión, el inicio. */}
                <Route path="/" element={
                    restaurando ? <RutaProtegida /> : usuario ? <Navigate to="/inicio" replace /> : <Landing />
                } />
                <Route path="/login" element={<Login />} />
                <Route element={<RutaProtegida />}>
                    <Route element={usuario && <Layout key={usuario.id} />}>
                        <Route path="/inicio" element={<Inicio />} />
                        <Route path={accesos.aprobaciones.ruta} element={<Aprobaciones />} />
                        <Route path="/aprobaciones/items/:itemId" element={<DetalleAprobacion />} />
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
                        {rutasConPantalla.map(([acceso, pantalla, ruta = acceso.ruta, titulo = acceso.titulo]) => (
                            <Route key={ruta} path={ruta} element={
                                <RutaProtegida roles={acceso.roles} seccion={titulo}>{pantalla}</RutaProtegida>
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
