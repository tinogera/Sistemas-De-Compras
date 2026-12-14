const DIACRITICOS = /[̀-ͯ]/g

function sinMarcas(texto) {
  return texto.normalize('NFD').replace(DIACRITICOS, '').toLocaleLowerCase('es')
}

/** Compara textos ignorando mayúsculas y tildes (NFD + sin diacríticos). */
export function normalizar(texto) {
  return sinMarcas(texto.trim())
}

export function limpiar(texto) {
  return texto.trim().replace(/\s+/g, ' ')
}

/** Parte `texto` en [antes, coincidencia, después] según `consulta`, ignorando mayúsculas y tildes. */
export function partirCoincidencia(texto, consulta) {
  const buscada = normalizar(consulta ?? '')
  if (!buscada) return [texto]
  let normalizado = ''
  const origen = []
  for (let i = 0; i < texto.length; i++) {
    const trozo = sinMarcas(texto[i])
    for (let j = 0; j < trozo.length; j++) origen.push(i)
    normalizado += trozo
  }
  const inicio = normalizado.indexOf(buscada)
  if (inicio < 0) return [texto]
  const desde = origen[inicio]
  const hasta = origen[inicio + buscada.length - 1] + 1
  return [texto.slice(0, desde), texto.slice(desde, hasta), texto.slice(hasta)]
}
