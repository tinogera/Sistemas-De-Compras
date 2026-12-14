import Icon from './Icon';
import './Toasts.css';

const ICONOS = { exito: 'check', nuevo: 'mas', error: 'error' };

/** Avisos temporales de toda la app. Se usa junto con `useToasts()`. */
export default function Toasts({ toasts, onCerrar }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tipo}`} role="status">
          <Icon name={ICONOS[t.tipo] ?? 'info'} />
          <div>
            <b>{t.titulo}</b>
            {t.texto && <span>{t.texto}</span>}
          </div>
          <button type="button" className="toast__cerrar" aria-label="Cerrar" onClick={() => onCerrar(t.id)}>×</button>
        </div>
      ))}
    </div>
  );
}
