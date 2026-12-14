import Icon from '../ordenes/Icon';
import { useDialogo } from '../../hooks/useDialogo';

/**
 * Modal de confirmación genérico (<dialog>). Esc y el backdrop llaman a onCerrar.
 * `error` (opcional) muestra un aviso si la acción falló.
 */
export default function ConfirmarModal({
  abierto, titulo, textoCancelar = 'Cancelar', textoOk, ocupado = false, error,
  onCerrar, onConfirmar, children,
}) {
  const ref = useDialogo(abierto, onCerrar);
  return (
    <dialog ref={ref} className="modal" aria-labelledby="confirmar-titulo">
      {abierto && (
        <>
          <div className="modal__cab"><h2 id="confirmar-titulo">{titulo}</h2></div>
          <div className="modal__cuerpo">
            {children}
            {error && (
              <div className="aviso aviso--error" role="alert">
                <Icon name="error" />
                <div className="aviso__cuerpo">{error.mensaje ?? error.message ?? 'No pudimos completar la acción.'}</div>
              </div>
            )}
          </div>
          <div className="modal__pie">
            <button type="button" className="btn btn--fantasma" onClick={onCerrar}>{textoCancelar}</button>
            <button type="button" className="btn btn--primario" disabled={ocupado} onClick={onConfirmar}>
              {ocupado ? <span className="girador" aria-label="Procesando" /> : textoOk}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
