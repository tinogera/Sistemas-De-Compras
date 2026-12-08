import { api, apiArchivo } from './cliente.js'

export function listarOrdenes(params) {
  return api('/ordenes', { params })
}

export function obtenerOrden(id) {
  return api(`/ordenes/${id}`)
}

export function descargarOrdenPdf(id) {
  return apiArchivo(`/ordenes/${id}/pdf`)
}

export function marcarOrdenEnviada(id) {
  return api(`/ordenes/${id}/marcar-enviada`, { method: 'POST' })
}


export async function descargarPdf(id) {
  const res = await descargarOrdenPdf(id);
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
