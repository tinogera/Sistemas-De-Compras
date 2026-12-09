export const TIPOS = { PRODUCTO: 'Producto', SERVICIO: 'Servicio' };
export const ORDEN_TIPOS = ['PRODUCTO', 'SERVICIO'];

/** Minúsculas y sin tildes, para comparar y buscar. */
export const norm = (s) =>
  String(s ?? '').trim().toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const limpiar = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

const aFecha = (v) => (v ? new Date(v) : null);

/**
 * Convierte CategoriaResponse a la forma que usa la UI. Si tus nombres de campo difieren, tocá solo esto.
 *
 * Campos esperados:
 *   id, nombre, tipo ('PRODUCTO'|'SERVICIO'), estado ('NUEVA'|'CONOCIDA'|'UNIFICADA'),
 *   unificadaEnId (id destino, si estado UNIFICADA), unificadaEnFecha (ISO),
 *   cantidadItems (opcional: hoy el backend no la devuelve),
 *   De las NUEVAS: creadaPorNombre, solicitudId, creadaEn (ISO)
 */
export function normalizarCategoria(r) {
  const destino = r.unificadaEnId ?? r.unificadaEn?.id ?? (typeof r.unificadaEn === 'number' ? r.unificadaEn : null);
  return {
    id: r.id,
    nombre: r.nombre,
    tipo: r.tipo,
    estado: r.estado,
    unificadaEn: destino,
    cuando: aFecha(r.unificadaEnFecha),
    items: r.cantidadItems ?? r.items ?? null,
    por: r.creadaPorNombre ?? r.solicitanteNombre ?? null,
    solicitudId: r.solicitudId ?? null,
    creadaEn: aFecha(r.creadaEn),
  };
}

/**
 * Convierte ProveedorResponse a la forma que usa la UI.
 *
 * Campos esperados:
 *   id, razonSocial, cuit (nullable), contacto, telefono, email (nullables),
 *   categoriaIds (o categorias: [{id}]), activo, cotizacionesVigentes (opcional)
 */
export function normalizarProveedor(r) {
  return {
    id: r.id,
    razonSocial: r.razonSocial,
    cuit: r.cuit ?? '',
    contacto: r.contacto ?? r.contactoNombre ?? '',
    telefono: r.telefono ?? '',
    email: r.email ?? '',
    categoriaIds: r.categoriaIds ?? (r.categorias ?? []).map((c) => c.id ?? c),
    activo: r.activo !== false,
    cotizAbiertas: r.cotizacionesVigentes ?? r.cotizAbiertas ?? 0,
  };
}

/** Categorías que se pueden usar (todas menos las UNIFICADAS), opcionalmente de un tipo. */
export const vigentes = (cats, tipo) =>
  cats.filter((c) => c.estado !== 'UNIFICADA' && (!tipo || c.tipo === tipo));

export const proveedoresDe = (provs, categoriaId) => provs.filter((p) => p.categoriaIds.includes(categoriaId));

/* ---------- Categorías parecidas ---------- */
function lev(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return m[a.length][b.length];
}

// Palabras genéricas no cuentan: "Insumos informáticos" no se parece a "Insumos de limpieza"
const GENERICAS = ['insumos', 'articulos', 'servicio', 'servicios', 'productos', 'materiales'];

/**
 * Categorías CONOCIDAS del mismo tipo que se parecen a `c`, las más parecidas primero.
 * Parecida = mismo nombre sin tildes, a 2 letras de distancia, o con una raíz de 6 letras en común.
 */
export function parecidas(c, cats) {
  const a = norm(c.nombre);
  const raices = a.split(/\s+/).filter((w) => w.length >= 6 && !GENERICAS.includes(w)).map((w) => w.slice(0, 6));
  return vigentes(cats, c.tipo)
    .filter((o) => o.id !== c.id && o.estado === 'CONOCIDA')
    .map((o) => {
      const b = norm(o.nombre);
      let p = 0;
      if (a === b) p = 3;
      else if (lev(a, b) <= 2) p = 2;
      else if (raices.some((r) => b.split(/\s+/).some((w) => w.startsWith(r)))) p = 1;
      return { o, p };
    })
    .filter((x) => x.p)
    .sort((x, y) => y.p - x.p)
    .map((x) => x.o);
}

/** Una categoría con el mismo nombre pero de OTRO tipo (para avisar que no se puede unificar). */
export const otroTipoIgual = (c, cats) =>
  cats.find(
    (o) => o.tipo !== c.tipo && o.estado !== 'UNIFICADA' && parecidas({ ...c, tipo: o.tipo }, cats).some((x) => x.id === o.id),
  );

/** Hay otra categoría vigente del mismo tipo con exactamente este nombre (el backend responde 409 DUPLICADO). */
export const choca = (c, nombre, cats) =>
  cats.find((o) => o.id !== c.id && o.tipo === c.tipo && o.estado !== 'UNIFICADA' && norm(o.nombre) === norm(nombre));

/* ---------- Formulario de proveedor ---------- */
export const PROVEEDOR_VACIO = {
  razonSocial: '', cuit: '', contacto: '', telefono: '', email: '', categoriaIds: [], activo: true,
};

/** Máscara de CUIT: 20123456789 → 20-12345678-9 */
export function mascaraCuit(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length > 10) return `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}`;
  return d.length > 2 ? `${d.slice(0, 2)}-${d.slice(2)}` : d;
}

/** Huella de los valores para saber si hay cambios sin guardar. */
export const huella = (v) =>
  JSON.stringify([limpiar(v.razonSocial), v.cuit.trim(), limpiar(v.contacto), v.telefono.trim(), v.email.trim(),
    [...v.categoriaIds].sort((a, b) => a - b), v.activo]);

/** Validaciones antes de enviar. Devuelve { campo: mensaje }. */
export function validarProveedor(v) {
  const e = {};
  const rs = limpiar(v.razonSocial);
  const cuit = v.cuit.trim();
  const mail = v.email.trim();
  if (!rs) e.razonSocial = 'Escribí la razón social.';
  else if (rs.length > 200) e.razonSocial = 'Máximo 200 caracteres.';
  if (cuit && !/^\d{2}-\d{8}-\d$/.test(cuit)) e.cuit = 'Formato: 30-12345678-9';
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) e.email = 'Ese email no parece válido.';
  if (!v.categoriaIds.length) e.categorias = 'Elegí al menos una categoría: es lo que usamos para sugerirlo.';
  return e;
}

/** Cuerpo del POST / PATCH. Los opcionales vacíos van como null. */
export function aDatosProveedor(v, { incluirActivo }) {
  const datos = {
    razonSocial: limpiar(v.razonSocial),
    cuit: v.cuit.trim() || null,
    contacto: limpiar(v.contacto) || null,
    telefono: v.telefono.trim() || null,
    email: v.email.trim() || null,
    categoriaIds: v.categoriaIds,
  };
  if (incluirActivo) datos.activo = v.activo;
  return datos;
}

const SUFIJOS = /\b(sa|srl|sas|inc)\b\.?/g;
/** Razón social sin SA / SRL / SAS / Inc, para detectar "ya está cargado". */
export const sinSufijo = (s) => norm(s).replace(SUFIJOS, '').replace(/\s+/g, ' ').trim();
