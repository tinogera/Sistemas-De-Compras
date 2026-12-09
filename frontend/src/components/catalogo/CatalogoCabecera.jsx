import { Link } from 'react-router';
import { cx } from '../../utils/formato';

const BAJADAS = {
  proveedores: 'A quién le comprás y qué te vende. Las categorías de cada proveedor deciden a quién te sugerimos al cotizar.',
  categorias: 'Las categorías nuevas las escriben los solicitantes al pedir. Revisalas: confirmalas o unificalas con la que ya existe.',
};

/**
 * Título, pestañas Proveedores / Categorías (son rutas) y, a la derecha, la acción de la pantalla.
 * `onIr(evento, ruta)` deja que la pantalla frene el cambio de pestaña si hay cambios sin guardar.
 * nuevas: categorías por revisar (contador amarillo). conteos: { proveedores?, categorias? } (null = no se muestra).
 */
export default function CatalogoCabecera({ activa, nuevas = 0, conteos = {}, onIr, children }) {
  const pestanias = [
    ['proveedores', 'Proveedores', '/catalogo/proveedores'],
    ['categorias', 'Categorías', '/catalogo/categorias'],
  ];
  return (
    <>
      <div className="encabezado">
        <div>
          <h1 className="titulo">Catálogo</h1>
          <p className="bajada">{BAJADAS[activa]}</p>
        </div>
        {children}
      </div>
      <nav className="pestanias" aria-label="Catálogo">
        {pestanias.map(([clave, titulo, ruta]) => {
          const n = clave === 'categorias' ? nuevas : 0;
          const conteo = conteos[clave];
          return (
            <Link
              key={clave}
              to={ruta}
              aria-current={activa === clave ? 'page' : undefined}
              onClick={(e) => onIr?.(e, ruta)}
            >
              {titulo}
              {n > 0 && <span className="contador contador--aviso" title="Por revisar">{n}</span>}
              {!n && conteo != null && <span className={cx('contador', 'contador--gris')}>{conteo}</span>}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
