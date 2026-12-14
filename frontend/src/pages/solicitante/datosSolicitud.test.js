import { describe, expect, it } from 'vitest'
import { diasHasta, etiqueta, fechaCorta, hoyLocal } from './datosSolicitud'

describe('datosSolicitud', () => {
  it('etiqueta los estados de solicitud y humaniza el resto', () => {
    expect(etiqueta('EN_REVISION')).toBe('En revisión')
    expect(etiqueta('ALTA')).toBe('Alta')
    expect(etiqueta(undefined)).toBe('—')
  })
  it('hoyLocal arma la fecha en hora local', () => {
    expect(hoyLocal(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })
  it('diasHasta cuenta días enteros respecto de hoy', () => {
    const hoy = new Date(2026, 11, 14, 18, 0)
    expect(diasHasta('2026-12-14', hoy)).toBe(0)
    expect(diasHasta('2026-12-17', hoy)).toBe(3)
    expect(diasHasta('2026-12-12', hoy)).toBe(-2)
  })
  it('fechaCorta no corre las fechas sin hora un día', () => {
    expect(fechaCorta('2026-12-01')).toMatch(/^1 dic/)
    expect(fechaCorta(null)).toBe('—')
  })
})
