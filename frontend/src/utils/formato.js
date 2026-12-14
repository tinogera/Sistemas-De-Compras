const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'full' })

export function fechaDelDia(fecha) {
  return formatoFecha.format(fecha)
}

export function saludoDelDia(fecha) {
  const hora = fecha.getHours()
  if (hora < 12) return 'Buen día.'
  if (hora < 19) return 'Buenas tardes.'
  return 'Buenas noches.'
}

export function iniciales(nombre) {
  return nombre.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase()
}

export const NF = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

const f2 = (n) => String(n).padStart(2, '0');

export const fmtF = (d) => `${f2(d.getDate())}/${f2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
export const fmtH = (d) => `${f2(d.getHours())}:${f2(d.getMinutes())}`;

export function hace(d, ahora) {
  const h = (ahora - d) / 36e5;
  if (h < 1) return 'hace un rato';
  if (h < 24) return `hace ${Math.round(h)} h`;
  const n = Math.round(h / 24);
  return `hace ${n} ${n === 1 ? 'día' : 'días'}`;
}

export const cx = (...clases) => clases.filter(Boolean).join(' ');
