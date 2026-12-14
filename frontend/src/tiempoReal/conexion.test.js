import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let opciones
vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn((url, o) => {
    opciones = { url, ...o }
    return new Promise(() => {})
  }),
}))
vi.mock('../auth/token.js', () => ({ leerToken: () => 'tk', vencerSesion: vi.fn() }))

const { abrirTiempoReal, esperaDeReconexion, CONSULTA_CADA_MS, RECARGAR } = await import('./conexion.js')
const { vencerSesion } = await import('../auth/token.js')

const respuesta = (status, tipo = 'text/event-stream') => ({ status, ok: status < 300, headers: new Headers({ 'content-type': tipo }) })

describe('conexión de tiempo real', () => {
  let senales, estados, cerrar
  beforeEach(() => {
    vi.useFakeTimers()
    senales = []
    estados = []
    cerrar = abrirTiempoReal({ alSenal: (s) => senales.push(s), alEstado: (e) => estados.push(e) })
  })
  afterEach(() => {
    cerrar()
    vi.useRealTimers()
  })

  it('abre /api/v1/tiempo-real con el token y sin mantenerla con la pestaña oculta', () => {
    expect(opciones.url).toBe('/api/v1/tiempo-real')
    expect(opciones.headers.Authorization).toBe('Bearer tk')
    expect(opciones.openWhenHidden).toBe(false)
  })

  it('pasa cada señal al oyente y queda en vivo', async () => {
    await opciones.onopen(respuesta(200))
    opciones.onmessage({ data: '{"tipo":"PRECIO_ACTUALIZADO","itemId":4021,"solicitudId":1587}' })
    opciones.onmessage({ data: '' })
    opciones.onmessage({ data: 'no es json' })

    expect(estados).toEqual(['conectando', 'en-vivo'])
    expect(senales).toEqual([{ tipo: 'PRECIO_ACTUALIZADO', itemId: 4021, solicitudId: 1587 }])
  })

  it('reconecta con espera creciente hasta 30 s', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(esperaDeReconexion)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000])
    expect(opciones.onerror(new Error('red'))).toBe(1000)
    expect(opciones.onerror(new Error('red'))).toBe(2000)
  })

  it('al reconectar avisa RECARGAR porque pudieron perderse señales', async () => {
    await opciones.onopen(respuesta(200))
    opciones.onerror(new Error('se cortó'))
    await opciones.onopen(respuesta(200))

    expect(senales).toEqual([{ tipo: RECARGAR }])
  })

  it('después de 3 fallos seguidos consulta cada 15 s, y deja de hacerlo al reconectar', async () => {
    opciones.onerror(new Error('proxy'))
    opciones.onerror(new Error('proxy'))
    opciones.onerror(new Error('proxy'))
    expect(estados.at(-1)).toBe('consultando')

    vi.advanceTimersByTime(CONSULTA_CADA_MS * 2)
    expect(senales).toEqual([{ tipo: RECARGAR }, { tipo: RECARGAR }])

    await opciones.onopen(respuesta(200))
    expect(estados.at(-1)).toBe('en-vivo')
    const antes = senales.length
    vi.advanceTimersByTime(CONSULTA_CADA_MS * 2)
    expect(senales).toHaveLength(antes)
  })

  it('con 401 vence la sesión y no reintenta', async () => {
    let error
    try { await opciones.onopen(respuesta(401, 'application/json')) } catch (e) { error = e }
    expect(vencerSesion).toHaveBeenCalledWith('tk')
    expect(() => opciones.onerror(error)).toThrow()
  })

  it('si el servidor cierra el stream, se reconecta', () => {
    expect(() => opciones.onclose()).toThrow()
  })
})
