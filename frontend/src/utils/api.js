const BASE = import.meta.env?.VITE_API_URL ?? '/api';

async function request(path, opciones = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    ...opciones,
  });
  if (!res.ok) {
    let cuerpo = null;
    try {
      cuerpo = await res.json();
    } catch {
      /* sin cuerpo JSON */
    }
    const err = new Error(cuerpo?.mensaje ?? `HTTP ${res.status}`);
    err.status = res.status;
    err.codigo = cuerpo?.codigo ?? null; // ej. ORDEN_YA_ENVIADA (422)
    throw err;
  }
  return res;
}

export async function getOrdenes(signal) {
  const res = await request('/ordenes', { signal });
  return res.json();
}

export async function marcarEnviada(id) {
  await request(`/ordenes/${id}/enviar`, { method: 'POST' });
}

export async function descargarPdf(orden) {
  const res = await request(`/ordenes/${orden.id}/pdf`, { headers: { Accept: 'application/pdf' } });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `orden-${orden.numero}.pdf`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
