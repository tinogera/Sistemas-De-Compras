import { listarUsuarios } from '../../api/admin.js'

/** Tamaño de página fijo del backend en GET /admin/usuarios. */
export const TAMANIO_PAGINA = 20

export const ROLES = {
  SOLICITANTE: {
    nombre: 'Solicitante', color: 'neutro',
    descripcion: 'Pide compras y sigue sus solicitudes. Si su sector aprueba en una regla, también decide.',
  },
  SUPERVISOR: {
    nombre: 'Supervisor', color: 'curso',
    descripcion: 'Lo de Solicitante + aprueba o rechaza los pasos que piden el rol Supervisor.',
  },
  ENCARGADO: {
    nombre: 'Encargado', color: 'info',
    descripcion: 'Equipo de Compras: toma ítems, cotiza, compra y maneja órdenes, proveedores y reportes.',
  },
  ADMIN: {
    nombre: 'Admin', color: 'exito',
    descripcion: 'Usuarios, sectores y reglas de aprobación. No compra ni aprueba.',
  },
}

export const CLAVES_ROL = Object.keys(ROLES)

export const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'

/** Contraseña aleatoria legible con formato xxxx-xxxx-xxxx (14 caracteres). */
export function generarClave() {
  const azar = crypto.getRandomValues(new Uint32Array(12))
  const letras = Array.from(azar, (n) => ALFABETO[n % ALFABETO.length])
  return [letras.slice(0, 4), letras.slice(4, 8), letras.slice(8)].map((grupo) => grupo.join('')).join('-')
}

/** 0 vacía · 1 corta · 2 aceptable · 3 buena. Solo orienta: el backend exige 8 a 72 caracteres. */
export function fuerza(clave) {
  if (!clave) return 0
  if (clave.length < 8) return 1
  return clave.length >= 12 && /\d/.test(clave) && /[A-Za-z]/.test(clave) ? 3 : 2
}

/** Cuenta los Encargados activos recorriendo las páginas de GET /admin/usuarios?rol=ENCARGADO. */
export async function contarEncargadosActivos(signal) {
  let cantidad = 0
  for (let page = 0; ; page++) {
    const datos = await listarUsuarios({ rol: 'ENCARGADO', page }, { signal })
    const filas = datos.contenido ?? []
    cantidad += filas.filter((fila) => fila.activo).length
    if (!filas.length || (page + 1) * TAMANIO_PAGINA >= (datos.totalElementos ?? 0)) return cantidad
  }
}
