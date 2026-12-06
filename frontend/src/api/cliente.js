import { leerToken, vencerSesion } from '../auth/token.js'

export class ApiError extends Error {
  constructor(status, codigo, mensaje, campos) {
    super(mensaje)
    this.name = 'ApiError'
    this.status = status
    this.codigo = codigo
    this.mensaje = mensaje
    this.campos = campos
  }
}

function armarUrl(ruta, params) {
  const consulta = new URLSearchParams()
  for (const [clave, valor] of Object.entries(params ?? {})) {
    for (const entrada of Array.isArray(valor) ? valor : [valor]) {
      if (entrada != null) consulta.append(clave, entrada)
    }
  }
  const query = consulta.toString()
  return '/api/v1' + ruta + (query ? '?' + query : '')
}

async function solicitar(ruta, {
  method = 'GET', body, params, headers, autenticado = true, token, signal,
} = {}, descargar = false) {
  const tokenActual = autenticado ? (token ?? leerToken()) : null
  const encabezados = new Headers(headers)
  if (tokenActual) encabezados.set('Authorization', 'Bearer ' + tokenActual)
  if (body !== undefined && !(body instanceof FormData)) {
    encabezados.set('Content-Type', 'application/json')
    body = JSON.stringify(body)
  }

  let respuesta
  try {
    const timeout = AbortSignal.timeout(12000)
    respuesta = await fetch(armarUrl(ruta, params), {
      method, body, headers: encabezados, signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (respuesta.status === 401 && autenticado && token === undefined) vencerSesion(tokenActual)

    if (respuesta.ok && descargar) return await respuesta.blob()
    if (respuesta.status === 204) return undefined

    const texto = await respuesta.text()
    const esJson = respuesta.headers.get('content-type')?.includes('json')
    const datos = texto && esJson ? JSON.parse(texto) : undefined
    if (!respuesta.ok) {
      throw new ApiError(
        respuesta.status, datos?.codigo ?? 'HTTP_' + respuesta.status,
        datos?.mensaje ?? 'El servidor no pudo completar la solicitud.', datos?.campos,
      )
    }
    if (texto && !esJson) {
      throw new ApiError(respuesta.status, 'RESPUESTA_INVALIDA', 'El servidor devolvió una respuesta inesperada.')
    }
    return datos
  } catch (error) {
    if (error instanceof ApiError || signal?.aborted) throw error
    if (error instanceof SyntaxError && respuesta) {
      throw new ApiError(respuesta.status, 'RESPUESTA_INVALIDA', 'El servidor devolvió una respuesta inesperada.')
    }
    throw new ApiError(0, 'ERROR_RED', 'No se pudo conectar con Compras. Volvé a intentar.')
  }
}

export function api(ruta, opciones) {
  return solicitar(ruta, opciones)
}

export function apiArchivo(ruta, opciones = {}) {
  const method = opciones.method ?? (opciones.body instanceof FormData ? 'POST' : 'GET')
  return solicitar(ruta, { ...opciones, method }, method === 'GET')
}
