import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import './ordenes.css'; // tokens y componentes compartidos
import './catalogo.css';

import CatalogoCabecera from '../../components/catalogo/CatalogoCabecera';
import { CategoriasConfirmadas, CategoriasUnificadas } from '../../components/catalogo/CategoriasConfirmadas';
import TarjetaNueva from '../../components/catalogo/TarjetaNueva';
import UnificarModal from '../../components/catalogo/UnificarModal';
import EstadoVacio from '../../components/ordenes/EstadoVacio';
import Icon from '../../components/ordenes/Icon';
import ToastContainer from '../../components/ordenes/ToastContainer';
import { useCategorias } from '../../hooks/useCategorias';
import { useToasts } from '../../hooks/useToasts';
import { choca, norm, proveedoresDe, vigentes } from '../../utils/catalogo';

const quitar = (set, id) => { const n = new Set(set); n.delete(id); return n; };
const MS_SALIDA = 380;

/** Catálogo · Categorías: cola de revisión (NUEVAS), tabla de confirmadas e historial de unificadas. */
export default function Categorias() {
  const [params] = useSearchParams(); // ?unificar=20&destino=1 abre el modal de unificar
  const contexto = useOutletContext();
  const { toasts, toast, cerrar } = useToasts();

  const [buscar, setBuscar] = useState('');
  const [tipo, setTipo] = useState('');
  const [ocupadas, setOcupadas] = useState(() => new Set());
  const [saliendo, setSaliendo] = useState(() => new Set());
  const [flashId, setFlashId] = useState(null);
  const [unif, setUnif] = useState(null); // { origen, destinoId }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const actualizarMenu = () => contexto?.resumen?.actualizar?.();
  const { categorias, proveedores, estado, error, recargar, confirmar, unificar } = useCategorias({
    conProveedores: true,
    alLlegarNueva: (nuevas) => {
      const [c] = nuevas;
      toast('nuevo', 'Categoría nueva para revisar',
        nuevas.length > 1 ? `Llegaron ${nuevas.length} categorías nuevas.` : `${c.por ?? 'Un solicitante'} escribió "${c.nombre}"${c.solicitudId ? ` en la solicitud #${c.solicitudId}` : ''}.`);
      actualizarMenu();
    },
  });
  const ahora = useMemo(() => new Date(), [categorias]); // eslint-disable-line react-hooks/exhaustive-deps

  // ?unificar=ID&destino=ID
  const unificarParam = Number(params.get('unificar')) || null;
  const destinoParam = Number(params.get('destino')) || null;
  const abiertoPorUrl = useRef(false);
  useEffect(() => {
    if (!unificarParam || abiertoPorUrl.current || estado !== 'ok') return;
    abiertoPorUrl.current = true;
    const origen = categorias.find((c) => c.id === unificarParam);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abre una sola vez el modal pedido por la URL
    if (origen && origen.estado !== 'UNIFICADA') setUnif({ origen, destinoId: destinoParam });
  }, [unificarParam, destinoParam, estado, categorias]);

  const nuevas = categorias.filter((c) => c.estado === 'NUEVA');
  const unificadas = categorias.filter((c) => c.estado === 'UNIFICADA');
  const conocidas = categorias
    .filter((c) => c.estado === 'CONOCIDA' && (!tipo || c.tipo === tipo) && (!buscar.trim() || norm(c.nombre).includes(norm(buscar))))
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre, 'es'));

  const resaltar = (id) => {
    setFlashId(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlashId(null), 2500);
  };

  /** Anima la salida de la tarjeta (salvo que el usuario prefiera menos movimiento). */
  async function animarSalida(id) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setSaliendo((s) => new Set(s).add(id));
    await new Promise((r) => setTimeout(r, MS_SALIDA));
  }

  /** Después de cada acción: recargar la lista y los contadores del menú. */
  async function despuesDeAccion(id) {
    await recargar({ silencioso: true });
    actualizarMenu();
    setSaliendo((s) => quitar(s, id));
  }

  async function alConfirmar(c, nombre) {
    setOcupadas((s) => new Set(s).add(c.id));
    const res = await confirmar(c.id, nombre);
    if (!res.ok) {
      setOcupadas((s) => quitar(s, c.id));
      if (!nombre) {
        if (res.duplicado) {
          toast('info', 'Ya existe una categoría con ese nombre', 'Unificala con la que ya existe.');
          setUnif({ origen: c, destinoId: choca(c, c.nombre, categorias)?.id ?? null });
        } else toast('info', 'No pudimos confirmar la categoría', res.error?.mensaje ?? 'Probá de nuevo en un momento.');
      }
      return res; // con nombre nuevo, la tarjeta muestra el error (y ofrece unificar si es DUPLICADO)
    }
    await animarSalida(c.id);
    await despuesDeAccion(c.id);
    setOcupadas((s) => quitar(s, c.id));
    resaltar(c.id);
    const final = nombre ?? c.nombre;
    toast('exito', `"${final}" confirmada`,
      nombre && nombre !== c.nombre ? `Antes: "${c.nombre}". Ya aparece en el autocompletado.` : 'Ya aparece en el autocompletado.');
    return res;
  }

  async function alUnificar(origen, destino) {
    const movidos = proveedoresDe(proveedores, origen.id).length;
    const res = await unificar(origen.id, destino.id);
    if (!res.ok) return res;
    setUnif(null);
    if (origen.estado === 'NUEVA') await animarSalida(origen.id);
    await despuesDeAccion(origen.id);
    resaltar(destino.id);
    toast('exito', `"${origen.nombre}" unificada en ${destino.nombre}`,
      movidos ? `${movidos} ${movidos === 1 ? 'proveedor pasó' : 'proveedores pasaron'} a ${destino.nombre}.` : 'No tenía proveedores.');
    return res;
  }

  let cuerpo;
  if (estado === 'cargando') {
    cuerpo = (
      <div className="nuevas" aria-busy="true">
        {[1, 2].map((i) => (
          <div key={i} className="nueva">
            <span className="esq" style={{ width: 180, height: 18 }} />
            <span className="esq" style={{ width: 240 }} />
            <span className="esq" style={{ height: 40 }} />
          </div>
        ))}
      </div>
    );
  } else if (estado === 'error') {
    cuerpo = (
      <div className="panel">
        <EstadoVacio icono="error" variante="error" titulo="No pudimos cargar las categorías"
          texto="Revisá tu conexión e intentá de nuevo."
          codigo={error ? [error.codigo, error.status || null].filter(Boolean).join(' · ') : undefined}>
          <button className="btn btn--primario" type="button" onClick={() => recargar()}>Reintentar</button>
        </EstadoVacio>
      </div>
    );
  } else {
    cuerpo = (
      <>
        <div className="revisar__cab">
          <div>
            <h2>Por revisar {nuevas.length > 0 && <span className="contador contador--aviso">{nuevas.length}</span>}</h2>
            <p>Las escribió alguien al pedir. Mientras no las revises, se pueden seguir usando.</p>
          </div>
        </div>
        {nuevas.length ? (
          <div className="nuevas">
            {nuevas.map((c) => (
              <TarjetaNueva key={c.id} categoria={c} categorias={categorias} proveedores={proveedores} ahora={ahora}
                ocupada={ocupadas.has(c.id)} saliendo={saliendo.has(c.id)}
                onConfirmar={alConfirmar} onUnificar={(cat, destinoId) => setUnif({ origen: cat, destinoId: destinoId ?? null })} />
            ))}
          </div>
        ) : (
          <div className="todo-ok">
            <Icon name="check" />
            <span>No hay categorías nuevas para revisar. Cuando un solicitante escriba una que no existe, aparece acá.</span>
          </div>
        )}

        <div className="revisar__cab">
          <div><h2>Confirmadas</h2><p>Las que aparecen en el autocompletado al pedir.</p></div>
        </div>
        <CategoriasConfirmadas categorias={conocidas} proveedores={proveedores} buscar={buscar} onBuscar={setBuscar}
          tipo={tipo} onTipo={setTipo} flashId={flashId} onUnificar={(c) => setUnif({ origen: c, destinoId: null })} />
        <CategoriasUnificadas unificadas={unificadas} categorias={categorias} />
      </>
    );
  }

  return (
    <main className="pagina catalogo">
      <CatalogoCabecera
        activa="categorias"
        nuevas={nuevas.length}
        conteos={{ categorias: estado === 'ok' ? vigentes(categorias).length : null }}
      />
      {cuerpo}

      <UnificarModal
        origen={unif?.origen ?? null}
        destinoInicialId={unif?.destinoId ?? null}
        categorias={categorias}
        proveedores={proveedores}
        onCerrar={() => setUnif(null)}
        onConfirmar={alUnificar}
      />
      <ToastContainer toasts={toasts} onCerrar={cerrar} />
    </main>
  );
}
