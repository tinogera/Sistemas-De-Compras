import { partirCoincidencia } from './texto.js'

export default function Resaltado({ texto, consulta }) {
  const [antes, coincidencia, despues] = partirCoincidencia(texto, consulta)
  if (coincidencia === undefined) return antes
  return <>{antes}<mark>{coincidencia}</mark>{despues}</>
}
