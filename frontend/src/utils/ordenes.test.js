import { describe, expect, it } from 'vitest'
import { calcularResumen, demorada, filtrarOrdenes, normalizarOrden, totalConEnvio } from './ordenes'

const AHORA = new Date('2026-12-14T12:00:00Z')

function orden(datos) {
  return normalizarOrden({
    id: 1, numero: 1, itemId: 1, solicitudId: 50, tipo: 'PRODUCTO', detalle: 'Toner HP', proveedorRazonSocial: 'Acme',
    cantidad: 1, moneda: 'ARS', precioUnitario: 100, precioTotal: 100, montoEnvio: null, estado: 'GENERADA',
    emitidaEn: '2026-12-14T08:00:00Z', enviadaEn: null, ...datos,
  })
}

describe('normalizarOrden', () => {
  it('convierte las fechas y deja en null lo que el backend no manda', () => {
    const o = orden({})
    expect(o.emitidaEn).toBeInstanceOf(Date)
    expect(o).toMatchObject({ enviadaEn: null, montoEnvio: null, conCotizacion: false, corregida: null })
  })
})

describe('totalConEnvio y demorada', () => {
  it('suma el envío si lo hay', () => {
    expect(totalConEnvio(orden({ precioTotal: 100, montoEnvio: 20 }))).toBe(120)
    expect(totalConEnvio(orden({ precioTotal: 100 }))).toBe(100)
  })
  it('una orden sin enviar hace más de 48 h está demorada; una enviada nunca', () => {
    expect(demorada(orden({ emitidaEn: '2026-12-12T11:00:00Z' }), AHORA)).toBe(true)
    expect(demorada(orden({ emitidaEn: '2026-12-12T13:00:00Z' }), AHORA)).toBe(false)
    expect(demorada(orden({ emitidaEn: '2026-12-01T00:00:00Z', estado: 'ENVIADA' }), AHORA)).toBe(false)
  })
})

describe('filtrarOrdenes', () => {
  const ordenes = [
    orden({ id: 1, numero: 7, detalle: 'Toner HP', solicitudId: 50 }),
    orden({ id: 2, numero: 12, detalle: 'Sillas', estado: 'ENVIADA', moneda: 'USD', proveedorRazonSocial: 'Muebles SA' }),
    orden({ id: 3, numero: 9, detalle: 'Resma A4', solicitudId: 77 }),
  ]
  const nros = (lista) => lista.map((o) => o.numero)

  it('muestra las más nuevas primero y filtra por pestaña, proveedor y moneda', () => {
    expect(nros(filtrarOrdenes(ordenes, {}))).toEqual([12, 9, 7])
    expect(nros(filtrarOrdenes(ordenes, { tab: 'GENERADA' }))).toEqual([9, 7])
    expect(nros(filtrarOrdenes(ordenes, { prov: 'Muebles SA' }))).toEqual([12])
    expect(nros(filtrarOrdenes(ordenes, { mon: 'ARS' }))).toEqual([9, 7])
  })
  it('busca por número de orden (con o sin "OC-"), detalle o solicitud', () => {
    expect(nros(filtrarOrdenes(ordenes, { buscar: 'OC-12' }))).toEqual([12])
    expect(nros(filtrarOrdenes(ordenes, { buscar: 'toner' }))).toEqual([7])
    expect(nros(filtrarOrdenes(ordenes, { buscar: '77' }))).toEqual([9])
  })
})

describe('calcularResumen', () => {
  it('cuenta pendientes, demoradas, enviadas en 7 días y suma el mes por moneda sin mezclarlas', () => {
    const ordenes = [
      orden({ id: 1, precioTotal: 1000, montoEnvio: 50 }),
      orden({ id: 2, emitidaEn: '2026-12-01T12:00:00Z', precioTotal: 500 }),
      orden({ id: 3, moneda: 'USD', precioTotal: 30, estado: 'ENVIADA', enviadaEn: '2026-12-13T00:00:00Z' }),
      orden({ id: 4, emitidaEn: '2026-11-20T00:00:00Z', precioTotal: 9999, estado: 'ENVIADA', enviadaEn: '2026-11-21T00:00:00Z' }),
    ]
    expect(calcularResumen(ordenes, AHORA)).toEqual({
      sinEnviar: 2, demoradas: 1, enviadas7d: 1, ordenesDelMes: 3, mesARS: 1550, mesUSD: 30,
    })
  })
})

describe('normalizarOrden: datos de quién pidió y quién envió', () => {
  it('toma solicitante, sector, quién la envió y si tuvo cotización del backend', () => {
    const o = orden({
      solicitanteNombre: 'Ana', solicitanteSector: 'Recursos Humanos',
      enviadaPorNombre: 'Laura', enviadaEn: '2026-12-02T10:00:00Z', conCotizacion: true,
    })
    expect([o.solicitanteNombre, o.solicitanteSector, o.enviadaPorNombre, o.conCotizacion])
      .toEqual(['Ana', 'Recursos Humanos', 'Laura', true])
  })

  it('una orden vieja sin solicitante muestra textos genéricos en vez de huecos', () => {
    const o = orden({ solicitanteNombre: null, solicitanteSector: null })
    expect(o.solicitanteNombre).toBe('El solicitante')
    expect(o.solicitanteSector).toBe('—')
    expect(o.conCotizacion).toBe(false)
  })
})
