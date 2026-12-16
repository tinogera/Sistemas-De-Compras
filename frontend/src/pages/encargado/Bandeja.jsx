import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import './ordenes.css'; // tokens y componentes compartidos
import './bandeja.css';

import AvisoYaAsignado from '../../components/bandeja/AvisoYaAsignado';
import BandejaTabla, { BandejaTablaEsqueleto } from '../../components/bandeja/BandejaTabla';
import FiltrosBandeja from '../../components/bandeja/FiltrosBandeja';
import PestaniasBandeja from '../../components/bandeja/PestaniasBandeja';
import ReasignarModal from '../../components/bandeja/ReasignarModal';
import ResumenBandeja from '../../components/bandeja/ResumenBandeja';
import EstadoVacio from '../../components/EstadoVacio';
import Paginacion from '../../components/Paginacion';
import Toasts from '../../components/Toasts';
import { useAuth } from '../../auth/useAuth';
import { useBandeja } from '../../hooks/useBandeja';
import { useToasts } from '../../hooks/useToasts';
import { URGENCIAS, calcularResumen, filtrarBandeja, listoParaComprar } from '../../utils/bandeja';

const POR_PAGINA = 8;

// Los filtros viven en la URL con los mismos nombres que el backend: /bandeja?asignadosAMi=true&urgencia=ALTA&paraComprar=true
function leerFiltros(params) {
  const urgencia = params.get('urgencia')?.toUpperCase();
  return {
    urgencia: urgencia in URGENCIAS ? urgencia : '',
    mios: params.get('asignadosAMi') === 'true',
    paraComprar: params.get('paraComprar') === 'true',
  };
}

function escribirFiltros({ urgencia, mios, paraComprar }) {
  const p = new URLSearchParams();
  if (paraComprar) p.set('paraComprar', 'true');
  if (mios) p.set('asignadosAMi', 'true');
  if (urgencia) p.set('urgencia', urgencia);
  return p;
}

// Los 4 números de arriba son atajos a una combinación de filtros
const ATAJOS = {
  'sin-tomar': { paraComprar: false, mios: false, urgencia: '' },
  mios: { paraComprar: false, mios: true, urgencia: '' },
  listos: { paraComprar: true, mios: true, urgencia: '' },
  alertas: { paraComprar: false, mios: false, urgencia: '' },
};

/** Pantalla de Bandeja del Encargado. */
export default function Bandeja() {
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const [params, setParams] = useSearchParams();
  const { toasts, toast, cerrar } = useToasts();
  const { state: estadoNavegacion, pathname, search } = useLocation();
  const avisoInexistenteMostrado = useRef(false);

  // Se llegó acá desde /bandeja/:id con un ítem que no existe: se avisa una vez y se limpia el state
  // para que recargar la página no repita el aviso.
  const itemInexistente = estadoNavegacion?.itemInexistente;
  useEffect(() => {
    if (itemInexistente == null || avisoInexistenteMostrado.current) return;
    avisoInexistenteMostrado.current = true;
    toast('error', `El ítem #${itemInexistente} no existe`, 'No existe o ya no está en la bandeja.');
    navegar(pathname + search, { replace: true, state: null });
  }, [itemInexistente, toast, navegar, pathname, search]);

  const [pagina, setPagina] = useState(1);
  const [aviso, setAviso] = useState(null); // { itemId, detalle, quien }
  const [aReasignarId, setAReasignarId] = useState(null);

  const yo = useMemo(() => ({ id: usuario?.id, nombre: usuario?.nombre }), [usuario?.id, usuario?.nombre]);

  const { items, estado, error, ahora, nuevas, resaltadas, tomando, recargar, tomar, reasignar } = useBandeja({
    yoId: yo.id,
    alLlegarNuevos: (nuevos) => {
      const [primero] = nuevos;
      if (nuevos.length === 1) {
        toast('nuevo', 'Llegó un ítem nuevo',
          `«${primero.detalle}» · urgencia ${URGENCIAS[primero.urgencia]?.etiqueta} · solicitud #${primero.solicitudId}.`);
      } else {
        toast('nuevo', `Llegaron ${nuevos.length} ítems nuevos`, 'Los ves marcados como "Nuevo" en la lista.');
      }
    },
    alAprobarse: (aprobados) => {
      toast('exito',
        aprobados.length === 1 ? `Aprobaron «${aprobados[0].detalle}»` : `Aprobaron ${aprobados.length} de tus ítems`,
        'Ya lo podés comprar.');
    },
  });

  useEffect(() => {
    document.title = 'Bandeja · Compras';
  }, []);

  const filtros = leerFiltros(params);
  const { urgencia, mios, paraComprar } = filtros;
  const hayFiltros = Boolean(urgencia || mios);

  function cambiarFiltros(parcial) {
    setParams(escribirFiltros({ ...filtros, ...parcial }), { replace: true });
    setPagina(1);
  }

  const cargando = estado === 'cargando';
  const resumen = useMemo(() => calcularResumen(items, yo.id, ahora), [items, yo.id, ahora]);
  const conteos = useMemo(
    () => ({ sinResolver: items.length, paraComprar: items.filter(listoParaComprar).length }),
    [items],
  );
  const lista = useMemo(
    () => filtrarBandeja(items, { paraComprar, urgencia, mios }, yo.id),
    [items, paraComprar, urgencia, mios, yo.id],
  );
  const paginaActual = Math.min(pagina, Math.max(1, Math.ceil(lista.length / POR_PAGINA)));
  const visibles = lista.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);
  const aReasignar = items.find((i) => i.itemId === aReasignarId) ?? null;

  async function alTomar(item) {
    setAviso(null);
    const res = await tomar(item.itemId);
    if (res.ok) {
      toast('exito', `Tomaste «${item.detalle}»`, 'Ya es tuyo: cargá cotizaciones desde Gestionar.');
    } else if (res.yaAsignado) {
      setAviso({ itemId: item.itemId, detalle: item.detalle, quien: res.item?.encargadoNombre ?? null });
    } else {
      toast('info', 'No pudimos tomar el ítem', res.error?.mensaje ?? 'Probá de nuevo en un momento.');
    }
  }

  async function confirmarReasignar(id) {
    const item = items.find((i) => i.itemId === id);
    const antes = item?.encargadoNombre ?? 'otro Encargado';
    const res = await reasignar(id);
    if (res.ok) {
      setAReasignarId(null);
      setAviso(null);
      toast('exito', 'Ahora es tuyo', `«${item?.detalle}» pasó de ${antes} a vos.`);
    }
    return res;
  }

  const abrir = (item) => navegar(`/bandeja/${item.itemId}`);

  function renderCuerpo() {
    if (cargando) return <BandejaTablaEsqueleto />;

    if (estado === 'error') {
      return (
        <EstadoVacio icono="error" variante="error" titulo="No pudimos cargar la bandeja"
          texto="Puede ser un problema de conexión. Si sigue pasando, avisá a Sistemas."
          codigo={error ? [error.codigo, error.status || null].filter(Boolean).join(' · ') : undefined}>
          <button type="button" className="btn btn--secundario" onClick={() => recargar()}>Reintentar</button>
        </EstadoVacio>
      );
    }

    if (!items.length) {
      return (
        <EstadoVacio icono="check" variante="exito" titulo="No hay nada sin resolver"
          texto="Todos los ítems están comprados o rechazados. Cuando alguien cargue una solicitud, aparece acá al instante." />
      );
    }

    if (!lista.length) {
      return (
        <EstadoVacio icono="sinResultados"
          titulo={paraComprar
            ? (hayFiltros ? 'No hay ítems para comprar con esos filtros' : 'Todavía no hay ítems para comprar')
            : 'No hay ítems con esos filtros'}
          texto={paraComprar
            ? 'Un ítem aparece acá cuando tiene precio total y su cadena de aprobación terminó.'
            : 'Probá con otra urgencia o mirá también los de otros Encargados.'}>
          {hayFiltros && (
            <button type="button" className="btn btn--secundario"
              onClick={() => cambiarFiltros({ urgencia: '', mios: false })}>
              Quitar filtros
            </button>
          )}
        </EstadoVacio>
      );
    }

    return (
      <>
        <BandejaTabla
          items={visibles}
          yo={yo}
          ahora={ahora}
          nuevas={nuevas}
          resaltadas={resaltadas}
          tomando={tomando}
          onTomar={alTomar}
          onAbrir={abrir}
          onReasignar={(item) => setAReasignarId(item.itemId)}
        />
        <Paginacion pagina={paginaActual} total={lista.length} porPagina={POR_PAGINA} onCambiar={setPagina} unidad="ítems" />
      </>
    );
  }

  return (
    <main className="pagina bandeja">
      <div className="encabezado">
        <div>
          <h1 className="titulo">Bandeja</h1>
          <p className="bajada">Ítems sin resolver de todas las solicitudes. Tomá uno para cotizarlo y comprarlo.</p>
        </div>
      </div>

      <ResumenBandeja
        resumen={resumen}
        cargando={cargando || estado === 'error'}
        onIr={(atajo) => {
          setParams(escribirFiltros(ATAJOS[atajo]), { replace: true });
          setPagina(1);
        }}
      />
      <PestaniasBandeja
        paraComprar={paraComprar}
        conteos={cargando || estado === 'error' ? null : conteos}
        onCambiar={(valor) => cambiarFiltros({ paraComprar: valor })}
      />

      <div className="panel" id="panel-bandeja" role="tabpanel">
        {estado === 'ok' && items.length > 0 && (
          <FiltrosBandeja urgencia={urgencia} mios={mios} onCambiar={cambiarFiltros} />
        )}
        <div className="panel__aviso" aria-live="assertive">
          {aviso && (
            <AvisoYaAsignado
              detalle={aviso.detalle}
              quien={aviso.quien}
              onPasarmelo={() => setAReasignarId(aviso.itemId)}
              onCerrar={() => setAviso(null)}
            />
          )}
        </div>
        {renderCuerpo()}
      </div>

      <ReasignarModal item={aReasignar} onCerrar={() => setAReasignarId(null)} onConfirmar={confirmarReasignar} />
      <Toasts toasts={toasts} onCerrar={cerrar} />
    </main>
  );
}
