export const MAX_BYTES_ADJUNTO = 10 * 1024 * 1024

export const ACCEPT_ADJUNTO = 'application/pdf,image/png,image/jpeg'

const MIMES_PERMITIDOS = ACCEPT_ADJUNTO.split(',')
const EXTENSION_PERMITIDA = /\.(pdf|jpe?g|png)$/i

export function adjunto(archivo) {
  const datos = new FormData()
  datos.append('archivo', archivo)
  return datos
}

export function formatearTamanoAdjunto(bytes) {
  if (bytes == null || Number.isNaN(Number(bytes))) return ''
  const valor = Number(bytes)
  if (valor < 1048576) return `${Math.round(valor / 1024).toLocaleString('es-AR')} KB`
  return `${(valor / 1048576).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`
}

export function validarArchivoAdjunto(file) {
  const formatoValido = MIMES_PERMITIDOS.includes(file.type) || EXTENSION_PERMITIDA.test(file.name ?? '')
  if (!formatoValido) return 'Formato no permitido. Usá PDF, JPG o PNG.'
  if (file.size > MAX_BYTES_ADJUNTO) {
    return `Pesa ${formatearTamanoAdjunto(file.size)}. El máximo es 10 MB.`
  }
  return null
}

export function obtenerTipoAdjunto(nombre = '', contentType = '') {
  const archivo = String(nombre ?? '').toLowerCase()
  const mime = String(contentType ?? '').toLowerCase()
  if (mime.includes('pdf') || archivo.endsWith('.pdf')) return 'pdf'
  if (mime.startsWith('image/') || /\.(jpe?g|png)$/.test(archivo)) return 'img'
  return 'otro'
}

export function obtenerEtiquetaExt(nombre = '', contentType = '') {
  const extension = /\.([a-z0-9]+)$/i.exec(String(nombre ?? ''))?.[1]
  const subtipo = String(contentType ?? '').split(';')[0].split('/')[1]
  const etiqueta = (extension ?? subtipo ?? 'DOC').toUpperCase()
  return etiqueta === 'JPEG' ? 'JPG' : etiqueta.slice(0, 4)
}

// Solo estos tipos se muestran en una pestaña: un blob: hereda el origen de la app,
// así que cualquier otro contenido (por ejemplo HTML) se descarga en lugar de abrirse.
const TIPOS_VISUALIZABLES = ACCEPT_ADJUNTO.split(',')

/**
 * Abre (PDF, JPG, PNG) o descarga un adjunto con Authorization, vía blob.
 * `descargar(adjuntoId)` devuelve el Blob (p. ej. descargarAdjuntoItem); se recibe por parámetro
 * para que este módulo no importe los de api/ (que a su vez importan `adjunto`).
 */
export async function abrirAdjuntoBlob({
                                         descargar, adjuntoId, archivoLocal = null, nombre = 'archivo',
                                       }) {
  // La pestaña se abre antes del await para que el navegador la asocie al clic.
  // No se usa 'noopener' en window.open porque con él siempre devuelve null.
  const ventana = window.open('', '_blank')
  if (ventana) ventana.opener = null

  try {
    const blob = archivoLocal ?? await descargar(adjuntoId)
    const url = URL.createObjectURL(blob)

    if (ventana && !ventana.closed && TIPOS_VISUALIZABLES.includes(blob.type.split(';')[0])) {
      ventana.location.replace(url)
    } else {
      ventana?.close()
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = nombre
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
    }

    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    ventana?.close()
    throw error
  }
}