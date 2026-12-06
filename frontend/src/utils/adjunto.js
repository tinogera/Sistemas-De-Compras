export function adjunto(archivo) {
  const datos = new FormData()
  datos.append('archivo', archivo)
  return datos
}
