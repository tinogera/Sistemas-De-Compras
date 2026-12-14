import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import './ordenes.css'; // tokens y componentes compartidos
import './catalogo.css';

import { obtenerProveedor } from '../../api/catalogo';
import CatalogoCabecera from '../../components/catalogo/CatalogoCabecera';
import ConfirmarModal from '../../components/catalogo/ConfirmarModal';
import ProveedorForm, { CuadroConsecuencias, consecuenciasProveedor } from '../../components/catalogo/ProveedorForm';
import ProveedorLista from '../../components/catalogo/ProveedorLista';
import ToastContainer from '../../components/ordenes/ToastContainer';
import { useCategorias } from '../../hooks/useCategorias';
import { useDebounce } from '../../hooks/useDebounce';
import { useFormProveedor } from '../../hooks/useFormProveedor';
import { useProveedorParecido } from '../../hooks/useProveedorParecido';
import { useProveedores } from '../../hooks/useProveedores';
import { useToasts } from '../../hooks/useToasts';
import { aDatosProveedor, normalizarProveedor, vigentes } from '../../utils/catalogo';
import { cx } from '../../utils/formato';

const esMovil = () => window.matchMedia('(max-width: 1000px)').matches;

/** Catálogo · Proveedores: lista con buscador a la izquierda y formulario de alta / edición a la derecha. */
export default function Proveedores() {
  const navegar = useNavigate();
  const [params] = useSearchParams(); // ?editar=4 abre ese proveedor
  const { toasts, toast, cerrar } = useToasts();

  const [buscar, setBuscar] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [mostrarBajas, setMostrarBajas] = useState(false);
  const [pagina, setPagina] = useState(1);
  const q = useDebounce(buscar.trim(), 300);

  const lista = useProveedores({ q, soloActivos: !mostrarBajas, pagina });
  const cats = useCategorias();
  const form = useFormProveedor();
  const parecido = useProveedorParecido(form.valores.razonSocial, !form.editando);

  const [formAbierto, setFormAbierto] = useState(false); // en celular el formulario es una pantalla aparte
  const [pendiente, setPendiente] = useState(null); // acción que espera la confirmación de "descartar cambios"
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  const [flashId, setFlashId] = useState(null);
  const [nuevos, setNuevos] = useState(() => new Set());
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Avisar antes de cerrar la pestaña con cambios sin guardar
  useEffect(() => {
    if (!form.sucio) return undefined;
    const aviso = (e) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [form.sucio]);

  // ?editar=ID: abre ese proveedor cuando carga la lista
  const editarParam = Number(params.get('editar')) || null;
  const abiertoPorUrl = useRef(false);
  useEffect(() => {
    if (!editarParam || abiertoPorUrl.current || lista.estado !== 'ok') return;
    abiertoPorUrl.current = true;
    const local = lista.items.find((p) => p.id === editarParam);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- abre una sola vez el proveedor pedido por la URL
    if (local) { form.abrirEditar(local); setFormAbierto(true); return; }
    obtenerProveedor(editarParam)
      .then((r) => { form.abrirEditar(normalizarProveedor(r)); setFormAbierto(true); })
      .catch(() => toast('info', 'No encontramos ese proveedor'));
  }, [editarParam, lista.estado, lista.items, form, toast]);

  const nuevasCats = cats.categorias.filter((c) => c.estado === 'NUEVA').length;
  const sinFiltros = !q && !mostrarBajas && !categoriaId;

  /** Ejecuta `accion`, o primero pregunta si hay cambios sin guardar. */
  function conCambios(accion) {
    if (form.sucio) setPendiente({ accion });
    else accion();
  }
  const textoDescartar = form.editando
    ? `Cambiaste datos de ${form.proveedor?.razonSocial} y no los guardaste.`
    : 'Empezaste a cargar un proveedor y no lo creaste.';

  const abrirNuevo = (razonSocial = '') => conCambios(() => { form.abrirNuevo(razonSocial); setFormAbierto(true); });
  const abrirEditar = (p) => {
    if (p.id === form.id) { setFormAbierto(true); return; }
    conCambios(() => { form.abrirEditar(p); setFormAbierto(true); });
  };
  const cancelar = () => conCambios(() => { form.abrirNuevo(); setFormAbierto(false); });

  function enfocarPrimerError() {
    setTimeout(() => {
      const el = document.querySelector('#form-proveedor [aria-invalid="true"]');
      (el?.matches('.multi') ? el.querySelector('input') : el)?.focus();
    }, 0);
  }

  async function guardar() {
    form.marcarIntento();
    if (form.hayErrores) { enfocarPrimerError(); return; }
    if (form.editando && !form.sucio) { toast('info', 'No hay cambios para guardar'); return; }
    // Dar de baja pide confirmación
    if (form.editando && form.proveedor.activo && !form.valores.activo) { setConfirmandoBaja(true); return; }
    await enviar();
  }

  async function enviar() {
    const { editando, proveedor, valores } = form;
    const datos = aDatosProveedor(valores, { incluirActivo: editando });
    form.setGuardando(true);
    const res = await lista.guardar(form.id, datos); // PATCH / POST y recarga de la lista
    form.setGuardando(false);
    if (!res.ok) {
      form.setErrorServidor(res.error); // 409 CUIT repetido queda junto al campo CUIT
      if (res.error.status === 409) enfocarPrimerError();
      return;
    }

    const id = res.proveedor?.id ?? form.id;
    if (editando) {
      const baja = proveedor.activo && !datos.activo;
      toast('exito', baja ? `${datos.razonSocial} dado de baja` : `${datos.razonSocial} actualizado`);
      if (baja && mostrarBajas === false) { form.abrirNuevo(); setFormAbierto(false); }
      else {
        form.confirmarGuardado({
          ...proveedor, ...res.proveedor, razonSocial: datos.razonSocial, cuit: datos.cuit ?? '', contacto: datos.contacto ?? '',
          telefono: datos.telefono ?? '', email: datos.email ?? '', categoriaIds: datos.categoriaIds, activo: datos.activo,
        });
      }
    } else {
      const nombres = datos.categoriaIds.map((c) => cats.categorias.find((x) => x.id === c)?.nombre).filter(Boolean).join(', ');
      toast('exito', `${datos.razonSocial} creado`, `Se sugiere para ${nombres}.`);
      if (id != null) setNuevos((s) => new Set(s).add(id));
      form.abrirNuevo();
    }
    if (id != null) {
      setFlashId(id);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setFlashId(null), 2500);
    }
    if (esMovil()) setFormAbierto(false);
  }

  return (
    <main className="pagina catalogo">
      <CatalogoCabecera
        activa="proveedores"
        nuevas={nuevasCats}
        conteos={{ proveedores: sinFiltros && lista.estado === 'ok' ? lista.total : null, categorias: cats.estado === 'ok' ? vigentes(cats.categorias).length : null }}
        onIr={(e, ruta) => { if (form.sucio) { e.preventDefault(); setPendiente({ accion: () => navegar(ruta) }); } }}
      >
        <button className="btn btn--primario" type="button" onClick={() => abrirNuevo()}>+ Nuevo proveedor</button>
      </CatalogoCabecera>

      <div className="abm">
        <ProveedorLista
          proveedores={lista.items} total={lista.total} paginas={lista.paginas} pagina={pagina}
          estado={lista.estado} error={lista.error} categorias={cats.categorias}
          buscar={buscar} onBuscar={(v) => { setBuscar(v); setPagina(1); }}
          categoriaId={categoriaId} onCategoria={setCategoriaId}
          mostrarBajas={mostrarBajas} onMostrarBajas={(v) => { setMostrarBajas(v); setPagina(1); }}
          seleccionId={form.id} flashId={flashId} nuevos={nuevos}
          onAbrir={abrirEditar}
          onCrearDesdeBusqueda={() => abrirNuevo(buscar.trim())}
          onLimpiar={() => { setBuscar(''); setCategoriaId(''); setPagina(1); }}
          onReintentar={() => lista.recargar()}
          onPagina={setPagina}
        />

        <section className={cx('card', 'form-card', form.editando && 'is-editando', formAbierto && 'is-abierto')}>
          <ProveedorForm
            form={form}
            categorias={cats.categorias}
            deshabilitado={lista.estado !== 'ok' || cats.estado !== 'ok'}
            parecido={parecido}
            onGuardar={guardar}
            onCancelar={cancelar}
            onCerrarMovil={cancelar}
            onAbrirParecido={(p) => conCambios(() => { form.abrirEditar(p); setFormAbierto(true); })}
          />
        </section>
      </div>

      <ConfirmarModal
        abierto={Boolean(pendiente)}
        titulo="¿Descartar los cambios?"
        textoCancelar="Seguir editando"
        textoOk="Descartar"
        onCerrar={() => setPendiente(null)}
        onConfirmar={() => { const { accion } = pendiente; setPendiente(null); accion(); }}
      >
        <p>{textoDescartar}</p>
      </ConfirmarModal>

      <ConfirmarModal
        abierto={confirmandoBaja}
        titulo={`¿Dar de baja a ${form.proveedor?.razonSocial ?? 'este proveedor'}?`}
        textoOk="Sí, dar de baja"
        onCerrar={() => setConfirmandoBaja(false)}
        onConfirmar={() => { setConfirmandoBaja(false); enviar(); }}
      >
        <p>No se borra: queda como "dado de baja" y se puede reactivar cuando quieras.</p>
        <CuadroConsecuencias items={consecuenciasProveedor(form.proveedor, form.valores, cats.categorias)} titulo="Qué pasa" />
      </ConfirmarModal>

      <ToastContainer toasts={toasts} onCerrar={cerrar} />
    </main>
  );
}
