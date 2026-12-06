const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'full' })

export function fechaDelDia(fecha) {
  return formatoFecha.format(fecha)
}

export function saludoDelDia(fecha) {
  const hora = fecha.getHours()
  if (hora < 12) return 'Buen día.'
  if (hora < 19) return 'Buenas tardes.'
  return 'Buenas noches.'
}

export function iniciales(nombre) {
  return nombre.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase()
}
