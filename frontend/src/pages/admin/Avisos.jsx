import Icono from './Icono.jsx'

export default function Avisos({ avisos, quitar }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {avisos.map(({ id, tipo, titulo, texto }) => (
        <div key={id} className={'toast toast--' + tipo}>
          <Icono nombre={tipo === 'exito' ? 'check' : 'info'} />
          <div><b>{titulo}</b>{texto && <span>{texto}</span>}</div>
          <button type="button" className="toast__cerrar" aria-label="Cerrar" onClick={() => quitar(id)}>×</button>
        </div>
      ))}
    </div>
  )
}
