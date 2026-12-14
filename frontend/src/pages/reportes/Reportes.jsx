import { useCallback, useState } from 'react'
import { EstadoErrorReporte, EstadoPeriodoInvalido, SkeletonGasto, SkeletonTiempos } from './EstadosReporte.jsx'
import FiltroPeriodo from './FiltroPeriodo.jsx'
import { AGRUPACIONES, MONEDAS } from './reportesUtil.js'
import SeccionGasto from './SeccionGasto.jsx'
import SeccionTiempos from './SeccionTiempos.jsx'
import TooltipReporte from './TooltipReporte.jsx'
import { useReportes } from './useReportes.js'
import './Reportes.css'

export default function Reportes() {
    const {
        filtros, setPreset, setDesde, setHasta, setAgrupar, setMoneda,
        filasGasto, tiempos, cargandoGasto, cargandoTiempos, errorGasto, errorTiempos, reintentar, tablaGasto, setTablaGasto, tablaTiempos, setTablaTiempos,
    } = useReportes()
    const [tooltip, setTooltip] = useState({ dato: null, x: 0, y: 0 })
    const mostrarTooltip = useCallback((dato, x, y) => setTooltip({ dato, x, y }), [])
    const ocultarTooltip = useCallback(() => setTooltip((t) => (t.dato ? { dato: null, x: 0, y: 0 } : t)), [])
    const { periodoValido, agrupar, moneda } = filtros

    let gasto = null
    if (!periodoValido) gasto = <EstadoPeriodoInvalido />
    else if (cargandoGasto) gasto = <SkeletonGasto />
    else if (errorGasto) {
        gasto = (
            <EstadoErrorReporte titulo="No pudimos cargar el reporte de gasto" descripcion={errorGasto.mensaje}
                                codigo={errorGasto.codigo} onReintentar={reintentar} />
        )
    } else if (filasGasto) {
        const otraMoneda = moneda === 'ARS' ? 'USD' : 'ARS'
        gasto = (
            <SeccionGasto filasMoneda={filasGasto[moneda]} filasOtraMoneda={filasGasto[otraMoneda]} moneda={moneda}
                          agrupar={agrupar} desdeIso={filtros.desdeIso} hastaIso={filtros.hastaIso}
                          verTabla={tablaGasto} onToggleTabla={() => { ocultarTooltip(); setTablaGasto((v) => !v) }}
                          onCambiarMoneda={setMoneda} onCambiarPreset={setPreset}
                          onMostrarTooltip={mostrarTooltip} onOcultarTooltip={ocultarTooltip} />
        )
    }

    let tiemposUi = null
    if (periodoValido) {
        if (cargandoTiempos) tiemposUi = <SkeletonTiempos />
        else if (errorTiempos) {
            tiemposUi = (
                <EstadoErrorReporte titulo="No pudimos cargar los tiempos" descripcion={errorTiempos.mensaje}
                                    codigo={errorTiempos.codigo} onReintentar={reintentar} />
            )
        } else if (tiempos) {
            tiemposUi = (
                <SeccionTiempos tiempos={tiempos} verTabla={tablaTiempos}
                                onToggleTabla={() => { ocultarTooltip(); setTablaTiempos((v) => !v) }}
                                onMostrarTooltip={mostrarTooltip} onOcultarTooltip={ocultarTooltip} />
            )
        }
    }

    return (
        <div className="pagina reportes">
            <div className="encabezado">
                <div>
                    <h1 className="titulo">Reportes</h1>
                    <p className="bajada">
                        Cuánto se compró y cuánto tardamos en resolver. Cuenta solo lo <b style={{ color: 'var(--texto)' }}>comprado</b> (con orden), no lo aprobado ni lo estimado.
                    </p>
                </div>
            </div>

            <FiltroPeriodo desde={filtros.desde} hasta={filtros.hasta} desdeIso={filtros.desdeIso} hastaIso={filtros.hastaIso}
                           preset={filtros.preset} periodoValido={periodoValido} dias={filtros.dias}
                           onPreset={setPreset} onDesde={setDesde} onHasta={setHasta} />

            <section className="seccion" aria-labelledby="s-gasto">
                <div className="seccion__cab">
                    <div>
                        <h2 id="s-gasto">Gasto</h2>
                        <p>Por día de emisión de la orden. Pesos y dólares van siempre por separado: no hay tipo de cambio.</p>
                    </div>
                    <div className="controles">
                        <div className="segmentos" role="group" aria-label="Agrupar por">
                            {AGRUPACIONES.map(([clave, texto]) => (
                                <button key={clave} type="button" aria-pressed={agrupar === clave} onClick={() => setAgrupar(clave)}>{texto}</button>
                            ))}
                        </div>
                        <div className="segmentos" role="group" aria-label="Moneda">
                            {MONEDAS.map((m) => (
                                <button key={m} type="button" aria-pressed={moneda === m} onClick={() => setMoneda(m)}>{m}</button>
                            ))}
                        </div>
                    </div>
                </div>
                {gasto}
            </section>

            <section className="seccion" aria-labelledby="s-tiempos">
                <div className="seccion__cab">
                    <div>
                        <h2 id="s-tiempos">Tiempo de resolución</h2>
                        <p>Desde que se pide un ítem hasta que se compra o se rechaza, con la espera de aprobaciones incluida. Cuenta los ítems resueltos en el período.</p>
                    </div>
                </div>
                {tiemposUi}
            </section>

            <TooltipReporte dato={tooltip.dato} x={tooltip.x} y={tooltip.y} onOcultar={ocultarTooltip} />
        </div>
    )
}