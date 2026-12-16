import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ valor: { usuario: null, restaurando: false } }))
vi.mock('../../auth/useAuth.js', () => ({ useAuth: () => auth.valor }))

import App from '../../App.jsx'

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  window.scrollTo = vi.fn()
  window.history.pushState({}, '', '/')
  // jsdom no tiene layout: todo queda debajo del 60 % de la ventana salvo que el test diga otra cosa.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 5000 })
})

afterEach(() => vi.restoreAllMocks())

describe('Landing en /', () => {
  it('sin sesión muestra la landing y Ingresar lleva al login', async () => {
    auth.valor = { usuario: null, restaurando: false }
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Pedir y comprar,\s*sin vueltas\./)
    expect(document.title).toBe('Compras · Pedir y comprar, sin vueltas')
    const ingresar = screen.getAllByRole('link', { name: /Ingresar/ })
    expect(ingresar).toHaveLength(2)
    await userEvent.click(ingresar[1])
    expect(window.location.pathname).toBe('/login')
  })

  it('el logo del login vuelve a la landing', async () => {
    auth.valor = { usuario: null, restaurando: false }
    window.history.pushState({}, '', '/login')
    render(<App />)
    await userEvent.click(screen.getByRole('link', { name: 'Compras' }))
    expect(window.location.pathname).toBe('/')
    expect(screen.getByText('SISTEMA INTERNO DE COMPRAS')).toBeInTheDocument()
  })

  it('las barritas marcan el paso actual y scrollean hasta el elegido', async () => {
    auth.valor = { usuario: null, restaurando: false }
    render(<App />)
    expect(screen.getByRole('button', { name: 'Ir al paso 1: Cargás tu pedido' })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('01 / 04')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ir al paso 3: Se aprueba' }))
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
  })

  it('el paso activo es el último que pasó el 60 % de la ventana', async () => {
    auth.valor = { usuario: null, restaurando: false }
    render(<App />)
    const secciones = document.querySelectorAll('.ld-paso')
    secciones.forEach((el, i) => { el.getBoundingClientRect = () => ({ top: i < 2 ? 100 : 5000 }) })
    await act(async () => {
      window.dispatchEvent(new Event('scroll'))
      await new Promise((r) => requestAnimationFrame(r))
    })
    expect(screen.getByText('02 / 04')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir al paso 2: Compras cotiza' })).toHaveAttribute('aria-current', 'step')
  })

  it('el menú del celular abre con ≡ y cierra con Esc', async () => {
    auth.valor = { usuario: null, restaurando: false }
    render(<App />)
    const menu = screen.getByRole('button', { name: 'Menú' })
    await userEvent.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('mientras se comprueba la sesión no muestra la landing', () => {
    auth.valor = { usuario: null, restaurando: true }
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('Comprobando tu sesión…')
    expect(screen.queryByText('SISTEMA INTERNO DE COMPRAS')).not.toBeInTheDocument()
  })
})
