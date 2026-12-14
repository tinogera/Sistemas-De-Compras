// Utilidades puras de Reportes. Fieles a MockPaginas/aprobadas/ReportesMock.html.

export const PRESETS = [['mes', 'Este mes'], ['pasado', 'Mes pasado'], ['90', 'Últimos 90 días'], ['anio', 'Este año']]
export const AGRUPACIONES = [['sector', 'Sector'], ['categoria', 'Categoría'], ['proveedor', 'Proveedor']]
export const MONEDAS = ['ARS', 'USD']

/* ---------- Fechas (hora local, sin desfasajes UTC) ---------- */

const dos = (n) => String(n).padStart(2, '0')

export function hoyLocal() {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    return hoy
}

export function aIsoFecha(fecha) {
    return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`
}

export function deIsoFecha(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null
    const [anio, mes, dia] = texto.split('-').map(Number)
    const fecha = new Date(anio, mes - 1, dia)
    // Rechaza fechas que JS "corrige" (ej. 2026-02-31).
    const coincide = fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia
    return coincide ? fecha : null
}

export function fmtFechaCorta(fecha) {
    return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)}/${String(fecha.getFullYear()).slice(2)}`
}

export function rangoPreset(preset, referencia = hoyLocal()) {
    const hoy = new Date(referencia)
    hoy.setHours(0, 0, 0, 0)
    const anio = hoy.getFullYear()
    const mes = hoy.getMonth()
    if (preset === 'mes') return [new Date(anio, mes, 1), hoy]
    if (preset === 'pasado') return [new Date(anio, mes - 1, 1), new Date(anio, mes, 0)]
    if (preset === '90') {
        const desde = new Date(hoy)
        desde.setDate(desde.getDate() - 89)
        return [desde, hoy]
    }
    return [new Date(anio, 0, 1), hoy]
}

export function detectarPreset(desdeStr, hastaStr, referencia = hoyLocal()) {
    if (!desdeStr || !hastaStr) return null
    for (const [clave] of PRESETS) {
        const [desde, hasta] = rangoPreset(clave, referencia)
        if (aIsoFecha(desde) === desdeStr && aIsoFecha(hasta) === hastaStr) return clave
    }
    return null
}

export function diasEntre(desde, hasta) {
    return Math.round((hasta - desde) / 864e5) + 1
}

export function esPeriodoValido(desde, hasta) {
    return Boolean(desde && hasta && desde <= hasta)
}

/* ---------- Números y escalas ---------- */

export const NF = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })
export const NF1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// Montos compactos para ejes y valores de barras: 1,2 M · 850 mil
export function formatearMontoCorto(v) {
    if (v >= 1e6) return `${NF1.format(v / 1e6).replace(',0', '')} M`
    if (v >= 1e3) return `${NF.format(v / 1e3)} mil`
    return NF.format(v)
}

function escalaPaso(max) {
    const bruto = max / 5
    const potencia = Math.pow(10, Math.floor(Math.log10(bruto)))
    return [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((s) => s >= bruto)
}

export function calcularEscala(max) {
    if (!Number.isFinite(max) || max <= 0) return { paso: 1, tope: 1, marcas: [0, 1] }
    const paso = escalaPaso(max)
    const tope = Math.ceil(max / paso) * paso
    const cantidad = Math.round(tope / paso)
    const marcas = Array.from({ length: cantidad + 1 }, (_, i) => i * paso)
    return { paso, tope, marcas }
}

/* ---------- Gasto ---------- */

const MONEDA_VALIDA = new Set(MONEDAS)

function numero(valor) {
    const n = Number(valor)
    return Number.isFinite(n) ? n : 0
}

function normalizarFila(fila) {
    return {
        nombre: String(fila?.nombre ?? '(sin nombre)'),
        total: numero(fila?.total),
        envio: numero(fila?.envio),
        cantidadOrdenes: numero(fila?.cantidadOrdenes),
    }
}

function comoLista(valor) {
    if (Array.isArray(valor)) return valor
    for (const clave of ['filas', 'items', 'datos']) {
        if (Array.isArray(valor?.[clave])) return valor[clave]
    }
    return []
}

// Acepta { ARS: [...], USD: [...] }, { monedas: { ... } } o una lista plana con campo `moneda`.
// Devuelve siempre { ARS: [...], USD: [...] } con filas normalizadas.
export function extraerFilasPorMoneda(respuesta) {
    const resultado = { ARS: [], USD: [] }
    if (respuesta == null || typeof respuesta !== 'object') return resultado

    const lista = comoLista(respuesta)
    const esPlana = lista.length > 0 && lista.some((f) => f && typeof f === 'object' && 'moneda' in f)
    if (esPlana) {
        for (const fila of lista) {
            const moneda = String(fila?.moneda ?? '').toUpperCase()
            if (MONEDA_VALIDA.has(moneda)) resultado[moneda].push(normalizarFila(fila))
        }
        return resultado
    }

    const porMoneda = respuesta.monedas && typeof respuesta.monedas === 'object' ? respuesta.monedas : respuesta
    for (const [clave, valor] of Object.entries(porMoneda)) {
        const moneda = clave.toUpperCase()
        if (MONEDA_VALIDA.has(moneda)) resultado[moneda] = comoLista(valor).map(normalizarFila)
    }
    return resultado
}

const sumar = (filas, campo) => filas.reduce((t, f) => t + f[campo], 0)

export function prepararDatosGasto(filas = []) {
    const ordenadas = filas
        .map((f) => {
            const total = f.total ?? 0
            const envio = f.envio ?? 0
            return { ...f, total, envio, cantidadOrdenes: f.cantidadOrdenes ?? 0, suma: total + envio }
        })
        .sort((a, b) => b.suma - a.suma)

    const total = sumar(ordenadas, 'total')
    const envio = sumar(ordenadas, 'envio')
    const totales = { total, envio, granTotal: total + envio, ordenes: sumar(ordenadas, 'cantidadOrdenes') }

    const top = ordenadas.slice(0, 8)
    const resto = ordenadas.slice(8)
    if (resto.length) {
        top.push({
            nombre: `Otros (${resto.length})`,
            otros: true,
            total: sumar(resto, 'total'),
            envio: sumar(resto, 'envio'),
            cantidadOrdenes: sumar(resto, 'cantidadOrdenes'),
            suma: sumar(resto, 'suma'),
        })
    }
    return { ordenadas, top, totales }
}

/* ---------- CSV ---------- */

const NOMBRE_AGRUPACION = Object.fromEntries(AGRUPACIONES)

function celdaCsv(valor, { texto = false } = {}) {
    let s = String(valor ?? '')
    // Evita que Excel interprete texto del usuario como fórmula.
    if (texto && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const decimal = (n) => String(n).replace('.', ',')

export function armarCsvGasto({ filasOrdenadas, totales, agrupar, moneda }) {
    const base = totales.granTotal
    const pct = (suma) => (base ? NF1.format((suma / base) * 100) : NF1.format(0))
    const encabezado = [NOMBRE_AGRUPACION[agrupar] ?? 'Nombre', 'Compra', 'Envío', 'Total', 'Órdenes', '%']
    const filas = filasOrdenadas.map((f) => [
        celdaCsv(f.nombre, { texto: true }), decimal(f.total), decimal(f.envio), decimal(f.suma), f.cantidadOrdenes, pct(f.suma),
    ])
    const pie = [celdaCsv(`Total ${moneda}`), decimal(totales.total), decimal(totales.envio), decimal(totales.granTotal), totales.ordenes, '100']
    return '﻿' + [encabezado, ...filas, pie].map((fila) => fila.join(';')).join('\r\n') + '\r\n'
}

export function generarYDescargarCsvGasto({ filasOrdenadas, totales, agrupar, moneda, desdeIso, hastaIso }) {
    const csv = armarCsvGasto({ filasOrdenadas, totales, agrupar, moneda })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `gasto-${agrupar}-${moneda}-${desdeIso}-a-${hastaIso}.csv`
    document.body.append(enlace)
    enlace.click()
    enlace.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
}