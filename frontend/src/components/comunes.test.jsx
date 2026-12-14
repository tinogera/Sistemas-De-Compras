import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToasts } from '../hooks/useToasts'
import EstadoBadge from './EstadoBadge'
import Toasts from './Toasts'

afterEach(() => vi.useRealTimers())

describe('useToasts', () => {
  it('muestra un aviso y lo saca solo a los 6 segundos', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useToasts())
    act(() => result.current.toast('exito', 'Guardado', 'Listo'))
    expect(result.current.toasts).toMatchObject([{ tipo: 'exito', titulo: 'Guardado', texto: 'Listo' }])
    act(() => vi.advanceTimersByTime(6000))
    expect(result.current.toasts).toEqual([])
  })

  it('cada aviso tiene su id y se puede cerrar a mano', () => {
    const { result } = renderHook(() => useToasts())
    act(() => { result.current.toast('info', 'Uno'); result.current.toast('error', 'Dos') })
    const [uno, dos] = result.current.toasts
    expect(uno.id).not.toBe(dos.id)
    act(() => result.current.cerrar(uno.id))
    expect(result.current.toasts.map((t) => t.titulo)).toEqual(['Dos'])
  })

  it('al desmontar no deja temporizadores colgados', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() => useToasts())
    act(() => result.current.toast('info', 'Hola'))
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('Toasts', () => {
  it('dibuja cada aviso con su tipo y cierra con la ×', async () => {
    const onCerrar = vi.fn()
    render(<Toasts toasts={[{ id: 4, tipo: 'error', titulo: 'No se pudo', texto: 'Probá de nuevo' }]} onCerrar={onCerrar} />)
    const aviso = screen.getByRole('status')
    expect(aviso).toHaveClass('toast--error')
    expect(aviso).toHaveTextContent('No se pudo')
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onCerrar).toHaveBeenCalledWith(4)
  })
})

describe('EstadoBadge', () => {
  it.each([
    ['gestion', 'PENDIENTE', 'Sin tomar'],
    ['gestion', 'EN_COTIZACION', 'En cotización'],
    ['aprobacion', 'EN_CURSO', 'Aprobación en curso'],
    ['aprobacion', 'APROBADA', 'Aprobado · para comprar'],
    ['orden', 'GENERADA', 'Sin enviar'],
    ['orden', 'ENVIADA', 'Enviada'],
  ])('%s %s → "%s" (con ícono, no solo color)', (tipo, valor, texto) => {
    const { container } = render(<EstadoBadge tipo={tipo} valor={valor} />)
    expect(container.querySelector('.badge')).toHaveTextContent(texto)
    expect(container.querySelector('.badge svg')).not.toBeNull()
  })

  it('un valor desconocido no dibuja nada', () => {
    const { container } = render(<EstadoBadge tipo="orden" valor="OTRO" />)
    expect(container).toBeEmptyDOMElement()
  })
})
