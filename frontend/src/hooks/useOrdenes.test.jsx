import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../api/ordenes', () => ({
  listarOrdenes: vi.fn(async () => ({
    contenido: [{ id: 1, numero: 3, detalle: 'Toner', estado: 'GENERADA', emitidaEn: '2026-12-14T08:00:00Z' }],
    totalElementos: 1, totalPaginas: 1,
  })),
  marcarOrdenEnviada: vi.fn(),
}))

const { useOrdenes } = await import('./useOrdenes')
const api = await import('../api/ordenes')

describe('useOrdenes', () => {
  it('carga las órdenes desde la Pagina del backend', async () => {
    const { result } = renderHook(() => useOrdenes())
    await waitFor(() => expect(result.current.estado).toBe('ok'))
    expect(result.current.ordenes).toHaveLength(1)
    expect(result.current.ordenes[0]).toMatchObject({ id: 1, numero: 3 })
    expect(api.listarOrdenes).toHaveBeenCalledWith(expect.objectContaining({ size: 200 }), expect.any(AbortSignal))
  })

  it('si otro Encargado ya la envió, avisa y devuelve la orden actualizada', async () => {
    api.marcarOrdenEnviada.mockRejectedValueOnce(Object.assign(new Error('ya'), { codigo: 'ORDEN_YA_ENVIADA' }))
    const { result } = renderHook(() => useOrdenes())
    await waitFor(() => expect(result.current.estado).toBe('ok'))
    const respuesta = await result.current.marcarOrdenEnviada(1)
    expect(respuesta).toMatchObject({ ok: false, yaEnviada: true, orden: { id: 1 } })
  })
})
