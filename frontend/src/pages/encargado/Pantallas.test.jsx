import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../auth/useAuth', () => ({ useAuth: () => ({ usuario: { id: 7, nombre: 'Ana', rol: 'ENCARGADO' } }) }))

vi.mock('../../api/compras', async (importOriginal) => ({
  ...(await importOriginal()),
  listarBandeja: vi.fn(async () => ({
    contenido: [
      { itemId: 1, solicitudId: 10, tipo: 'PRODUCTO', categoriaNombre: 'Insumos', detalle: 'Resma A4', cantidad: 5, urgencia: 'ALTA',
        fechaNecesaria: '2099-01-10', precioEstimado: 100, monedaEstimada: 'ARS', estado: 'PENDIENTE', version: 0 },
      { itemId: 2, solicitudId: 11, tipo: 'SERVICIO', categoriaNombre: 'Limpieza', detalle: 'Limpieza oficina', cantidad: 1, urgencia: 'BAJA',
        fechaNecesaria: '2099-02-01', precioEstimado: 50, monedaEstimada: 'USD', estado: 'EN_COTIZACION', estadoAprobacion: 'APROBADA',
        precioTotal: 60, monedaTotal: 'USD', encargadoId: 7, encargadoNombre: 'Ana', version: 1 },
    ],
    totalElementos: 2, totalPaginas: 1,
  })),
  tomarItem: vi.fn(), reasignarItem: vi.fn(),
  obtenerGestionItem: vi.fn(async () => { throw Object.assign(new Error('GestionItem no encontrado'), { status: 404 }) }),
  sugerirProveedores: vi.fn(async () => []),
}))

vi.mock('../../api/ordenes', () => ({
  listarOrdenes: vi.fn(async () => ({
    contenido: [
      { id: 1, numero: 41, detalle: 'Toner HP', proveedorRazonSocial: 'Acme', cantidad: 2, moneda: 'ARS', precioUnitario: 50,
        precioTotal: 100, estado: 'GENERADA', emitidaEn: new Date().toISOString() },
      { id: 2, numero: 42, detalle: 'Sillas', proveedorRazonSocial: 'Muebles SA', cantidad: 4, moneda: 'USD', precioUnitario: 10,
        precioTotal: 40, estado: 'ENVIADA', emitidaEn: new Date().toISOString(), enviadaEn: new Date().toISOString() },
    ],
    totalElementos: 2, totalPaginas: 1,
  })),
  marcarOrdenEnviada: vi.fn(), descargarPdf: vi.fn(),
}))

const { default: Bandeja } = await import('./Bandeja.jsx')
const { default: Ordenes } = await import('./Ordenes.jsx')
const { default: GestionItem } = await import('../bandeja/GestionItem.jsx')

const conRouter = (ui, ruta = '/') => render(<MemoryRouter initialEntries={[ruta]}>{ui}</MemoryRouter>)

describe('Bandeja', () => {
  it('muestra los ítems de la bandeja que trae el backend', async () => {
    conRouter(<Bandeja />, '/bandeja')
    expect(await screen.findAllByText('Resma A4')).not.toHaveLength(0)
    expect(screen.getAllByText('Limpieza oficina')).not.toHaveLength(0)
  })

  it('respeta el filtro de urgencia de la URL', async () => {
    conRouter(<Bandeja />, '/bandeja?urgencia=ALTA')
    expect(await screen.findAllByText('Resma A4')).not.toHaveLength(0)
    expect(screen.queryByText('Limpieza oficina')).not.toBeInTheDocument()
  })
})

describe('Gestión de un ítem que no existe', () => {
  const rutas = (ruta) => render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/bandeja" element={<Bandeja />} />
        <Route path="/bandeja/:itemId" element={<GestionItem />} />
      </Routes>
    </MemoryRouter>,
  )

  it('vuelve a la bandeja y avisa que el ítem no existe', async () => {
    rutas('/bandeja/2')
    expect(await screen.findByText('El ítem #2 no existe')).toBeInTheDocument()
    expect(screen.getByText('No existe o ya no está en la bandeja.')).toBeInTheDocument()
    expect(await screen.findByText('Resma A4')).toBeInTheDocument()
  })

  it('un id que no es un número ni se consulta', async () => {
    const { obtenerGestionItem } = await import('../../api/compras')
    obtenerGestionItem.mockClear()
    rutas('/bandeja/abc')
    expect(await screen.findByText('El ítem #abc no existe')).toBeInTheDocument()
    expect(obtenerGestionItem).not.toHaveBeenCalled()
  })
})

describe('Órdenes', () => {
  it('lista las órdenes sin enviar y permite pasar a las enviadas', async () => {
    conRouter(<Ordenes />, '/ordenes')
    expect(await screen.findAllByText('Toner HP')).not.toHaveLength(0)
    expect(screen.queryByText('Sillas')).not.toBeInTheDocument()

    const pestanias = screen.getAllByRole('tab')
    await userEvent.click(pestanias.find((t) => /enviad/i.test(t.textContent) && !/sin/i.test(t.textContent)))
    expect(await screen.findAllByText('Sillas')).not.toHaveLength(0)
  })
})
