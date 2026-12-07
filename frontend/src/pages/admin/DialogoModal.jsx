import { useEffect, useId, useRef } from 'react'

/** <dialog> nativo controlado por `abierto`. Esc o cerrar por fuera avisan con `onCerrar`. */
export default function DialogoModal({ abierto, onCerrar, titulo, bajada, pie, children, onSubmit }) {
  const dialogo = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    const el = dialogo.current
    if (abierto && !el.open) el.showModal()
    if (!abierto && el.open) el.close()
  }, [abierto])

  const cuerpo = (
    <>
      <div className="modal__cab">
        <h2 id={idTitulo}>{titulo}</h2>
        {bajada && <p className="modal__bajada">{bajada}</p>}
      </div>
      <div className="modal__cuerpo">{children}</div>
      <div className="modal__pie">{pie}</div>
    </>
  )

  return (
    <dialog ref={dialogo} className="modal" aria-labelledby={idTitulo} onClose={onCerrar}>
      {abierto && (onSubmit ? <form onSubmit={onSubmit} noValidate>{cuerpo}</form> : cuerpo)}
    </dialog>
  )
}
