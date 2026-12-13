// Lógica pura de la pantalla de reglas de aprobación (T25.2). Es el ÚNICO lugar que conoce los nombres
// de campos de la API de reglas (normalizarRegla / cuerpoRegla): si el backend cambia algo, se toca acá.
//
// Modelo interno de una regla:
//   { id, nombre, prioridad, activa, porDefecto, version,
//     condiciones: [{ tipo: 'MONTO', operador, valor: number, moneda }],
//     pasos: [ [ aprobador, ... ], ... ] }          ← cada sub-lista es un paso; sus aprobadores van en paralelo
//   aprobador: { tipo: 'ROL', rol, nombre } | { tipo: 'SECTOR', sectorId, nombre }  (+ sinAprobadores)

export const OPERADORES = {
  MAYOR: ['más de', '>'],
  MAYOR_IGUAL: ['desde', '≥'],
  MENOR: ['menos de', '<'],
  MENOR_IGUAL: ['hasta', '≤'],
}

/** Roles que pueden aprobar. El Admin no aprueba y el Solicitante tampoco (ROL_NO_APROBADOR). */
export const ROLES_APROBADORES = { SUPERVISOR: 'Supervisor', ENCARGADO: 'Encargado' }

const formatoNumero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const formatearNumero = (numero) => formatoNumero.format(numero)

const DIACRITICOS = /[̀-ͯ]/g
export const normalizarNombre = (texto) => String(texto).trim().toLocaleLowerCase('es').normalize('NFD').replace(DIACRITICOS, '')

/** "500.000" → 500000 · "1.500,50" → 1500.5 · "1.5" o vacío → NaN (el punto es de miles, no decimal). */
export function parsearMonto(texto) {
  const limpio = String(texto ?? '').trim()
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(limpio)) return NaN
  return Number(limpio.replace(/\./g, '').replace(',', '.'))
}

// ---------- Normalización de la API ----------

const nombreRol = (rol) => ROLES_APROBADORES[rol] ?? rol

export function normalizarRegla(cruda, sectores = []) {
  const sectorPorId = new Map(sectores.map((sector) => [sector.id, sector]))
  const grupos = new Map()
  for (const paso of [...(cruda.pasos ?? [])].sort((a, b) => a.orden - b.orden)) {
    const tipo = paso.tipoAprobador ?? paso.tipo
    const aprobador = tipo === 'ROL'
      ? { tipo, rol: paso.rol, nombre: nombreRol(paso.rol) }
      : { tipo: 'SECTOR', sectorId: paso.sectorId, nombre: sectorPorId.get(paso.sectorId)?.nombre ?? paso.aprobadorNombre ?? `Sector ${paso.sectorId}` }
    aprobador.sinAprobadores = Boolean(paso.sinAprobadores)
    grupos.set(paso.orden, [...(grupos.get(paso.orden) ?? []), aprobador])
  }
  return {
    id: cruda.id,
    nombre: cruda.nombre ?? '',
    prioridad: cruda.prioridad ?? 0,
    activa: Boolean(cruda.activa),
    porDefecto: Boolean(cruda.porDefecto),
    version: cruda.version,
    condiciones: (cruda.condiciones ?? []).map((condicion) => ({
      tipo: condicion.tipo ?? 'MONTO',
      operador: condicion.operador,
      valor: Number(condicion.valor ?? condicion.valorNumerico),
      moneda: condicion.moneda,
    })),
    pasos: [...grupos.values()],
  }
}

export const normalizarReglas = (lista, sectores) => (Array.isArray(lista) ? lista : (lista?.contenido ?? lista?.content ?? []))
  .map((regla) => normalizarRegla(regla, sectores))

/** Cuerpo de POST/PUT /admin/reglas. El paso N es el N-ésimo grupo; el mismo `orden` significa "en paralelo". */
export function cuerpoRegla(regla, cambios = {}) {
  const { nombre, prioridad, activa, version, condiciones, pasos } = { ...regla, ...cambios }
  return {
    nombre: nombre.trim(),
    prioridad,
    activa,
    version,
    condiciones: condiciones.map((condicion) => ({
      tipo: 'MONTO', operador: condicion.operador, valor: condicion.valor, moneda: condicion.moneda,
    })),
    pasos: pasos.flatMap((grupo, indice) => grupo.map((aprobador) => (aprobador.tipo === 'ROL'
      ? { orden: indice + 1, tipoAprobador: 'ROL', rol: aprobador.rol }
      : { orden: indice + 1, tipoAprobador: 'SECTOR', sectorId: aprobador.sectorId }))),
  }
}

// ---------- Textos ----------

export const textoCondicion = (condicion) => `${OPERADORES[condicion.operador]?.[1] ?? '?'} ${formatearNumero(condicion.valor)} ${condicion.moneda}`
export const fraseCondicion = (condicion) => `${OPERADORES[condicion.operador]?.[0] ?? '?'} ${formatearNumero(condicion.valor)} ${condicion.moneda}`

export const claveAprobador = (aprobador) => (aprobador.tipo === 'ROL' ? `R${aprobador.rol}` : `S${aprobador.sectorId}`)

export function aprobadorDesdeClave(clave, sectores) {
  if (clave.startsWith('R')) {
    const rol = clave.slice(1)
    return { tipo: 'ROL', rol, nombre: nombreRol(rol) }
  }
  const sectorId = Number(clave.slice(1))
  const sector = sectores.find((otro) => otro.id === sectorId)
  return { tipo: 'SECTOR', sectorId, nombre: sector?.nombre ?? `Sector ${sectorId}` }
}

/** ¿Nadie podría decidir este aprobador? Se sabe por la API (reglas guardadas) o por el conteo del sector (borrador). */
export function sinGente(aprobador, sectores = []) {
  if (aprobador.sinAprobadores) return true
  if (aprobador.tipo !== 'SECTOR') return false
  const usuarios = sectores.find((sector) => sector.id === aprobador.sectorId)?.usuarios
  return typeof usuarios === 'number' && usuarios === 0
}

export const aprobadoresSinGente = (regla, sectores) => regla.pasos.flat().filter((aprobador) => sinGente(aprobador, sectores))

// ---------- Orden y alertas ----------

export const ordenarReglas = (reglas) => [...reglas].sort((a, b) => a.prioridad - b.prioridad || a.id - b.id)

const firmaCondiciones = (regla) => JSON.stringify(regla.condiciones.map((c) => [c.operador, c.valor, c.moneda]).sort())

/** Otra regla activa, anterior y con las mismas condiciones: esta nunca se llegaría a aplicar. */
export function reglaQueLaTapa(regla, reglas) {
  if (!regla.activa || regla.porDefecto) return undefined
  return reglas.find((otra) => otra.id !== regla.id && otra.activa && !otra.porDefecto
    && (otra.prioridad < regla.prioridad || (otra.prioridad === regla.prioridad && otra.id < regla.id))
    && firmaCondiciones(otra) === firmaCondiciones(regla))
}

// ---------- Motor de prueba (mismo criterio que MotorDeReglas / EvaluadorMonto del backend) ----------

function cumple(condicion, monto, moneda) {
  if (condicion.moneda !== moneda) return { ok: false, por: `es en ${condicion.moneda} y el ítem en ${moneda}` }
  const ok = {
    MAYOR: monto > condicion.valor,
    MAYOR_IGUAL: monto >= condicion.valor,
    MENOR: monto < condicion.valor,
    MENOR_IGUAL: monto <= condicion.valor,
  }[condicion.operador]
  return { ok, por: ok ? '' : `${formatearNumero(monto)} no es ${OPERADORES[condicion.operador][0]} ${formatearNumero(condicion.valor)}` }
}

/** Recorre las reglas por prioridad y devuelve la primera que se cumple, más las que se descartaron antes y por qué. */
export function evaluar(reglas, monto, moneda) {
  const descartes = []
  for (const regla of ordenarReglas(reglas)) {
    if (!regla.activa) {
      descartes.push({ regla, por: 'está desactivada' })
      continue
    }
    const fallo = regla.condiciones.map((condicion) => cumple(condicion, monto, moneda)).find((resultado) => !resultado.ok)
    if (fallo) {
      descartes.push({ regla, por: fallo.por })
      continue
    }
    return { elegida: regla, descartes }
  }
  return { elegida: null, descartes }
}

/** Prueba un monto (texto) contra una lista de reglas. `null` si el monto no es válido. */
export function probar(reglas, prueba) {
  const monto = parsearMonto(prueba.monto)
  return Number.isNaN(monto) ? null : evaluar(reglas, monto, prueba.moneda)
}

// ---------- Borrador (lo que se edita) ----------

const copiarPasos = (pasos) => pasos.map((grupo) => grupo.map((aprobador) => ({ ...aprobador })))

export function aBorrador(regla) {
  return {
    ...regla,
    nueva: false,
    condiciones: regla.condiciones.map((condicion) => ({ ...condicion, valor: formatearNumero(condicion.valor) })),
    pasos: copiarPasos(regla.pasos),
  }
}

export function borradorNuevo(reglas) {
  const mayor = Math.max(0, ...reglas.filter((regla) => !regla.porDefecto).map((regla) => regla.prioridad))
  return {
    id: null,
    nombre: '',
    prioridad: mayor + 10,
    activa: true,
    porDefecto: false,
    version: undefined,
    nueva: true,
    condiciones: [{ tipo: 'MONTO', operador: 'MAYOR', valor: '', moneda: 'ARS' }],
    pasos: [[{ tipo: 'ROL', rol: 'SUPERVISOR', nombre: nombreRol('SUPERVISOR') }]],
  }
}

/** El borrador como regla "de verdad": montos numéricos, sin pasos vacíos. Sirve para el probador y para guardar. */
export function borradorARegla(borrador) {
  return {
    ...borrador,
    id: borrador.id ?? 0,
    nombre: borrador.nombre.trim() || 'Regla nueva',
    condiciones: borrador.condiciones.map((condicion) => ({ ...condicion, valor: parsearMonto(condicion.valor) || 0 })),
    pasos: borrador.pasos.filter((grupo) => grupo.length > 0),
  }
}

export const firmaBorrador = (borrador) => JSON.stringify({
  nombre: borrador.nombre, activa: borrador.activa, condiciones: borrador.condiciones, pasos: borrador.pasos,
})

/** Mismas reglas de T23.3, para avisar antes de pegarle al backend (el backend igual las vuelve a validar). */
export function validarBorrador(borrador, reglas, sectores) {
  const errores = { condiciones: {}, pasos: {} }
  const nombre = borrador.nombre.trim()
  if (!nombre) errores.nombre = 'Poné un nombre que explique cuándo se aplica. Ej: "Más de 500.000 ARS".'
  else if (nombre.length > 120) errores.nombre = 'Máximo 120 caracteres.'
  else if (reglas.some((regla) => regla.id !== borrador.id && normalizarNombre(regla.nombre) === normalizarNombre(nombre))) {
    errores.nombre = 'Ya hay una regla con ese nombre.'
  }

  borrador.condiciones.forEach((condicion, indice) => {
    if (!(parsearMonto(condicion.valor) > 0)) errores.condiciones[indice] = 'El monto tiene que ser mayor a 0. Usá punto para los miles y coma para los decimales.'
  })
  if (!borrador.porDefecto && borrador.condiciones.length === 0) {
    errores.condicionesGeneral = 'Sin condiciones se cumpliría siempre y taparía a las de abajo. Solo la regla por defecto va sin condiciones.'
  }

  const vistos = new Map()
  borrador.pasos.forEach((grupo, indice) => grupo.forEach((aprobador) => {
    const clave = claveAprobador(aprobador)
    if (vistos.has(clave)) {
      errores.pasos[indice] = { codigo: 'APROBADOR_REPETIDO', mensaje: `${aprobador.nombre} ya está en el paso ${vistos.get(clave) + 1}: no se puede repetir.` }
    } else if (sinGente(aprobador, sectores) && borrador.activa && !errores.pasos[indice]) {
      errores.pasos[indice] = { codigo: 'SIN_APROBADORES', mensaje: `${aprobador.nombre} no tiene usuarios activos: nadie podría aprobar este paso.` }
    }
    vistos.set(clave, indice)
  }))
  if (borrador.porDefecto && !borrador.pasos.some((grupo) => grupo.length > 0)) {
    errores.pasosGeneral = { codigo: 'REGLA_POR_DEFECTO_SIN_PASOS', mensaje: 'La regla por defecto necesita al menos un paso.' }
  }

  errores.hay = Boolean(errores.nombre || errores.condicionesGeneral || errores.pasosGeneral
    || Object.keys(errores.condiciones).length || Object.keys(errores.pasos).length)
  return errores
}

// ---------- Operaciones sobre los pasos (inmutables) ----------

/** Saca un aprobador; si el paso queda vacío, se quita y la numeración se reacomoda. */
export function quitarAprobador(pasos, paso, indice) {
  return copiarPasos(pasos).map((grupo, i) => (i === paso ? grupo.filter((_, k) => k !== indice) : grupo)).filter((grupo) => grupo.length > 0)
}

export function agregarAprobador(pasos, paso, aprobador) {
  return copiarPasos(pasos).map((grupo, i) => (i === paso ? [...grupo, aprobador] : grupo))
}

export const agregarPaso = (pasos, aprobador) => [...copiarPasos(pasos), [aprobador]]

/** Mueve un aprobador a otro paso (`{ a }`) o a un paso nuevo en esa posición (`{ nuevo }`). `fin` es el paso donde quedó. */
export function moverAprobador(pasos, de, indice, destino) {
  const copia = copiarPasos(pasos)
  const [aprobador] = copia[de].splice(indice, 1)
  let grupoDestino
  if (destino.nuevo != null) {
    grupoDestino = [aprobador]
    copia.splice(destino.nuevo, 0, grupoDestino)
  } else {
    grupoDestino = copia[destino.a]
    grupoDestino.push(aprobador)
  }
  const resultado = copia.filter((grupo) => grupo.length > 0)
  return { pasos: resultado, fin: resultado.indexOf(grupoDestino) }
}

/** Mueve el paso `de` a la posición `a` (índice final deseado). */
export function moverPaso(pasos, de, a) {
  const copia = copiarPasos(pasos)
  const [grupo] = copia.splice(de, 1)
  copia.splice(a, 0, grupo)
  return copia
}
