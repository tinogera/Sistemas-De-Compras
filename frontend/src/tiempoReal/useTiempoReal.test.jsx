import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TiempoRealContext, useRecargaEnVivo } from './useTiempoReal.js'

function conProveedor() {
  const oyentes = new Set()
  const valor = { estado: 'en-vivo', suscribir: (fn) => { oyentes.add(fn); return () => oyentes.delete(fn) } }
  const emitir = (senal) => act(() => oyentes.forEach((fn) => fn(senal)))
  const wrapper = ({ children }) => <TiempoRealContext value={valor}>{children}</TiempoRealContext>
  return { wrapper, emitir, oyentes }
}

describe('useRecargaEnVivo', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('recarga una sola vez por varias señales que le importan y llegan juntas', () => {
    const { wrapper, emitir } = conProveedor()
    const recargar = vi.fn()
    const { result } = renderHook(() => useRecargaEnVivo((s) => s.itemId === 5, recargar), { wrapper })

    emitir({ tipo: 'PRECIO_ACTUALIZADO', itemId: 5 })
    emitir({ tipo: 'APROBACION_CAMBIO', itemId: 5 })
    emitir({ tipo: 'APROBACION_CAMBIO', itemId: 9 })
    act(() => vi.advanceTimersByTime(300))

    expect(recargar).toHaveBeenCalledTimes(1)
    expect(result.current).toBe('en-vivo')
  })

  it('ignora las que no le importan, pero siempre recarga con RECARGAR', () => {
    const { wrapper, emitir } = conProveedor()
    const recargar = vi.fn()
    renderHook(() => useRecargaEnVivo((s) => s.itemId === 5, recargar), { wrapper })

    emitir({ tipo: 'ITEM_CAMBIO', itemId: 9 })
    act(() => vi.advanceTimersByTime(300))
    expect(recargar).not.toHaveBeenCalled()

    emitir({ tipo: 'RECARGAR' })
    act(() => vi.advanceTimersByTime(300))
    expect(recargar).toHaveBeenCalledTimes(1)
  })

  it('se desuscribe al desmontarse y sin proveedor queda desconectado', () => {
    const { wrapper, oyentes } = conProveedor()
    const { unmount } = renderHook(() => useRecargaEnVivo(() => true, vi.fn()), { wrapper })
    expect(oyentes.size).toBe(1)
    unmount()
    expect(oyentes.size).toBe(0)

    const { result } = renderHook(() => useRecargaEnVivo(() => true, vi.fn()))
    expect(result.current).toBe('desconectado')
  })
})
