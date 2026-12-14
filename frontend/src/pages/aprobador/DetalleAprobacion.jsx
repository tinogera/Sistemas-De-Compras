import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { aprobarPaso, obtenerAprobacion, rechazarPaso } from '../../api/aprobaciones.js'
import { descargarAdjuntoItem, listarAdjuntosItem } from '../../api/solicitudes.js'
import { useAuth } from '../../auth/useAuth.js'
import EstadoPeticion from '../../components/EstadoPeticion.jsx'
import { AvisoAprobacion, Insignia, Urgencia } from '../../components/InsigniasAprobacion.jsx'
import PaginaEstado from '../../components/PaginaEstado.jsx'
import PasosAprobacion from '../../components/PasosAprobacion.jsx'
import Toasts from '../../components/Toasts.jsx'
import { useToasts } from '../../hooks/useToasts.js'
import { useRecargaEnVivo } from '../../tiempoReal/useTiempoReal.js'
import { agruparPasos, diasVencida, fechaCorta, formatearMonto, normalizarDetalle } from '../../utils/aprobacion.js'
import '../../components/aprobaciones.css'
import { DialogoAprobar, DialogoRechazar } from './DialogosDecision.jsx'
import './DetalleAprobacion.css'

const ACTUALIZAR_CADA_MS = 15000
const CODIGOS_RECARGAR = ['PASO_NO_ACTIVO', 'APROBACION_CERRADA']

const monto = (valor, moneda) => `${moneda} ${formatearMonto(valor)}`
const nombres = (pasos) => pasos.map((p) => p.aprobadorNombre).join(' y ')

function diferencia(estimado, total) {
  const dif = total - estimado
  const pct = estimado ? (dif / estimado) * 100 : 0
  return { dif, pct: pct.toLocaleString('es-AR', { maximumFractionDigits: 1 }) }
}

function TextoCambio({ cambio }) {
  const { anterior, nuevo } = cambio
  if (anterior.monto === null) return <>Compras cargó el total: <b>{monto(nuevo.monto, nuevo.moneda)}</b>.</>
  const mismaMoneda = anterior.moneda === nuevo.moneda
  const dif = nuevo.monto - anterior.monto
  return (
    <>
      El total pasó de <b>{monto(anterior.monto, anterior.moneda)}</b> a <b>{monto(nuevo.monto, nuevo.moneda)}</b>
      {mismaMoneda && <> ({dif >= 0 ? '+' : '−'}{formatearMonto(Math.abs(dif))})</>}.
    </>
  )
}

function PrecioComparado({ detalle, destello }) {
  const hayTotal = detalle.precioTotal !== null
  const mismaMoneda = detalle.monedaEstimada === detalle.monedaTotal
  const calculo = hayTotal && detalle.precioEstimado !== null && mismaMoneda ? diferencia(detalle.precioEstimado, detalle.precioTotal) : null
  return (
    <div className={`ap-precio-cmp ${destello ? 'ap-is-cambio' : ''}`} key={destello}>
      <div>
        <span className="ap-precio-cmp__lbl">ESTIMADO</span>
        <div className="ap-precio-cmp__valor">
          {detalle.precioEstimado === null ? '—' : <><small>{detalle.monedaEstimada}</small>{formatearMonto(detalle.precioEstimado)}</>}
        </div>
      </div>
      <div className="ap-precio-cmp__total">
        <span className="ap-precio-cmp__lbl">TOTAL <span className="ap-envivo" title="Se actualiza solo"><i aria-hidden="true" />EN VIVO</span></span>
        {hayTotal
          ? <div className="ap-precio-cmp__valor"><small>{detalle.monedaTotal}</small>{formatearMonto(detalle.precioTotal)}</div>
          : <p className="ap-precio-cmp__vacio">Compras todavía no cargó el total.</p>}
      </div>
      {calculo && (
        <div className={`ap-precio-cmp__dif ${calculo.dif < 0 ? 'ap-precio-cmp__dif--baja' : ''}`}>
          {calculo.dif >= 0 ? '▲ +' : '▼ '}{calculo.pct} % sobre lo estimado ({detalle.monedaTotal} {formatearMonto(Math.abs(calculo.dif))})
        </div>
      )}
    </div>
  )
}

function TarjetaDecision({ detalle, grupos, usuario, pasoMio, bloqueado, aviso, cambio, onEntendido, onAprobar, onRechazar, contador }) {
  const volver = (
    <Link className="ap-btn ap-btn--secundario ap-btn--ancho" style={{ marginTop: 16 }} to="/aprobaciones">
      {contador > 0 ? `Volver a Para decidir (${contador})` : 'Volver a Aprobaciones'}
    </Link>
  )

  if (pasoMio) {
    const grupo = grupos.find((g) => g.includes(pasoMio))
    const otros = grupo.filter((p) => p !== pasoMio)
    const siguiente = grupos[grupos.indexOf(grupo) + 1]
    const yaAprobaron = otros.length > 0 && otros.every((p) => p.estado === 'APROBADO')
    return (
      <section className="ap-card ap-decision" aria-labelledby="ap-dec-t">
        <div className="ap-card__cuerpo">
          <span className="ap-decision__eyebrow"><span className="ap-pulso" aria-hidden="true" />TE TOCA DECIDIR</span>
          <h2 className="ap-decision__titulo" id="ap-dec-t">Paso {pasoMio.orden} · {pasoMio.aprobadorNombre}</h2>
          <p className="ap-decision__texto">
            {otros.length > 0 && <>En paralelo con {nombres(otros)}{yaAprobaron ? ' (ya aprobó)' : ''}. </>}
            {siguiente ? `Si aprobás, pasa al paso ${siguiente[0].orden}: ${nombres(siguiente)}.` : 'Si aprobás y no falta nadie más, el ítem queda aprobado y Compras puede comprarlo.'}
          </p>
          <div style={{ marginTop: 16 }}><PrecioComparado detalle={detalle} destello={cambio?.id ?? 0} /></div>
          {cambio && (
            <div style={{ marginTop: 14 }}>
              <AvisoAprobacion
                titulo="El precio cambió"
                accion={<button type="button" className="ap-btn ap-btn--secundario ap-btn--chico" onClick={onEntendido}>Entendido</button>}
              >
                <TextoCambio cambio={cambio} /> Revisalo antes de decidir.
              </AvisoAprobacion>
            </div>
          )}
          {aviso && <div style={{ marginTop: 14 }}>{aviso}</div>}
          <div className="ap-decision__botones">
            <button type="button" className="ap-btn ap-btn--peligro-borde ap-btn--grande" disabled={bloqueado} onClick={onRechazar}>Rechazar</button>
            <button type="button" className="ap-btn ap-btn--acento ap-btn--grande" disabled={bloqueado} onClick={onAprobar}>Aprobar</button>
          </div>
          <p className="ap-decision__nota">Rechazar pide un motivo. Las dos decisiones quedan en el historial.</p>
        </div>
      </section>
    )
  }

  const esPropio = detalle.esPedidoPropio || (detalle.solicitanteId !== null && detalle.solicitanteId === usuario.id)
  if (esPropio) {
    return (
      <section className="ap-card ap-decision ap-decision--neutra"><div className="ap-card__cuerpo">
        <span className="ap-decision__eyebrow">NO PODÉS DECIDIR</span>
        <h2 className="ap-decision__titulo">Es tu propio pedido</h2>
        <p className="ap-decision__texto">Nadie decide sobre su propio pedido. El paso queda para otra persona de tu mismo nivel.</p>
        <div style={{ marginTop: 12 }}><span className="ap-codigo">PEDIDO_PROPIO</span></div>
      </div></section>
    )
  }

  const decidido = detalle.pasos.find((p) => p.decididoPorNombre && (p.decididoPorId === usuario.id || (p.decididoPorId === null && p.decididoPorNombre === usuario.nombre)))
  if (decidido) {
    const rechazo = decidido.estado === 'RECHAZADO'
    return (
      <section className={`ap-card ap-decision ${rechazo ? 'ap-decision--rechazada' : 'ap-decision--hecha'}`}><div className="ap-card__cuerpo">
        <span className="ap-decision__eyebrow">YA DECIDISTE</span>
        <h2 className="ap-decision__titulo">{rechazo ? 'Rechazaste el ítem' : `Aprobaste el paso ${decidido.orden}`}</h2>
        <p className="ap-decision__texto">
          {rechazo ? 'El solicitante y Compras ven tu motivo. Los pasos que faltaban quedaron Omitidos.'
            : detalle.estado === 'APROBADA' ? 'La cadena terminó: el ítem está aprobado y Compras puede comprarlo.'
              : 'Falta que decidan los demás pasos. Te avisamos si algo cambia.'}
        </p>
        {volver}
      </div></section>
    )
  }

  const futuro = detalle.pasos.find((p) => p.mio && p.estado === 'PENDIENTE')
  const activos = detalle.pasos.filter((p) => p.activo)
  const enCurso = detalle.estado === 'EN_CURSO'
  const titulo = futuro ? `Estás en el paso ${futuro.orden}` : enCurso && activos.length ? `Todavía le toca a ${nombres(activos)}` : 'Solo lectura'
  const previos = futuro ? grupos.find((g) => g[0].orden === futuro.orden - 1) : null
  return (
    <section className="ap-card ap-decision ap-decision--neutra"><div className="ap-card__cuerpo">
      <span className="ap-decision__eyebrow">{enCurso ? 'AÚN NO TE TOCA' : 'SOLO LECTURA'}</span>
      <h2 className="ap-decision__titulo">{titulo}</h2>
      <p className="ap-decision__texto">
        {futuro && previos ? `Se habilita cuando ${nombres(previos)} aprueben el paso ${futuro.orden - 1}. Mientras tanto lo ves en modo lectura.`
          : enCurso ? 'Mientras tanto lo ves en modo lectura.' : 'La cadena ya terminó. Lo ves en modo lectura.'}
      </p>
      {enCurso && <div style={{ marginTop: 12 }}><span className="ap-codigo">PASO_NO_ACTIVO</span></div>}
    </div></section>
  )
}

function Adjuntos({ itemId }) {
  const [estado, setEstado] = useState(null)
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    let vigente = true
    listarAdjuntosItem(itemId)
      .then((datos) => { if (vigente) setEstado({ itemId, lista: Array.isArray(datos) ? datos : datos?.contenido ?? [] }) })
      .catch(() => { if (vigente) setEstado({ itemId, lista: [], error: true }) })
    return () => { vigente = false }
  }, [itemId])

  async function ver(adjunto) {
    setFallo(false)
    try {
      const archivo = await descargarAdjuntoItem(adjunto.id)
      const url = URL.createObjectURL(archivo)
      window.open(url, '_blank', 'noopener')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch {
      setFallo(true)
    }
  }

  if (estado?.itemId !== itemId) return <p className="ap-decision__nota" role="status">Cargando adjuntos…</p>
  if (estado.error) return <p className="ap-decision__nota">No pudimos cargar los adjuntos.</p>
  if (!estado.lista.length) return <p className="ap-decision__nota">Este ítem no tiene adjuntos.</p>
  return (
    <>
      <ul className="ap-adjuntos">
        {estado.lista.map((a) => {
          const nombre = a.nombreOriginal ?? a.nombreArchivo ?? a.nombre ?? 'archivo'
          const bytes = a.tamanio ?? a.tamano ?? a.size
          const extension = nombre.split('.').pop().toUpperCase().slice(0, 4)
          return (
            <li key={a.id} className="ap-adjunto">
              <span className={`ap-adjunto__tipo ${['JPG', 'JPEG', 'PNG'].includes(extension) ? 'ap-adjunto__tipo--img' : ''}`} aria-hidden="true">{extension}</span>
              <div className="ap-adjunto__info">
                <strong>{nombre}</strong>
                {bytes ? <span>{(bytes / 1048576).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB</span> : null}
              </div>
              <button type="button" className="ap-btn ap-btn--fantasma ap-btn--chico" aria-label={`Ver ${nombre}`} onClick={() => ver(a)}>Ver</button>
            </li>
          )
        })}
      </ul>
      {fallo && <p className="ap-campo__error" role="alert" style={{ marginTop: 8 }}>No se pudo abrir el archivo. Probá de nuevo.</p>}
    </>
  )
}

export default function DetalleAprobacion() {
  const { itemId } = useParams()
  const { usuario } = useAuth()
  const { resumen } = useOutletContext() ?? {}
  const { toasts, toast: avisar, cerrar } = useToasts()

  const [consulta, setConsulta] = useState(null)
  const [intento, setIntento] = useState(0)
  const [cambio, setCambio] = useState(null)
  const [avisoDecision, setAvisoDecision] = useState(null)
  const [dialogo, setDialogo] = useState(null) // 'aprobar' | 'rechazar' | null
  const [enviando, setEnviando] = useState(false)
  const [errorDialogo, setErrorDialogo] = useState(null)
  const ultimoPrecio = useRef(null)
  const ocupado = useRef(false)
  const contadorCambios = useRef(0)
  const traerEnSilencio = useRef(null)

  useEffect(() => { ocupado.current = enviando || dialogo !== null }, [enviando, dialogo])

  // Carga inicial y actualización periódica: así el aprobador ve cambiar el precio cuando Compras lo carga.
  useEffect(() => {
    const control = new AbortController()
    const traer = (silencioso) => obtenerAprobacion(itemId, { signal: control.signal })
      .then((datos) => {
        const detalle = normalizarDetalle(datos)
        const actual = { itemId, monto: detalle.precioTotal, moneda: detalle.monedaTotal }
        const previo = ultimoPrecio.current
        if (previo?.itemId === itemId && (previo.monto !== actual.monto || previo.moneda !== actual.moneda)) {
          if (actual.monto !== null) {
            contadorCambios.current += 1
            setCambio({ id: contadorCambios.current, anterior: previo, nuevo: actual })
            avisar('info', 'El precio total cambió', previo.monto === null ? `Compras cargó ${monto(actual.monto, actual.moneda)}.` : `Ahora es ${monto(actual.monto, actual.moneda)}. Revisalo antes de decidir.`)
          }
        }
        ultimoPrecio.current = actual
        setConsulta({ itemId, detalle })
      })
      .catch((error) => {
        if (control.signal.aborted) return
        if (!silencioso || error.status === 404 || error.status === 403) setConsulta({ itemId, error })
      })
    traer(false)
    traerEnSilencio.current = () => traer(true)
    const reloj = setInterval(() => { if (!document.hidden && !ocupado.current) traer(true) }, ACTUALIZAR_CADA_MS)
    return () => { control.abort(); clearInterval(reloj) }
  }, [itemId, intento, avisar])

  const recargar = () => setIntento((n) => n + 1)

  // Tiempo real: si cambia el precio o la cadena de este ítem, se recarga enseguida (aunque el diálogo esté
  // abierto) para que el aprobador vea el aviso antes de decidir.
  useRecargaEnVivo((senal) => String(senal.itemId) === String(itemId), () => traerEnSilencio.current?.())

  async function decidir(accion, paso, motivo) {
    setEnviando(true)
    setErrorDialogo(null)
    try {
      if (accion === 'aprobar') await aprobarPaso(paso.id, paso.version)
      else await rechazarPaso(paso.id, motivo, paso.version)
      setDialogo(null)
      setAvisoDecision(null)
      setCambio(null)
      avisar('exito', accion === 'aprobar' ? `Aprobaste el paso ${paso.orden}` : 'Rechazaste el ítem',
        accion === 'aprobar' ? 'La cadena avanza con tu aprobación.' : 'El solicitante ya puede ver tu motivo.')
      recargar()
      resumen?.reintentar?.()
    } catch (error) {
      if (error.status === 409) {
        setDialogo(null)
        setAvisoDecision({ tipo: undefined, titulo: 'Otra persona ya decidió este paso', texto: 'Recargá la página para ver cómo quedó.', codigo: `${error.codigo} · 409`, bloquea: true })
      } else if (error.status === 422 && CODIGOS_RECARGAR.includes(error.codigo)) {
        setDialogo(null)
        setAvisoDecision({ tipo: 'info', titulo: error.mensaje, texto: 'Actualizamos la pantalla con el estado actual.', codigo: error.codigo, bloquea: false })
        recargar()
      } else {
        setErrorDialogo(error)
      }
    } finally {
      setEnviando(false)
    }
  }

  if (consulta?.itemId !== itemId) return <main className="ap-pagina ap-pagina--detalle" aria-busy="true"><p role="status">Cargando…</p></main>
  if (consulta.error) {
    const error = consulta.error
    if (error.status === 404) return <PaginaEstado tipo="recurso" texto={error.mensaje} />
    if (error.status === 403) return <PaginaEstado tipo={403} texto={error.mensaje} />
    return <main className="ap-pagina ap-pagina--detalle"><EstadoPeticion error={error} reintentar={() => { setConsulta(null); recargar() }} /></main>
  }

  const detalle = consulta.detalle
  const grupos = agruparPasos(detalle.pasos)
  const pasoMio = detalle.pasos.find((p) => p.puedoDecidir) ?? null
  const grupoMio = pasoMio ? grupos.find((g) => g.includes(pasoMio)) : []
  const vencida = detalle.estado === 'EN_CURSO' ? diasVencida(detalle.fechaNecesaria) : 0
  const vistaMigas = pasoMio ? ['para-decidir', 'Para decidir']
    : detalle.pasos.some((p) => p.decididoPorNombre && p.decididoPorId === usuario.id) ? ['decididas', 'Decididas'] : ['en-curso', 'En curso']

  const aviso = avisoDecision && (
    <AvisoAprobacion
      tipo={avisoDecision.tipo} titulo={avisoDecision.titulo} codigo={avisoDecision.codigo}
      accion={avisoDecision.bloquea
        ? <button type="button" className="ap-btn ap-btn--secundario ap-btn--chico" onClick={() => { setAvisoDecision(null); recargar() }}>Recargar</button>
        : <button type="button" className="ap-btn ap-btn--secundario ap-btn--chico" onClick={() => setAvisoDecision(null)}>Entendido</button>}
    >{avisoDecision.texto}</AvisoAprobacion>
  )

  return (
    <main className="ap-pagina ap-pagina--detalle">
      <nav className="ap-migas" aria-label="Ubicación">
        <Link to="/aprobaciones">Aprobaciones</Link><span aria-hidden="true">/</span>
        <Link to={`/aprobaciones?vista=${vistaMigas[0]}`}>{vistaMigas[1]}</Link><span aria-hidden="true">/</span>
        <span className="ap-num">Ítem #{detalle.itemId}</span>
      </nav>

      <div className="ap-cabecera">
        <div className="ap-cabecera__titulo">
          <h1 className="ap-titulo ap-titulo--detalle">{detalle.detalle} <small className="ap-num">× {detalle.cantidad}</small></h1>
          <Insignia clave={detalle.estado} />
        </div>
        <dl className="ap-meta">
          <div><dt>Solicitud</dt><dd><Link to={`/solicitudes/${detalle.solicitudId}`} className="ap-num">#{detalle.solicitudId}</Link></dd></div>
          <div><dt>Pidió</dt><dd>{detalle.solicitante}{detalle.sector && ` · ${detalle.sector}`}</dd></div>
          <div><dt>Urgencia</dt><dd><Urgencia valor={detalle.urgencia} /></dd></div>
          <div>
            <dt>Necesaria</dt>
            <dd><span className="ap-num">{fechaCorta(detalle.fechaNecesaria)}</span>{vencida > 0 && <span className="ap-vencida">vencida hace {vencida} {vencida === 1 ? 'día' : 'días'}</span>}</dd>
          </div>
          {detalle.encargado && <div><dt>Gestiona</dt><dd>{detalle.encargado}</dd></div>}
        </dl>
      </div>

      <div className="ap-grilla">
        <div className="ap-columna">
          <section className="ap-card" aria-labelledby="ap-t-cadena">
            <div className="ap-card__cab"><h2 id="ap-t-cadena">Pasos de aprobación</h2></div>
            <div className="ap-card__cuerpo">
              <PasosAprobacion estado={detalle.estado} reglaNombre={detalle.reglaNombre} condicion={detalle.condicion} pasos={detalle.pasos} />
            </div>
          </section>

          <section className="ap-card" aria-labelledby="ap-t-item">
            <div className="ap-card__cab"><h2 id="ap-t-item">El ítem</h2></div>
            <div className="ap-card__cuerpo ap-dos">
              <div>
                <p className="ap-sub">Datos</p>
                <dl className="ap-datos">
                  {detalle.tipo && <><dt>Tipo</dt><dd>{detalle.tipo === 'SERVICIO' ? 'Servicio' : 'Producto'}</dd></>}
                  <dt>Categoría</dt><dd>{detalle.categoria ?? '—'}</dd>
                  <dt>Cantidad</dt><dd className="ap-num">{detalle.cantidad}</dd>
                  <dt>Proveedor elegido</dt><dd>{detalle.proveedor ?? 'Todavía sin elegir'}</dd>
                </dl>
                <p className="ap-sub" style={{ marginTop: 18 }}>Adjuntos del ítem</p>
                <Adjuntos itemId={detalle.itemId} />
              </div>
              <div>
                <p className="ap-sub">{detalle.cotizaciones.length ? 'Cotizaciones de Compras' : 'Proveedor'}</p>
                {detalle.cotizaciones.length > 0 ? (
                  <table className="ap-cotizaciones">
                    <thead><tr><th scope="col">PROVEEDOR</th><th scope="col" className="ap-der">TOTAL</th></tr></thead>
                    <tbody>
                      {detalle.cotizaciones.map((c, i) => {
                        const elegida = c.elegida ?? (c.proveedorNombre ?? c.proveedor) === detalle.proveedor
                        const total = c.precioTotal ?? c.total ?? c.monto
                        return (
                          <tr key={c.id ?? i} className={elegida ? 'ap-elegida' : undefined}>
                            <td>{c.proveedorNombre ?? c.proveedor}{elegida && <span className="ap-elegida-tag">ELEGIDA</span>}</td>
                            <td className="ap-der ap-num">{total == null ? '—' : monto(Number(total), c.moneda ?? detalle.monedaTotal)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ fontSize: 14, color: 'var(--texto-2)' }}>
                    {detalle.proveedor ? <>Compras eligió a <b style={{ color: 'var(--texto)' }}>{detalle.proveedor}</b>.</> : 'Compras todavía no eligió proveedor.'}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside className="ap-lateral">
          <TarjetaDecision
            detalle={detalle} grupos={grupos} usuario={usuario} pasoMio={pasoMio} cambio={cambio} aviso={aviso}
            bloqueado={Boolean(avisoDecision?.bloquea)} contador={resumen?.contadores?.aprobaciones}
            onEntendido={() => setCambio(null)}
            onAprobar={() => { setErrorDialogo(null); setDialogo('aprobar') }}
            onRechazar={() => { setErrorDialogo(null); setDialogo('rechazar') }}
          />
          {!pasoMio && (
            <section className="ap-card"><div className="ap-card__cuerpo">
              <p className="ap-sub">Precio</p>
              <PrecioComparado detalle={detalle} destello={cambio?.id ?? 0} />
              {cambio && !pasoMio && <div style={{ marginTop: 12 }}>{avisoSinDecision(cambio, () => setCambio(null))}</div>}
            </div></section>
          )}
        </aside>
      </div>

      <DialogoAprobar
        abierto={dialogo === 'aprobar'} paso={pasoMio} grupo={grupoMio} detalle={detalle} enviando={enviando} error={errorDialogo}
        onCerrar={() => setDialogo(null)} onConfirmar={() => decidir('aprobar', pasoMio)}
      />
      <DialogoRechazar
        abierto={dialogo === 'rechazar'} enviando={enviando} error={errorDialogo}
        onCerrar={() => setDialogo(null)} onConfirmar={(motivo) => decidir('rechazar', pasoMio, motivo)}
      />
      <Toasts toasts={toasts} onCerrar={cerrar} />
    </main>
  )
}

function avisoSinDecision(cambio, cerrar) {
  return (
    <AvisoAprobacion
      tipo="info" titulo="El precio cambió"
      accion={<button type="button" className="ap-btn ap-btn--secundario ap-btn--chico" onClick={cerrar}>Entendido</button>}
    >
      <TextoCambio cambio={cambio} />
    </AvisoAprobacion>
  )
}
