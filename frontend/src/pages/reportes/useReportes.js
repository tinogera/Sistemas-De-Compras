import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { obtenerGasto, obtenerTiemposResolucion } from '../../api/reportes.js'
import { ApiError } from '../../api/cliente.js'
import {
    AGRUPACIONES, MONEDAS, PRESETS, aIsoFecha, deIsoFecha, detectarPreset, diasEntre, esPeriodoValido,
    extraerFilasPorMoneda, rangoPreset,
} from './reportesUtil.js'

const AGRUPACION_DEFECTO = 'sector'
const MONEDA_DEFECTO = 'ARS'

function aApiError(error) {
    return error instanceof ApiError
        ? error
        : new ApiError(0, 'ERROR_DESCONOCIDO', 'No se pudo mostrar el reporte. Volvé a intentar.')
}

// Estado derivado de la URL (única fuente de verdad).
function leerFiltros(params) {
    const agrupar = AGRUPACIONES.some(([k]) => k === params.get('agrupar')) ? params.get('agrupar') : AGRUPACION_DEFECTO
    const moneda = MONEDAS.includes(params.get('moneda')) ? params.get('moneda') : MONEDA_DEFECTO

    // Con desde y hasta presentes (aunque vacíos: fecha borrada a mano) mandan ellos.
    if (params.has('desde') && params.has('hasta')) {
        return { agrupar, moneda, desdeStr: params.get('desde'), hastaStr: params.get('hasta') }
    }
    const periodo = PRESETS.some(([k]) => k === params.get('periodo')) ? params.get('periodo') : 'mes'
    const [desde, hasta] = rangoPreset(periodo)
    return { agrupar, moneda, desdeStr: aIsoFecha(desde), hastaStr: aIsoFecha(hasta) }
}

function escribirFiltros({ agrupar, moneda, desdeStr, hastaStr }) {
    return { desde: desdeStr, hasta: hastaStr, agrupar, moneda }
}

export function useReportes() {
    const [params, setParams] = useSearchParams()
    const { agrupar, moneda, desdeStr, hastaStr } = leerFiltros(params)

    const desde = useMemo(() => deIsoFecha(desdeStr), [desdeStr])
    const hasta = useMemo(() => deIsoFecha(hastaStr), [hastaStr])
    const periodoValido = esPeriodoValido(desde, hasta)
    const preset = detectarPreset(desdeStr, hastaStr)
    const dias = periodoValido ? diasEntre(desde, hasta) : 0

    // Si la URL entra sin período, la completa para que el link sea compartible desde el primer momento.
    const urlCompleta = params.has('desde') && params.has('hasta')
    useEffect(() => {
        if (!urlCompleta) setParams(escribirFiltros({ agrupar, moneda, desdeStr, hastaStr }), { replace: true })
    }, [urlCompleta, agrupar, moneda, desdeStr, hastaStr, setParams])

    const actualizar = useCallback((cambios) => {
        setParams((previos) => {
            const actuales = leerFiltros(previos)
            return escribirFiltros({ ...actuales, ...cambios })
        }, { replace: true })
    }, [setParams])

    const setPreset = useCallback((clave) => {
        const [d, h] = rangoPreset(clave)
        actualizar({ desdeStr: aIsoFecha(d), hastaStr: aIsoFecha(h) })
    }, [actualizar])
    const setDesde = useCallback((valor) => actualizar({ desdeStr: valor ?? '' }), [actualizar])
    const setHasta = useCallback((valor) => actualizar({ hastaStr: valor ?? '' }), [actualizar])
    const setAgrupar = useCallback((valor) => actualizar({ agrupar: valor }), [actualizar])
    const setMoneda = useCallback((valor) => actualizar({ moneda: valor }), [actualizar])

    /* ---------- Datos ---------- */
    // Cada resultado lleva la clave del pedido que lo originó: "cargando" es "no hay resultado para la clave actual".
    const [intento, setIntento] = useState(0)
    const [resGasto, setResGasto] = useState(null)
    const [resTiempos, setResTiempos] = useState(null)

    const claveGasto = `${desdeStr}|${hastaStr}|${agrupar}|${intento}`
    const claveTiempos = `${desdeStr}|${hastaStr}|${intento}`

    // Gasto y tiempos tienen efectos separados: cambiar la agrupación no vuelve a pedir los tiempos.
    // Ambos corren en paralelo y cancelan el pedido anterior si el filtro cambia.
    useEffect(() => {
        if (!periodoValido) return undefined
        const controlador = new AbortController()
        obtenerGasto({ desde: desdeStr, hasta: hastaStr, agrupar }, { signal: controlador.signal })
            .then((respuesta) => ({ datos: extraerFilasPorMoneda(respuesta), error: null }))
            .catch((error) => ({ datos: null, error: aApiError(error) }))
            .then((resultado) => {
                if (!controlador.signal.aborted) setResGasto({ clave: claveGasto, ...resultado })
            })
        return () => controlador.abort()
    }, [periodoValido, desdeStr, hastaStr, agrupar, claveGasto])

    useEffect(() => {
        if (!periodoValido) return undefined
        const controlador = new AbortController()
        obtenerTiemposResolucion({ desde: desdeStr, hasta: hastaStr }, { signal: controlador.signal })
            .then((respuesta) => ({ datos: respuesta ?? null, error: null }))
            .catch((error) => ({ datos: null, error: aApiError(error) }))
            .then((resultado) => {
                if (!controlador.signal.aborted) setResTiempos({ clave: claveTiempos, ...resultado })
            })
        return () => controlador.abort()
    }, [periodoValido, desdeStr, hastaStr, claveTiempos])

    const reintentar = useCallback(() => setIntento((n) => n + 1), [])

    const gastoActual = resGasto?.clave === claveGasto ? resGasto : null
    const tiemposActual = resTiempos?.clave === claveTiempos ? resTiempos : null
    const cargandoGasto = periodoValido && !gastoActual
    const cargandoTiempos = periodoValido && !tiemposActual

    const [tablaGasto, setTablaGasto] = useState(false)
    const [tablaTiempos, setTablaTiempos] = useState(false)

    return {
        filtros: { desde, hasta, desdeIso: desdeStr, hastaIso: hastaStr, preset, agrupar, moneda, dias, periodoValido },
        setPreset, setDesde, setHasta, setAgrupar, setMoneda,
        filasGasto: gastoActual?.datos ?? null,
        tiempos: tiemposActual?.datos ?? null,
        cargando: cargandoGasto || cargandoTiempos,
        cargandoGasto,
        cargandoTiempos,
        errorGasto: gastoActual?.error ?? null,
        errorTiempos: tiemposActual?.error ?? null,
        reintentar,
        tablaGasto, setTablaGasto, tablaTiempos, setTablaTiempos,
    }
}