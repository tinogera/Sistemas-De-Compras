import { EstadoVacioReporte, Icono } from './EstadosReporte.jsx'
import { NF, NF1, calcularEscala } from './reportesUtil.js'

const URGENCIAS = ['ALTA', 'MEDIA', 'BAJA']
const ETIQUETA = { ALTA: 'Alta', MEDIA: 'Media', BAJA: 'Baja' }
const SIN_DATO = { cantidad: 0, promedioHoras: null }

function Urgencia({ clave }) {
    return (
        <span className={`urg urg--${clave.toLowerCase()}`}>
            <span className="urg__barras" aria-hidden="true"><i /><i /><i /></span>
            {ETIQUETA[clave]}
        </span>
    )
}

export default function SeccionTiempos({ tiempos, verTabla, onToggleTabla, onMostrarTooltip, onOcultarTooltip }) {
    const cantidadItems = tiempos?.cantidadItems ?? 0
    const promedioHoras = tiempos?.promedioHoras ?? null
    const porUrgencia = tiempos?.porUrgencia ?? {}

    if (!cantidadItems) {
        return (
            <EstadoVacioReporte
                titulo="No se resolvió ningún ítem en este período"
                descripcion="El promedio aparece cuando hay al menos un ítem comprado o rechazado."
            />
        )
    }

    const general = promedioHoras ?? 0
    const datos = URGENCIAS.map((u) => [u, porUrgencia[u] ?? SIN_DATO])
    const { tope, marcas } = calcularEscala(Math.max(...datos.map(([, d]) => d.promedioHoras || 0)))

    const datoTooltip = (u, d) => ({
        titulo: `Urgencia ${ETIQUETA[u].toLowerCase()}`,
        filas: [['var(--serie-compra)', 'Promedio', d.promedioHoras == null ? '—' : `${NF1.format(d.promedioHoras)} h`]],
        total: ['Ítems resueltos', String(d.cantidad ?? 0)],
        pie: d.promedioHoras == null ? '' : `≈ ${NF1.format(d.promedioHoras / 24)} días`,
    })

    const alFocar = (e, u, d) => {
        const r = e.currentTarget.getBoundingClientRect()
        onMostrarTooltip(datoTooltip(u, d), r.left + r.width * 0.5, r.top)
    }

    return (
        <div className="tiempos">
            <div className="card hero">
                <span className="tile__label">Promedio general</span>
                <span className="hero__valor">{NF1.format(general)}<small>h</small></span>
                <span className="hero__dias">≈ {NF1.format(general / 24)} días</span>
                <span className="hero__pie">{NF.format(cantidadItems)} ítems resueltos · ponderado por cantidad</span>
            </div>

            <div className="card grafico">
                <div className="grafico__cab">
                    <span className="grafico__titulo">Promedio por urgencia</span>
                    <span className="sub">horas</span>
                </div>

                {verTabla ? (
                    <div style={{ overflowX: 'auto' }}>
                        <table className="tabla">
                            <thead>
                                <tr>
                                    <th scope="col">Urgencia</th>
                                    {['Ítems', 'Promedio (h)', 'En días'].map((t) => (
                                        <th scope="col" className="der" key={t}>{t}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {datos.map(([u, d]) => (
                                    <tr key={u}>
                                        <td><Urgencia clave={u} /></td>
                                        <td className="der">{d.cantidad ?? 0}</td>
                                        <td className="der">{d.promedioHoras == null ? '—' : NF1.format(d.promedioHoras)}</td>
                                        <td className="der">{d.promedioHoras == null ? '—' : NF1.format(d.promedioHoras / 24)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td>General</td>
                                    <td className="der">{cantidadItems}</td>
                                    <td className="der">{NF1.format(general)}</td>
                                    <td className="der">{NF1.format(general / 24)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                ) : (
                    <>
                        <div className="barras" role="list" aria-label="Promedio de resolución por urgencia" style={{ '--etq': '120px' }}>
                            <div className="eje" aria-hidden="true" style={{ left: '120px' }}>
                                {marcas.map((m) => <i key={m} style={{ left: `${(m / tope) * 100}%` }} />)}
                            </div>
                            {datos.map(([u, d]) => (
                                <div
                                    key={u}
                                    className="fila-b"
                                    role="listitem"
                                    tabIndex={0}
                                    style={{ '--etq': '120px' }}
                                    aria-label={`Urgencia ${ETIQUETA[u]}: ${d.promedioHoras == null ? 'sin ítems' : `${NF1.format(d.promedioHoras)} horas en promedio, ${d.cantidad ?? 0} ítems`}`}
                                    onMouseMove={({ clientX, clientY }) => onMostrarTooltip(datoTooltip(u, d), clientX, clientY)}
                                    onMouseLeave={onOcultarTooltip}
                                    onFocus={(e) => alFocar(e, u, d)}
                                    onBlur={onOcultarTooltip}
                                >
                                    <span className="fila-b__nombre"><Urgencia clave={u} /></span>
                                    <span className="fila-b__pista">
                                        {d.promedioHoras == null ? (
                                            <span className="sin-dato">Sin ítems resueltos</span>
                                        ) : (
                                            <span className="barra" style={{ width: `${(d.promedioHoras / tope) * 100}%` }}>
                                                <span className="b-compra" style={{ flex: 1 }} />
                                            </span>
                                        )}
                                    </span>
                                    <span className="fila-b__valor">{d.promedioHoras == null ? '—' : `${NF1.format(d.promedioHoras)} h`}</span>
                                </div>
                            ))}
                        </div>
                        <div className="escala" aria-hidden="true" style={{ '--etq': '120px' }}>
                            <span />
                            <span className="escala__marcas">
                                {marcas.map((m) => <span key={m} style={{ left: `${(m / tope) * 100}%` }}>{NF.format(m)} h</span>)}
                            </span>
                            <span />
                        </div>
                    </>
                )}

                <div className="grafico__pie">
                    <span className="nota" style={{ margin: 0 }}>
                        <Icono nombre="info" />Hoy no se separa la espera de aprobación del trabajo de Compras.
                    </span>
                    <span className="enlaces">
                        <button className="enlace" type="button" onClick={onToggleTabla}>
                            {verTabla ? 'Ver como gráfico' : 'Ver como tabla'}
                        </button>
                    </span>
                </div>
            </div>
        </div>
    )
}
