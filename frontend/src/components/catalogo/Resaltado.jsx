import { norm } from '../../utils/catalogo';

/** Muestra `texto` con la parte que coincide con `q` marcada (sin tildes ni mayúsculas). */
export default function Resaltado({ texto, q }) {
  if (!q) return texto;
  const i = norm(texto).indexOf(norm(q));
  if (i < 0) return texto;
  const n = q.trim().length;
  return (
    <>
      {texto.slice(0, i)}
      <mark>{texto.slice(i, i + n)}</mark>
      {texto.slice(i + n)}
    </>
  );
}
