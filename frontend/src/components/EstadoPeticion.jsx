export default function EstadoPeticion({ error, reintentar }) {
  if (!error) return null
  const conflicto = error.codigo === 'CONFLICTO_VERSION'
  const reasignado = error.codigo === 'YA_ASIGNADO'
  return (
    <div className="error-peticion" role="alert">
      <p>{conflicto ? 'Alguien modificó esto mientras lo tenías abierto.' : error.mensaje ?? error.message}</p>
      <button type="button" className="secundaria" onClick={reintentar}>
        {conflicto || reasignado ? 'Recargar' : 'Reintentar'}
      </button>
    </div>
  )
}
