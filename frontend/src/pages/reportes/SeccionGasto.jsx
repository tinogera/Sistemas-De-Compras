import { EstadoVacioReporte } from './EstadosReporte.jsx'
import {
    AGRUPACIONES, NF, NF1, calcularEscala, formatearMontoCorto, generarYDescargarCsvGasto, prepararDatosGasto,
} from './reportesUtil.js'

const NOMBRES = Object.fromEntries(AGRUPACIONES) // { sector: 'Sector', ... }

function pluralAgrupacion(nombre, cantidad) {
    if (cantidad === 1) return nombre
    return nombre === 'categoría' ? 'categorías' : `${nombre}es`
}

export default function SeccionGasto({
    filasMoneda, filasOtraMoneda, moneda, agrupar, desdeIso, hastaIso, verTabla,
    onToggleTabla, onCambiarMoneda, onCambiarPreset, onMostrarTooltip, onOcultarTooltip,
}) {
    const otraMoneda = moneda === 'ARS' ? 'USD' : 'ARS'
    const hayOtra = filasOtraMoneda.length > 0

    if (!filasMoneda.length) {
        return (
            <EstadoVacioReporte
                titulo={`No hubo compras en ${moneda} en este período`}
                descripcion={hayOtra ? `Sí hubo en ${otraMoneda}.` : 'Probá con un período más largo.'}
                accionPrimaria={hayOtra ? { texto: `Ver ${otraMoneda}`, onClick: () => onCambiarMoneda(otraMoneda) } : undefined}
                accionSecundaria={{ texto: 'Ver este año', onClick: () => onCambiarPreset('anio') }}
            />
        )
    }

    const { ordenadas, top, totales } = prepararDatosGasto(filasMoneda)
    const totOtra = prepararDatosGasto(filasOtraMoneda).totales.granTotal
    const granTotal = totales.granTotal
    const pct = (suma) => (granTotal ? (suma / granTotal) * 100 : 0)

    const nombreAg = (NOMBRES[agrupar] ?? 'Sector').toLowerCase()
    const nombreAgCap = NOMBRES[agrupar] ?? 'Sector'
    const { tope, marcas } = calcularEscala(Math.max(...top.map((f) => f.suma)))

    const datoTooltip = (f) => ({
        titulo: f.nombre,
        filas: [
            ['var(--serie-compra)', 'Compra', `${moneda} ${NF.format(f.total)}`],
            ['var(--serie-envio)', 'Envío', f.envio ? `${moneda} ${NF.format(f.envio)}` : '—'],
        ],
        total: ['Total', `${moneda} ${NF.format(f.suma)}`],
        pie: `${f.cantidadOrdenes} ${f.cantidadOrdenes === 1 ? 'orden' : 'órdenes'} · ${NF1.format(pct(f.suma))}% del total`,
    })

    const alFocar = (e, f) => {
        const r = e.currentTarget.getBoundingClientRect()
        onMostrarTooltip(datoTooltip(f), r.left + r.width * 0.5, r.top)
    }

    return (
        <>
            <div className="tiles">
                <div className="card tile">
                    <span className="tile__label">Comprado con envío</span>
                    <span className="tile__valor"><small>{moneda}</small>{NF.format(granTotal)}</span>
                    <span className="tile__pie">{hayOtra ? `y ${otraMoneda} ${NF.format(totOtra)} aparte` : `nada en ${otraMoneda}`}</span>
                </div>
                <div className="card tile">
                    <span className="tile__label">Envíos</span>
                    <span className="tile__valor"><small>{moneda}</small>{NF.format(totales.envio)}</span>
                    <span className="tile__pie">{NF1.format(pct(totales.envio))}% del total</span>
                </div>
                <div className="card tile">
                    <span className="tile__label">Órdenes</span>
                    <span className="tile__valor">{NF.format(totales.ordenes)}</span>
                    <span className="tile__pie">en {moneda}</span>
                </div>
                <div className="card tile">
                    <span className="tile__label">Promedio por orden</span>
                    <span className="tile__valor">
                        <small>{moneda}</small>{NF.format(totales.ordenes ? granTotal / totales.ordenes : 0)}
                    </span>
                    <span className="tile__pie">con envío</span>
                </div>
            </div>

            <div className="card grafico">
                <div className="grafico__cab">
                    <span className="grafico__titulo">Gasto por {nombreAg} · {moneda}</span>
                    <span className="leyenda" aria-label="Referencias">
                        <span><i style={{ background: 'var(--serie-compra)' }} />Compra</span>
                        <span><i style={{ background: 'var(--serie-envio)' }} />Envío</span>
                    </span>
                </div>

                {verTabla ? (
                    <div style={{ overflowX: 'auto' }}>
                        <table className="tabla">
                            <thead>
                                <tr>
                                    <th scope="col">{nombreAgCap}</th>
                                    {['Compra', 'Envío', 'Total', 'Órdenes', '%'].map((t) => (
                                        <th scope="col" className="der" key={t}>{t}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {ordenadas.map((f, i) => (
                                    <tr key={`${f.nombre}-${i}`}>
                                        <td>{f.nombre}</td>
                                        <td className="der">{NF.format(f.total)}</td>
                                        <td className="der">{f.envio ? NF.format(f.envio) : '—'}</td>
                                        <td className="der">{NF.format(f.suma)}</td>
                                        <td className="der">{f.cantidadOrdenes}</td>
                                        <td className="der">{NF1.format(pct(f.suma))}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td>Total {moneda}</td>
                                    <td className="der">{NF.format(totales.total)}</td>
                                    <td className="der">{NF.format(totales.envio)}</td>
                                    <td className="der">{NF.format(granTotal)}</td>
                                    <td className="der">{totales.ordenes}</td>
                                    <td className="der">100</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                ) : (
                    <>
                        <div className="barras" role="list" aria-label={`Gasto por ${nombreAg} en ${moneda}`}
                             style={{ '--x0': 'var(--etq, 220px)' }}>
                            <div className="eje" aria-hidden="true">
                                {marcas.map((m) => <i key={m} style={{ left: `${(m / tope) * 100}%` }} />)}
                            </div>
                            {top.map((f, i) => (
                                <div
                                    key={`${f.nombre}-${i}`}
                                    className={`fila-b${f.otros ? ' fila-b--otros' : ''}`}
                                    role="listitem"
                                    tabIndex={0}
                                    aria-label={`${f.nombre}: ${moneda} ${NF.format(f.suma)} con envío, ${f.cantidadOrdenes} órdenes, ${NF1.format(pct(f.suma))}% del total`}
                                    onMouseMove={({ clientX, clientY }) => onMostrarTooltip(datoTooltip(f), clientX, clientY)}
                                    onMouseLeave={onOcultarTooltip}
                                    onFocus={(e) => alFocar(e, f)}
                                    onBlur={onOcultarTooltip}
                                >
                                    <span className="fila-b__nombre" title={f.nombre}>{f.nombre}</span>
                                    <span className="fila-b__pista">
                                        <span className="barra" style={{ width: `${(f.suma / tope) * 100}%` }}>
                                            <span className="b-compra" style={{ flex: `${f.total} 1 0` }} />
                                            {f.envio > 0 && <span className="b-envio" style={{ flex: `${f.envio} 1 0`, minWidth: 2 }} />}
                                        </span>
                                    </span>
                                    <span className="fila-b__valor">{formatearMontoCorto(f.suma)}</span>
                                </div>
                            ))}
                        </div>
                        <div className="escala" aria-hidden="true">
                            <span />
                            <span className="escala__marcas">
                                {marcas.map((m) => (
                                    <span key={m} style={{ left: `${(m / tope) * 100}%` }}>{m ? formatearMontoCorto(m) : '0'}</span>
                                ))}
                            </span>
                            <span />
                        </div>
                    </>
                )}

                <div className="grafico__pie">
                    <span>
                        {ordenadas.length} {pluralAgrupacion(nombreAg, ordenadas.length)} con compras
                        {ordenadas.length > 8 && ' · se muestran las 8 mayores y el resto en "Otros"'}
                    </span>
                    <span className="enlaces">
                        <button className="enlace" type="button" onClick={onToggleTabla}>
                            {verTabla ? 'Ver como gráfico' : 'Ver como tabla'}
                        </button>
                        <button className="enlace" type="button"
                                onClick={() => generarYDescargarCsvGasto({ filasOrdenadas: ordenadas, totales, agrupar, moneda, desdeIso, hastaIso })}>
                            Descargar CSV
                        </button>
                    </span>
                </div>
            </div>
        </>
    )
}
