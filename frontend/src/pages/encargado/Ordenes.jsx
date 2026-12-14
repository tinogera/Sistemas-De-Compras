import { useEffect, useMemo, useRef, useState } from 'react';
import './ordenes.css';

import ConfirmarEnvioModal from '../../components/ordenes/ConfirmarEnvioModal';
import EstadoVacio from '../../components/ordenes/EstadoVacio';
import Filtros from '../../components/ordenes/Filtros';
import OrdenDetalle from '../../components/ordenes/OrdenDetalle';
import OrdenesTabla, { OrdenesTablaEsqueleto } from '../../components/ordenes/OrdenesTabla';
import Paginacion from '../../components/ordenes/Paginacion';
import Pestanias from '../../components/ordenes/Pestanias';
import Resumen from '../../components/ordenes/Resumen';
import ToastContainer from '../../components/ordenes/ToastContainer';
import { useOrdenes } from '../../hooks/useOrdenes';
import { useToasts } from '../../hooks/useToasts';
import * as api from '../../api/ordenes';

import { calcularResumen, filtrarOrdenes } from '../../utils/ordenes';

const POR_PAGINA = 8;
const FILTROS_INICIALES = { tab: 'GENERADA', buscar: '', prov: '', mon: '' };

/**
 * Pantalla de Órdenes.
 * Navegación inyectable (onVerSolicitud, onVerItem, hrefBandeja) para usarla con cualquier router.
 */
export default function OrdenesPage({
  onVerSolicitud = () => {},
  onVerItem = () => {},
  hrefBandeja = '/Ordenes',
}) {
  const { ordenes, estado, ahora, recargar, marcarOrdenEnviada } = useOrdenes();
  const { toasts, toast, cerrar } = useToasts();

  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [pagina, setPagina] = useState(1);
  const [abiertaId, setAbiertaId] = useState(null);
  const [aEnviarId, setAEnviarId] = useState(null);
  const [flashId, setFlashId] = useState(null);
  const timerFlash = useRef(null);
  useEffect(() => () => clearTimeout(timerFlash.current), []);

  const cambiarFiltros = (parcial) => {
    setFiltros((f) => ({ ...f, ...parcial }));
    setPagina(1);
  };

  const resumen = useMemo(() => calcularResumen(ordenes, ahora), [ordenes, ahora]);
  const proveedores = useMemo(
    () => [...new Set(ordenes.map((o) => o.proveedorRazonSocial))].sort(),
    [ordenes],
  );

  // Los conteos de las pestañas respetan búsqueda/proveedor/moneda pero no la pestaña
  const conteos = useMemo(() => {
    const base = filtrarOrdenes(ordenes, { ...filtros, tab: '' });
    return {
      todas: base.length,
      GENERADA: base.filter((o) => o.estado === 'GENERADA').length,
      ENVIADA: base.filter((o) => o.estado === 'ENVIADA').length,
    };
  }, [ordenes, filtros]);

  const lista = useMemo(() => filtrarOrdenes(ordenes, filtros), [ordenes, filtros]);
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(lista.length / POR_PAGINA)));
  const visibles = lista.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);

  const abierta = ordenes.find((o) => o.id === abiertaId) ?? null;
  const aEnviar = ordenes.find((o) => o.id === aEnviarId) ?? null;

  async function descargarPdf(orden) {
    try {
      await api.descargarPdf(orden);
    } catch {
      toast('info', 'No se pudo descargar el PDF', `Probá de nuevo con la orden OC-${orden.numero}.`);
    }
  }

  async function confirmarEnvio(id) {
    const res = await marcarOrdenEnviada(id);
    if (res.ok) {
      const orden = ordenes.find((o) => o.id === id);
      setAEnviarId(null);
      setFlashId(id);
      clearTimeout(timerFlash.current);
      timerFlash.current = setTimeout(() => setFlashId(null), 2500);
      if (orden) {
        toast('exito', `OC-${orden.numero} marcada como enviada`, `${orden.solicitanteNombre} ya lo ve en la solicitud #${orden.solicitudId}.`);
      }
    }
    return res;
  }

  function renderCuerpo() {
    if (estado === 'cargando') return <OrdenesTablaEsqueleto />;

    if (estado === 'error') {
      return (
        <EstadoVacio icono="error" variante="error" titulo="No pudimos cargar las órdenes"
          texto="Revisá tu conexión e intentá de nuevo.">
          <button type="button" className="btn btn--primario" onClick={() => recargar()}>Reintentar</button>
        </EstadoVacio>
      );
    }

    if (!ordenes.length) {
      return (
        <EstadoVacio icono="caja" titulo="Todavía no hay órdenes"
          texto="Cada vez que registrás una compra desde la Bandeja se genera su orden acá.">
          <a className="btn btn--primario" href={hrefBandeja}>Ir a la Bandeja</a>
        </EstadoVacio>
      );
    }

    if (!lista.length) {
      if (filtros.buscar || filtros.prov || filtros.mon) {
        return (
          <EstadoVacio icono="lupa" titulo="No hay órdenes con esos filtros"
            texto="Probá con otro proveedor, otra moneda u otra búsqueda.">
            <button type="button" className="btn btn--secundario"
              onClick={() => cambiarFiltros({ buscar: '', prov: '', mon: '' })}>
              Quitar filtros
            </button>
          </EstadoVacio>
        );
      }
      return filtros.tab === 'GENERADA' ? (
        <EstadoVacio icono="check" variante="exito" titulo="Todo enviado"
          texto="No quedan órdenes por mandar a los proveedores." />
      ) : (
        <EstadoVacio icono="caja" titulo="No hay órdenes acá" />
      );
    }

    return (
      <>
        <OrdenesTabla
          ordenes={visibles}
          ahora={ahora}
          abiertaId={abiertaId}
          flashId={flashId}
          onAbrir={setAbiertaId}
          onEnviar={setAEnviarId}
          onPdf={descargarPdf}
          onSolicitud={onVerSolicitud}
        />
        <Paginacion pagina={paginaActual} total={lista.length} porPagina={POR_PAGINA} onCambiar={setPagina} />
      </>
    );
  }

  return (
    <main className="pagina">
      <div className="encabezado">
        <div>
          <h1 className="titulo">Órdenes</h1>
          <p className="bajada">
            Se generan solas cuando registrás una compra: una orden por ítem. Descargá el PDF,
            mandáselo al proveedor y marcala como enviada.
          </p>
        </div>
      </div>

      <Resumen resumen={resumen} onIr={(tab) => cambiarFiltros({ tab })} />
      <Pestanias tab={filtros.tab} conteos={conteos} onCambiar={(tab) => cambiarFiltros({ tab })} />

      <div className="panel" role="tabpanel">
        <Filtros
          buscar={filtros.buscar}
          prov={filtros.prov}
          mon={filtros.mon}
          proveedores={proveedores}
          onCambiar={cambiarFiltros}
        />
        {renderCuerpo()}
      </div>

      <OrdenDetalle
        orden={abierta}
        ahora={ahora}
        onCerrar={() => setAbiertaId(null)}
        onEnviar={setAEnviarId}
        onPdf={descargarPdf}
        onSolicitud={onVerSolicitud}
        onItem={onVerItem}
      />
      <ConfirmarEnvioModal orden={aEnviar} onCerrar={() => setAEnviarId(null)} onConfirmar={confirmarEnvio} />
      <ToastContainer toasts={toasts} onCerrar={cerrar} />
    </main>
  );
}
