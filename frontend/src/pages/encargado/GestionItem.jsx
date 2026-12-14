import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router';
import './ordenes.css'; // tokens y componentes compartidos
import './gestion.css';

import { descargarAdjuntoCotizacion, listarAdjuntosCotizacion } from '../../api/compras';
import { useAuth } from '../../auth/useAuth';
import { AvisoAjeno, AvisoCadena, AvisoConflicto, AvisoError } from '../../components/gestion/AvisosGestion';
import BarraAccionMovil from '../../components/gestion/BarraAccionMovil';
import { BloqueComprado, BloqueComprar } from '../../components/gestion/BloqueCompra';
import CabeceraItem from '../../components/gestion/CabeceraItem';
import ComparadorCotizaciones from '../../components/gestion/ComparadorCotizaciones';
import GestionEsqueleto from '../../components/gestion/GestionEsqueleto';
import ModalCotizacion from '../../components/gestion/ModalCotizacion';
import { ComprarModal, RechazarModal, ReinicioModal } from '../../components/gestion/ModalesDecision';
import PasosAprobacion from '../../components/gestion/PasosAprobacion';
import PedidoCard from '../../components/gestion/PedidoCard';
import PrecioItem from '../../components/gestion/PrecioItem';
import RecorridoItem from '../../components/gestion/RecorridoItem';
import EstadoVacio from '../../components/ordenes/EstadoVacio';
import ToastContainer from '../../components/ordenes/ToastContainer';
import { useGestionItem } from '../../hooks/useGestionItem';
import { useProveedoresActivos } from '../../hooks/useProveedoresActivos';
import { useToasts } from '../../hooks/useToasts';
import {
  NF, elegidaDe, explicarError, hayAprobados, hoy, pendientesDeCadena, puedeEditar, quienesActivos, resumenCadena,
} from '../../utils/gestion';
import { cx } from '../../utils/formato';

/** Pantalla de gestión de un ítem (/bandeja/:itemId): cotizar, fijar precio, seguir la aprobación y comprar. */
export default function GestionItem() {
  const { itemId } = useParams();
  const { usuario } = useAuth();
  const contexto = useOutletContext();
  const { toasts, toast, cerrar } = useToasts();
  const yo = useMemo(() => ({ id: usuario?.id, nombre: usuario?.nombre }), [usuario?.id, usuario?.nombre]);

  const [avisoCadena, setAvisoCadena] = useState(null);
  const [errorAccion, setErrorAccion] = useState(null);
  const [verVencidas, setVerVencidas] = useState(true);
  const [cotizando, setCotizando] = useState(null); // null cerrado · { proveedorId?, altaNueva? } abierto
  const [comprando, setComprando] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [reinicio, setReinicio] = useState(null); // { texto, accion }
  const [adjuntandoId, setAdjuntandoId] = useState(null);
  const [cambiandoGestor, setCambiandoGestor] = useState(false);
  const [recargando, setRecargando] = useState(false);
  const [flash, setFlash] = useState(0);
  const arriba = useRef(null);

  const gestion = useGestionItem(itemId, {
    alActualizar: ({ antes, despues }) => {
      const a = antes.item;
      const d = despues.item;
      if (d.estadoAprobacion === 'APROBADA' && a.estadoAprobacion !== 'APROBADA') {
        toast('exito', 'Aprobado por todos: ya podés comprar', d.detalle);
        setFlash((n) => n + 1);
        contexto?.resumen?.actualizar?.();
        return;
      }
      const antesN = pendientesDeCadena(antes.cadena);
      const despuesN = pendientesDeCadena(despues.cadena);
      if (antes.cadena && despuesN > antesN) {
        const aviso = {
          titulo: 'La cadena de aprobación pide más aprobaciones',
          texto: `Con el precio actual ahora aprueban: ${resumenCadena(despues.cadena)}.`,
        };
        setAvisoCadena(aviso);
        toast('aviso', aviso.titulo, aviso.texto);
      } else if (antes.cadena && despuesN < antesN && d.estadoAprobacion !== 'APROBADA') {
        toast('nuevo', 'Avanzó la aprobación', quienesActivos(despues.cadena) ? `Ahora le toca a ${quienesActivos(despues.cadena)}.` : d.detalle);
        setFlash((n) => n + 1);
      }
    },
  });
  const { item, sugeridos, cadena, estado, error, conflicto, cotizacionNueva } = gestion;

  useEffect(() => {
    document.title = `Gestión del ítem #${itemId} · Compras`;
  }, [itemId]);

  const editable = item ? puedeEditar(item, yo.id, conflicto) : false;
  const esMio = item ? item.encargadoId != null && item.encargadoId === yo.id : false;
  const otros = useProveedoresActivos(editable);
  const ahora = useMemo(() => hoy(), [item]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegida = item ? elegidaDe(item) : null;

  /* ---------- Helpers de acciones ---------- */
  const tras = (res) => {
    if (res.ok) {
      setErrorAccion(null);
      contexto?.resumen?.actualizar?.();
    } else if (!res.conflicto) {
      setErrorAccion(explicarError(res.error));
      arriba.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      arriba.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return res;
  };

  /** Si ya hay pasos aprobados, el cambio de precio pide confirmación: "la aprobación vuelve a empezar". */
  const conReinicio = (accion, texto) => {
    if (hayAprobados(cadena)) setReinicio({ texto, accion });
    else accion();
  };

  const abrirCotizacion = (inicial) => setCotizando(inicial ?? {});

  async function guardarCotizacion(datos, archivo) {
    const res = await gestion.cargarCotizacion(datos, archivo);
    if (res.conflicto) setCotizando(null);
    if (!res.ok) {
      if (res.error?.status === 422 || res.error?.status === 403) setErrorAccion(explicarError(res.error));
      return res;
    }
    tras(res);
    setCotizando(null);
    const prov = res.item?.cotizaciones.find((c) => c.id === res.id);
    toast('exito', 'Cotización cargada', prov ? `${prov.proveedor ?? ''} · ${prov.moneda} ${NF.format(prov.total)}`.replace(/^ · /, '') : undefined);
    if (res.adjuntoFallo) toast('info', 'No pudimos subir el presupuesto', 'La cotización quedó cargada: probá adjuntarlo con el clip.');
    return res;
  }

  async function elegirCotizacion(c) {
    conReinicio(async () => {
      const res = tras(await gestion.elegir(c.id));
      if (res.ok) {
        toast('nuevo', 'Precio fijado', `${c.proveedor} · ${c.moneda} ${NF.format(c.total)}.${res.cadena ? ` Se armó la cadena: ${resumenCadena(res.cadena)}.` : ''}`);
        setFlash((n) => n + 1);
      }
    }, `Vas a pasar a la cotización de ${c.proveedor} (${c.moneda} ${NF.format(c.total)}).`);
  }

  function quitarPrecio() {
    conReinicio(async () => {
      const res = tras(await gestion.quitarPrecio());
      if (res.ok) toast('info', 'Precio quitado', 'El ítem vuelve a evaluarse con el precio estimado.');
    }, 'Vas a quitar el precio total.');
  }

  function fijarPrecio(valor, moneda) {
    conReinicio(async () => {
      const res = tras(await gestion.fijarPrecio(valor, moneda));
      if (res.ok) {
        toast('nuevo', 'Precio fijado a mano', `${moneda} ${NF.format(valor)}.${res.cadena ? ` Se armó la cadena: ${resumenCadena(res.cadena)}.` : ''}`);
        setFlash((n) => n + 1);
      }
    }, `Vas a fijar ${moneda} ${NF.format(valor)} a mano.`);
  }

  async function adjuntar(c, archivo) {
    setAdjuntandoId(c.id);
    const res = await gestion.adjuntarPresupuesto(c.id, archivo);
    setAdjuntandoId(null);
    if (res.ok) toast('exito', 'Presupuesto adjuntado', `${archivo.name} · ${c.proveedor}`);
    else toast('error', 'No pudimos adjuntar el presupuesto', res.error?.mensaje ?? 'Probá de nuevo.');
  }

  async function verPresupuesto(c) {
    try {
      const adjuntos = await listarAdjuntosCotizacion(c.id);
      const primero = (Array.isArray(adjuntos) ? adjuntos : adjuntos?.contenido ?? [])[0];
      if (!primero) throw new Error('sin adjunto');
      const blob = await descargarAdjuntoCotizacion(primero.id);
      window.open(URL.createObjectURL(blob), '_blank', 'noopener');
    } catch {
      toast('error', 'No pudimos abrir el presupuesto', 'Probá de nuevo en un momento.');
    }
  }

  async function confirmarCompra(proveedorId) {
    const res = tras(await gestion.comprar(proveedorId));
    if (res.conflicto) setComprando(false);
    if (res.ok) {
      setComprando(false);
      setFlash((n) => n + 1);
      toast('exito', 'Compra registrada', `${res.item?.ordenNumero ? `Se sumó a la orden ${res.item.ordenNumero}. ` : 'Se sumó a una orden. '}${item.solicitante ?? 'El solicitante'} recibe el aviso.`);
    } else if (res.error?.status === 422) {
      setComprando(false); // el error ya se muestra arriba y la pantalla se recargó
    }
    return res;
  }

  async function guardarCorreccion(datos) {
    const antes = item.precioTotal;
    const res = tras(await gestion.corregirCompra(datos));
    if (res.ok) {
      setFlash((n) => n + 1);
      toast('exito', 'Compra actualizada',
        datos.precioTotal != null && datos.precioTotal !== antes
          ? `Total: ${item.monedaTotal} ${NF.format(antes)} → ${NF.format(datos.precioTotal)}${datos.montoEnvio != null ? ` · envío ${NF.format(datos.montoEnvio)}` : ''}`
          : `Envío: ${item.monedaTotal} ${NF.format(datos.montoEnvio ?? 0)}`);
    }
    return res;
  }

  async function confirmarRechazo(motivo) {
    const res = tras(await gestion.rechazar(motivo));
    if (res.conflicto) setRechazando(false);
    if (res.ok) {
      setRechazando(false);
      toast('info', 'Ítem rechazado', `${item.solicitante ?? 'El solicitante'} recibe el aviso con el motivo.`);
    } else if (res.error?.status === 422) setRechazando(false);
    return res;
  }

  async function quedarmeConElItem() {
    setCambiandoGestor(true);
    const sinTomar = item.estado === 'PENDIENTE' || item.encargadoId == null;
    const antes = item.encargadoNombre;
    const res = sinTomar ? await gestion.tomar() : await gestion.pasarmelo();
    setCambiandoGestor(false);
    if (res.ok) {
      tras(res);
      toast('exito', 'Ahora el ítem es tuyo', sinTomar ? 'Ya podés cotizarlo.' : `${antes ?? 'El otro Encargado'} recibe un aviso.`);
    } else if (res.yaAsignado) {
      toast('info', 'Otro Encargado lo tomó recién', 'Recargamos el ítem: si lo necesitás, pedilo con "Pasármelo".');
    } else {
      toast('error', 'No pudimos asignártelo', res.error?.mensaje ?? 'Probá de nuevo en un momento.');
    }
  }

  async function recargarItem() {
    setRecargando(true);
    const ok = await gestion.recargar();
    setRecargando(false);
    if (ok) {
      setErrorAccion(null);
      toast('info', 'Ítem actualizado', 'Ya ves la última versión.');
    }
  }

  /* ---------- Render ---------- */
  if (estado === 'cargando') {
    return <main className="pagina gestion"><GestionEsqueleto /></main>;
  }

  if (estado === 'error') {
    const noExiste = error?.status === 404;
    const prohibido = error?.status === 403;
    return (
      <main className="pagina gestion">
        <EstadoVacio icono={noExiste ? 'sinResultados' : 'error'} variante={noExiste ? undefined : 'error'}
          titulo={noExiste ? 'No encontramos este ítem' : prohibido ? 'No tenés acceso a este ítem' : 'No pudimos cargar el ítem'}
          texto={noExiste ? 'Puede que el número esté mal o que ya no exista.' : 'Puede ser un problema de conexión. Si sigue pasando, avisá a Sistemas.'}
          codigo={[error?.codigo, error?.status || null].filter(Boolean).join(' · ') || undefined}>
          {!noExiste && !prohibido && <button type="button" className="btn btn--secundario" onClick={() => gestion.recargar()}>Reintentar</button>}
          <Link to="/bandeja" className="btn btn--primario btn--link">Volver a la Bandeja</Link>
        </EstadoVacio>
      </main>
    );
  }

  const rechazado = item.estado === 'RECHAZADO';
  const comprado = item.estado === 'COMPRADO';
  const proveedorCompra = comprado
    ? (elegida?.proveedor ?? item.proveedorCompra
      ?? [...sugeridos, ...otros].find((p) => p.id === item.proveedorCompraId)?.razonSocial ?? null)
    : null;

  return (
    <main className="pagina gestion">
      <span ref={arriba} />
      <CabeceraItem item={item} yo={yo} ahora={ahora} />

      {conflicto && <AvisoConflicto onRecargar={recargarItem} recargando={recargando} />}
      {errorAccion && <AvisoError error={errorAccion} onCerrar={() => setErrorAccion(null)} />}
      {avisoCadena && <AvisoCadena aviso={avisoCadena} onCerrar={() => setAvisoCadena(null)} />}
      {!esMio && (item.estado === 'EN_COTIZACION' || item.estado === 'PENDIENTE') && (
        <AvisoAjeno item={item} ocupado={cambiandoGestor} onPasarmelo={quedarmeConElItem} />
      )}

      <RecorridoItem item={item} cadena={cadena} />

      <div className="grilla">
        <div className="columna">
          <ComparadorCotizaciones item={item} sugeridos={sugeridos} ahora={ahora} editable={editable}
            verVencidas={verVencidas} nuevaId={cotizacionNueva} adjuntandoId={adjuntandoId}
            onVerVencidas={setVerVencidas} onCargar={abrirCotizacion} onElegir={elegirCotizacion}
            onQuitar={quitarPrecio} onVerPresupuesto={verPresupuesto} onAdjuntar={adjuntar} />
          <PedidoCard item={item} />
        </div>

        <aside className="lateral" aria-label="Precio, aprobación y compra">
          {rechazado ? (
            <section className="card decision">
              <div className="card__cab"><h2>Resultado</h2></div>
              <div className="card__cuerpo">
                <div className="resultado resultado--no">
                  <strong>Rechazado{item.encargadoNombre ? ` por ${esMio ? yo.nombre : item.encargadoNombre}` : ''}</strong>
                  <span>{item.motivoRechazo}</span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--apagado)' }}>
                  {item.solicitante ?? 'El solicitante'} ya ve el motivo en la solicitud{' '}
                  <Link to={`/solicitudes/${item.solicitudId}`}>#{item.solicitudId}</Link>.
                </p>
              </div>
            </section>
          ) : (
            <section key={flash} className={cx('card decision', flash > 0 && 'is-flash')} id="card-decision">
              <div className="card__cab"><h2>Precio, aprobación y compra</h2></div>
              <div className="card__cuerpo">
                <PrecioItem item={item} elegida={elegida} editable={editable} ahora={ahora}
                  onFijar={fijarPrecio} onQuitar={quitarPrecio} />
                <div className="separador" />
                {cadena
                  ? <PasosAprobacion cadena={cadena} />
                  : (
                    <div>
                      <div className="sub">2 · Aprobación</div>
                      <div className="cadena__vacia">
                        Todavía no hay cadena. Se arma sola cuando fijás el precio, según las reglas de aprobación.
                      </div>
                    </div>
                  )}
                <div className="separador" />
                {comprado
                  ? <BloqueComprado item={item} proveedor={proveedorCompra} puedeCorregir={esMio && !conflicto} onGuardar={guardarCorreccion} />
                  : <BloqueComprar item={item} cadena={cadena} esMio={esMio} conflicto={conflicto} elegida={elegida}
                      ahora={ahora} onComprar={() => setComprando(true)} />}
                {item.estado === 'EN_COTIZACION' && esMio && (
                  <>
                    <div className="separador" />
                    <div className="enlaces">
                      <button type="button" className="enlace enlace--peligro" disabled={conflicto} onClick={() => setRechazando(true)}>
                        Rechazar el ítem…
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}
        </aside>
      </div>

      <BarraAccionMovil item={item} editable={editable} onCargar={abrirCotizacion} onComprar={() => setComprando(true)} />

      <ModalCotizacion abierto={cotizando != null} item={item} sugeridos={sugeridos} otros={otros} inicial={cotizando}
        onCerrar={() => setCotizando(null)} onGuardar={guardarCotizacion} onAltaRapida={gestion.altaRapidaProveedor} />
      <ComprarModal abierto={comprando} item={item} cadena={cadena} elegida={elegida} sugeridos={sugeridos} otros={otros}
        onCerrar={() => setComprando(false)} onConfirmar={confirmarCompra} />
      <RechazarModal abierto={rechazando} item={item} onCerrar={() => setRechazando(false)} onConfirmar={confirmarRechazo} />
      <ReinicioModal abierto={reinicio != null} texto={reinicio?.texto} onCerrar={() => setReinicio(null)}
        onConfirmar={() => {
          const { accion } = reinicio;
          setReinicio(null);
          accion();
        }} />
      <ToastContainer toasts={toasts} onCerrar={cerrar} />
    </main>
  );
}
