export const ESTADOS = {
  // Ítems
  PENDIENTE: { clase: 'pendiente', etiqueta: 'Pendiente', icono: 'circulo' },
  EN_COTIZACION: { clase: 'gestion', etiqueta: 'En gestión', icono: 'reloj' },
  COMPRADO: { clase: 'comprado', etiqueta: 'Comprado', icono: 'check' },
  RECHAZADO: { clase: 'rechazado', etiqueta: 'Rechazado', icono: 'cruz' },
  CANCELADO: { clase: 'cancelado', etiqueta: 'Cancelado', icono: 'barra' },

  // Solicitudes
  EN_REVISION: { clase: 'revision', etiqueta: 'En revisión', icono: 'reloj' },
  LISTA: { clase: 'lista', etiqueta: 'Lista', icono: 'checks' },
  CERRADA: { clase: 'cerrada', etiqueta: 'Cerrada', icono: 'candado' },
  CANCELADA: { clase: 'cancelada', etiqueta: 'Cancelada', icono: 'barra' },

  // Cadenas de aprobación
  CADENA_EN_CURSO: { clase: 'curso', etiqueta: 'En curso', icono: 'flecha' },
  CADENA_APROBADA: { clase: 'aprobada', etiqueta: 'Aprobada', icono: 'check' },
  CADENA_RECHAZADA: { clase: 'rechazada', etiqueta: 'Rechazada', icono: 'cruz' },
  CADENA_CANCELADA: { clase: 'cancelada', etiqueta: 'Cancelada', icono: 'barra' },

  // Pasos de aprobación
  P_ACTIVO: { clase: 'activo', etiqueta: 'Le toca', icono: 'punto' },
  P_ESPERA: { clase: 'espera', etiqueta: 'Aún no le toca', icono: 'espera' },
  P_APROBADO: { clase: 'aprobado', etiqueta: 'Aprobado', icono: 'check' },
  P_RECHAZADO: { clase: 'rechazado', etiqueta: 'Rechazado', icono: 'cruz' },
  P_OMITIDO: { clase: 'omitido', etiqueta: 'Omitido', icono: 'saltar' },
  P_CANCELADO: { clase: 'cancelado', etiqueta: 'Cancelado', icono: 'barra' },
}

function normalizar(codigo) {
  return String(codigo ?? '').trim().toUpperCase()
}

export function obtenerEstado(codigo) {
  return ESTADOS[normalizar(codigo)]
    ?? { clase: 'pendiente', etiqueta: String(codigo ?? '—'), icono: 'circulo' }
}

export function etiquetaEstado(codigo) {
  if (codigo == null || codigo === '') return '—'
  return ESTADOS[normalizar(codigo)]?.etiqueta ?? String(codigo)
}
