import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./cliente.js', () => ({
  api: vi.fn(),
  apiArchivo: vi.fn(async () => new Blob(['%PDF'], { type: 'application/pdf' })),
}))

const { api, apiArchivo } = await import('./cliente.js')
const { descargarPdf, listarOrdenes } = await import('./ordenes.js')

afterEach(() => vi.clearAllMocks())

describe('api de órdenes', () => {
  it('listarOrdenes pasa los parámetros y la señal de cancelación', () => {
    const signal = new AbortController().signal
    listarOrdenes({ size: 200 }, signal)
    expect(api).toHaveBeenCalledWith('/ordenes', { params: { size: 200 }, signal })
  })

  it('descargarPdf pide el PDF por id y lo guarda con el número de la orden', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:orden')
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    let descarga
    click.mockImplementation(function () { descarga = this.download })

    await descargarPdf({ id: 5, numero: 42 })

    expect(apiArchivo).toHaveBeenCalledWith('/ordenes/5/pdf')
    expect(descarga).toBe('orden-42.pdf')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:orden')
  })
})
