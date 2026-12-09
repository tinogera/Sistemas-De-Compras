import { useEffect, useState } from 'react'
import { resumenAprobaciones } from '../api/aprobaciones.js'
import { listarCategorias } from '../api/catalogo.js'
import { listarBandeja } from '../api/compras.js'
import { listarOrdenes } from '../api/ordenes.js'

export function useResumenInicio(rol, consultarCompras) {
  const [aprobaciones, setAprobaciones] = useState({})
  const [compras, setCompras] = useState({})
  const [intento, setIntento] = useState(0)
  const consultaAprobaciones = rol === 'SOLICITANTE' || rol === 'SUPERVISOR'
  const consultaCompras = rol === 'ENCARGADO' && consultarCompras

  useEffect(() => {
    if (!consultaAprobaciones) return
    let vigente = true
    resumenAprobaciones().then((datos) => {
      if (vigente) setAprobaciones({ datos })
    }).catch((error) => {
      if (vigente) setAprobaciones({ error })
    })
    return () => { vigente = false }
  }, [consultaAprobaciones, intento])

  useEffect(() => {
    if (!consultaCompras) return
    let vigente = true
    Promise.allSettled([
      listarBandeja({ estado: 'PENDIENTE', size: 1 }),
      listarOrdenes({ estado: 'GENERADA', size: 1 }),
      listarCategorias({ estado: 'NUEVA', size: 1 }),
    ]).then(([bandeja, ordenes, categorias]) => {
      if (!vigente) return
      setCompras({
        bandeja: bandeja.value?.totalElementos,
        ordenes: ordenes.value?.totalElementos,
        categorias: categorias.value?.totalElementos,
        error: bandeja.reason ?? ordenes.reason ?? categorias.reason,
      })
    })
    return () => { vigente = false }
  }, [consultaCompras, intento])

  return {
    esAprobador: aprobaciones.datos?.esAprobador,
    contadores: {
      aprobaciones: aprobaciones.datos?.paraDecidir,
      bandeja: compras.bandeja,
      ordenes: compras.ordenes,
      categorias: compras.categorias,
    },
    error: aprobaciones.error ?? compras.error,
    cargando: (consultaAprobaciones && !aprobaciones.datos && !aprobaciones.error)
      || (consultaCompras && !compras.error && compras.bandeja == null),
    /** Vuelve a pedir los contadores sin vaciarlos (para después de una acción que los cambia). */
    actualizar() {
      setIntento((actual) => actual + 1)
    },
    reintentar() {
      setAprobaciones({})
      setCompras({})
      setIntento((actual) => actual + 1)
    },
  }
}
