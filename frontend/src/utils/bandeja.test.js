import { describe, expect, it } from 'vitest'
import { calcularResumen, fechaLocal, filtrarBandeja, normalizarItem, pistaFecha } from './bandeja'

const AHORA = new Date(2026, 11, 14, 10, 0)

function item(datos) {
  return normalizarItem({
    itemId: 1, solicitudId: 10, tipo: 'PRODUCTO', categoriaNombre: 'Insumos', detalle: 'Papel', cantidad: 1,
    urgencia: 'MEDIA', fechaNecesaria: '2026-12-20', precioEstimado: 100, monedaEstimada: 'ARS',
    estado: 'PENDIENTE', version: 0, ...datos,
  })
}

describe('fechaLocal', () => {
  it('interpreta una fecha ISO en hora local, sin correrla un día', () => {
    const fecha = fechaLocal('2026-12-10')
    expect([fecha.getFullYear(), fecha.getMonth(), fecha.getDate()]).toEqual([2026, 11, 10])
  })
})

describe('normalizarItem', () => {
  it('mapea la respuesta del backend (BandejaItemResponse) y completa los nulos', () => {
    const i = item({ encargadoId: 7, encargadoNombre: 'Ana' })
    expect(i).toMatchObject({ itemId: 1, encargadoId: 7, encargadoNombre: 'Ana', precioTotal: null, estadoAprobacion: null, todasVencidas: false })
    expect(i.fechaNecesaria).toBeInstanceOf(Date)
  })
})

describe('pistaFecha', () => {
  it.each([
    ['2026-12-12', 'vencida hace 2 días', 'vencida'],
    ['2026-12-13', 'vencida hace 1 día', 'vencida'],
    ['2026-12-14', 'es hoy', 'pronto'],
    ['2026-12-15', 'en 1 día', 'pronto'],
    ['2026-12-30', 'en 16 días', undefined],
  ])('%s → %s', (fecha, texto, tono) => {
    expect(pistaFecha(fechaLocal(fecha), AHORA)).toEqual({ texto, tono })
  })
})

describe('filtrarBandeja', () => {
  const items = [
    item({ itemId: 1, urgencia: 'BAJA', fechaNecesaria: '2026-12-15' }),
    item({ itemId: 2, urgencia: 'ALTA', fechaNecesaria: '2026-12-20', encargadoId: 7 }),
    item({ itemId: 3, urgencia: 'ALTA', fechaNecesaria: '2026-12-16', encargadoId: 7, estado: 'EN_COTIZACION', estadoAprobacion: 'APROBADA' }),
    item({ itemId: 4, urgencia: 'MEDIA', encargadoId: 8, estado: 'EN_COTIZACION', estadoAprobacion: 'APROBADA' }),
  ]
  const ids = (lista) => lista.map((i) => i.itemId)

  it('ordena por urgencia y, dentro de cada una, por fecha necesaria', () => {
    expect(ids(filtrarBandeja(items, {}, 7))).toEqual([3, 2, 4, 1])
  })
  it('filtra por urgencia, por míos y por listos para comprar', () => {
    expect(ids(filtrarBandeja(items, { urgencia: 'ALTA' }, 7))).toEqual([3, 2])
    expect(ids(filtrarBandeja(items, { mios: true }, 7))).toEqual([3, 2])
    expect(ids(filtrarBandeja(items, { paraComprar: true }, 7))).toEqual([3, 4])
    expect(ids(filtrarBandeja(items, { paraComprar: true, mios: true }, 7))).toEqual([3])
  })
})

describe('calcularResumen', () => {
  it('cuenta sin tomar, míos, listos y los que hay que atender', () => {
    const items = [
      item({ itemId: 1, fechaNecesaria: '2026-12-10' }),
      item({ itemId: 2, encargadoId: 7, estado: 'EN_COTIZACION', estadoAprobacion: 'APROBADA' }),
      item({ itemId: 3, encargadoId: 7, estado: 'EN_COTIZACION', todasVencidas: true }),
      item({ itemId: 4, encargadoId: 8, estado: 'EN_COTIZACION', todasVencidas: true }),
    ]
    expect(calcularResumen(items, 7, AHORA)).toEqual({ sinTomar: 1, mios: 2, listos: 1, paraAtender: 2 })
  })
})
