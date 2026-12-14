import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const porEstado = {
  NUEVA: [{ id: 1, nombre: 'Globos', tipo: 'PRODUCTO', estado: 'NUEVA' }],
  CONOCIDA: [{ id: 2, nombre: 'Papelería', tipo: 'PRODUCTO', estado: 'CONOCIDA' }],
  UNIFICADA: [{ id: 3, nombre: 'Papeleria', tipo: 'PRODUCTO', estado: 'UNIFICADA', unificadaEnId: 2 }],
}

vi.mock('../api/catalogo', () => ({
  listarCategorias: vi.fn(async ({ estado }) => {
    // Igual que el backend: sin q ni estado responde 400
    if (!estado) throw Object.assign(new Error('Debe indicar q o estado.'), { codigo: 'PARAMETRO_INVALIDO' })
    return { contenido: porEstado[estado], totalElementos: porEstado[estado].length }
  }),
  listarProveedores: vi.fn(async () => ({ contenido: [] })),
}))

const api = await import('../api/catalogo')
const { useCategorias } = await import('./useCategorias')

describe('useCategorias', () => {
  it('pide las categorías por estado (el backend exige q o estado) y las junta', async () => {
    const { result } = renderHook(() => useCategorias())
    await waitFor(() => expect(result.current.estado).toBe('ok'))

    expect(result.current.categorias.map((c) => [c.id, c.estado])).toEqual([[1, 'NUEVA'], [2, 'CONOCIDA'], [3, 'UNIFICADA']])
    for (const estado of ['NUEVA', 'CONOCIDA', 'UNIFICADA']) {
      expect(api.listarCategorias).toHaveBeenCalledWith({ estado, size: 100 }, expect.any(AbortSignal))
    }
  })
})
