import Icon from './Icon';
import { cx } from '../../utils/formato';

/** variante: undefined | 'error' | 'exito' */
export default function EstadoVacio({ icono, titulo, texto, variante, codigo, children }) {
  return (
    <div className="estado">
      <div className={cx('estado__icono', variante && `estado__icono--${variante}`)}>
        <Icon name={icono} />
      </div>
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {children && <div className="acciones">{children}</div>}
      {codigo && <span className="codigo">{codigo}</span>}
    </div>
  );
}
