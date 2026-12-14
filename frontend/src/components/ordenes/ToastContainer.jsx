import Icon from './Icon';

export default function ToastContainer({ toasts, onCerrar }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tipo}`}>
          <Icon name={{ exito: 'check', nuevo: 'mas' }[t.tipo] ?? 'info'} />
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
