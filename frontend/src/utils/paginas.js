/** El backend puede devolver un arreglo o una página ({ contenido: [...], totalElementos, totalPaginas }). */
export function extraerLista(r) {
  if (Array.isArray(r)) return r;
  return r?.contenido ?? r?.content ?? r?.items ?? [];
}

/** @returns {{ items: object[], total: number, paginas: number }} */
export function normalizarPagina(r) {
  const items = extraerLista(r);
  return {
    items,
    total: r?.totalElementos ?? r?.totalElements ?? items.length,
    paginas: r?.totalPaginas ?? r?.totalPages ?? 1,
  };
}
