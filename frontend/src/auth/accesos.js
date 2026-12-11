const COMPRAS = ['ENCARGADO']
const ADMIN = ['ADMIN']

export const accesos = {
  inicio: { ruta: '/inicio', titulo: 'Inicio', icono: '⌂' },
  solicitudes: { ruta: '/solicitudes', titulo: 'Mis solicitudes', icono: '▤' },
  nueva: { ruta: '/solicitudes/nueva', titulo: 'Nueva solicitud', icono: '+' },
  aprobaciones: { ruta: '/aprobaciones', titulo: 'Aprobaciones', icono: '✓' },
  bandeja: { ruta: '/bandeja', titulo: 'Bandeja', icono: '▣', roles: COMPRAS, contador: 'bandeja' },
  ordenes: { ruta: '/ordenes', titulo: 'Órdenes', icono: '▧', roles: COMPRAS, contador: 'ordenes' },
  catalogo: { ruta: '/catalogo/categorias', titulo: 'Catálogo', icono: '▦', roles: COMPRAS, contador: 'categorias' },
  reportes: { ruta: '/reportes', titulo: 'Reportes', icono: '▥', roles: ['ENCARGADO', 'ADMIN'] },
  usuarios: { ruta: '/admin/usuarios', titulo: 'Usuarios', icono: '♙', roles: ADMIN },
  sectores: { ruta: '/admin/sectores', titulo: 'Sectores', icono: '◇', roles: ADMIN },
  reglas: { ruta: '/admin/reglas', titulo: 'Reglas', icono: '≡', roles: ADMIN },
}

export const titulosRol = {
  ADMIN: 'Administrador', ENCARGADO: 'Encargado', SOLICITANTE: 'Solicitante', SUPERVISOR: 'Supervisor',
}

export function accesosDelRol(rol, esAprobador) {
  const pedidos = [accesos.solicitudes, accesos.nueva]
  const aprobaciones = { ...accesos.aprobaciones, contador: 'aprobaciones' }
  const decide = rol === 'SUPERVISOR' || (rol !== 'ADMIN' && esAprobador)

  if (rol === 'ENCARGADO') {
    const compras = [accesos.bandeja, accesos.ordenes, accesos.catalogo, accesos.reportes]
    const propios = decide ? [aprobaciones, ...pedidos] : pedidos
    return { menu: [...compras, ...propios], grupos: [['Compras', compras], ['Tus pedidos', propios]], principal: accesos.bandeja }
  }
  if (rol === 'ADMIN') {
    const admin = [accesos.usuarios, accesos.sectores, accesos.reglas, accesos.reportes]
    return {
      menu: [...admin, accesos.aprobaciones], grupos: [['Administración', [...admin, accesos.aprobaciones]]], principal: accesos.usuarios,
    }
  }

  const menu = decide ? [aprobaciones, ...pedidos] : pedidos
  return { menu, grupos: [['Tus accesos', menu]], principal: decide ? aprobaciones : accesos.nueva }
}
