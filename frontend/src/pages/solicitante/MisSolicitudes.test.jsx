import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../api/solicitudes.js', () => ({ listarSolicitudes: vi.fn() }))
const { listarSolicitudes } = await import('../../api/solicitudes.js')
const { default: MisSolicitudes } = await import('./MisSolicitudes.jsx')

const pagina = (contenido, totalElementos = contenido.length, totalPaginas = 1) => ({ contenido, totalElementos, totalPaginas })
const solicitud = (id, datos = {}) => ({
  id, creadaEn: '2026-12-10T10:00:00', urgencia: 'MEDIA', fechaNecesaria: '2099-01-01', estado: 'EN_REVISION', cantidadItems: 2, ...datos,
})

function Ubicacion() {
  const { pathname, search } = useLocation()
  return <output data-testid="ubicacion">{pathname + search}</output>
}

function montar(ruta = '/solicitudes') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/solicitudes" element={<MisSolicitudes />} />
        <Route path="/solicitudes/:id" element={<p>detalle</p>} />
      </Routes>
      <Ubicacion />
    </MemoryRouter>,
  )
}

afterEach(() => vi.clearAllMocks())

describe('Mis solicitudes', () => {
  it('lista las solicitudes y abre el detalle al hacer click', async () => {
    listarSolicitudes.mockImplementation(async (p) => (p.size === 1 ? pagina([], 3) : pagina([solicitud(15), solicitud(14, { urgencia: 'ALTA' })])))
    montar()
    const fila = await screen.findByRole('row', { name: /solicitud #15/ })
    expect(screen.getByRole('row', { name: /solicitud #14/ })).toBeInTheDocument()
    await userEvent.click(fila)
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/solicitudes/15')
  })

  it('ordenar por urgencia pide al backend la prioridad (ALTA > MEDIA > BAJA), no el texto', async () => {
    listarSolicitudes.mockResolvedValue(pagina([solicitud(1)]))
    montar('/solicitudes?sort=urgencia,desc')
    await screen.findByRole('row', { name: /solicitud #1/ })
    expect(listarSolicitudes).toHaveBeenCalledWith(
      expect.objectContaining({ sort: ['prioridadUrgencia,desc', 'id,desc'], page: 0, size: 8 }), expect.any(AbortSignal),
    )
  })

  it('filtra por estado con las pestañas y vuelve a la primera página', async () => {
    listarSolicitudes.mockResolvedValue(pagina([solicitud(1)]))
    montar('/solicitudes?page=2')
    await userEvent.click(await screen.findByRole('tab', { name: /Cancelada/ }))
    await waitFor(() => expect(screen.getByTestId('ubicacion')).toHaveTextContent('estado=CANCELADA'))
    expect(screen.getByTestId('ubicacion')).not.toHaveTextContent('page=2')
    await waitFor(() => expect(listarSolicitudes).toHaveBeenCalledWith(expect.objectContaining({ estado: 'CANCELADA', page: 0 }), expect.any(AbortSignal)))
  })

  it('sin solicitudes invita a crear la primera', async () => {
    listarSolicitudes.mockResolvedValue(pagina([]))
    montar()
    expect(await screen.findByText('Todavía no hiciste solicitudes')).toBeInTheDocument()
  })

  it('si el backend falla muestra el error', async () => {
    listarSolicitudes.mockRejectedValue(Object.assign(new Error('caído'), { mensaje: 'No se pudo conectar con Compras.' }))
    montar()
    await waitFor(() => expect(screen.queryByText('Cargando…')).not.toBeInTheDocument())
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
