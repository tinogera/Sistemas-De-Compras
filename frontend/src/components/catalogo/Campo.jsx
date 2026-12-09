import { useId } from 'react';
import Icon from '../ordenes/Icon';

/** Etiqueta + input + mensaje de error / ayuda enlazados con aria-describedby. */
export default function Campo({ etiqueta, opcional, error, ayuda, children }) {
  const id = useId();
  const idError = `${id}-e`;
  return (
    <div className="campo">
      <label htmlFor={id}>
        {etiqueta}
        {opcional && <span style={{ fontWeight: 400, color: 'var(--tenue)' }}> (opcional)</span>}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? idError : undefined })}
      {error ? (
        <div className="campo__pie">
          <span className="campo__error" id={idError}><Icon name="error" />{error}</span>
        </div>
      ) : ayuda}
    </div>
  );
}
