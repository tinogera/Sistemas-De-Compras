import { describe, expect, it } from 'vitest'
import { extraerLista, normalizarPagina } from './paginas'

describe('paginas', () => {
  it('extrae la lista de un arreglo o de una Pagina del backend', () => {
    expect(extraerLista([1, 2])).toEqual([1, 2])
    expect(extraerLista({ contenido: [3] })).toEqual([3])
    expect(extraerLista(undefined)).toEqual([])
  })
  it('normaliza totales de la Pagina', () => {
    expect(normalizarPagina({ contenido: [1], totalElementos: 30, totalPaginas: 3 })).toEqual({ items: [1], total: 30, paginas: 3 })
    expect(normalizarPagina([1, 2])).toEqual({ items: [1, 2], total: 2, paginas: 1 })
  })
})
