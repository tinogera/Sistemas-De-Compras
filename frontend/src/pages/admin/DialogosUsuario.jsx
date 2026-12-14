import { useState } from 'react'
import { cambiarPasswordUsuario } from '../../api/admin.js'
import DialogoModal from './DialogoModal.jsx'
import { fuerza, generarClave } from './usuarioUtil.js'

export function DialogoClave({ usuario, onCerrar, onListo }) {
  const [valor, setValor] = useState(generarClave)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    if (valor.length < 8 || valor.length > 72) {
      setError('Tiene que tener entre 8 y 72 caracteres.')
      return
    }
    setGuardando(true)
    setError('')
    try {
      await cambiarPasswordUsuario(usuario.id, { passwordNueva: valor })
      onListo(valor)
    } catch (falla) {
      setGuardando(false)
      setError(falla.mensaje ?? 'No se pudo cambiar la contraseña.')
    }
  }

  return (
    <DialogoModal abierto onCerrar={onCerrar} titulo="Restablecer contraseña" onSubmit={enviar}
      pie={<>
        <button type="button" className="btn btn--fantasma" onClick={onCerrar}>Cancelar</button>
        <button type="submit" className="btn btn--primario" disabled={guardando}>{guardando ? 'Cambiando…' : 'Cambiar contraseña'}</button>
      </>}>
      <p>
        {usuario.nombre} va a tener que entrar con la contraseña nueva. La anterior deja de funcionar
        {usuario.bloqueado > 0 ? ' y se destraba el bloqueo' : ''}.
      </p>
      <div className="campo">
        <label htmlFor="clave-nueva">Contraseña nueva</label>
        <div className="clave-fila">
          <input className="input" id="clave-nueva" autoComplete="new-password" value={valor} disabled={guardando}
            aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'clave-nueva-error' : undefined}
            onChange={(evento) => { setValor(evento.target.value); setError('') }} />
          <button type="button" className="btn btn--secundario" disabled={guardando}
            onClick={() => { setValor(generarClave()); setError('') }}>Generar</button>
        </div>
        <div className="fuerza" data-n={fuerza(valor)} aria-hidden="true"><i /><i /><i /></div>
        {error && <span className="campo__error" id="clave-nueva-error" role="alert">{error}</span>}
      </div>
    </DialogoModal>
  )
}

export function DialogoCredenciales({ datos, onCerrar }) {
  const [copiado, setCopiado] = useState('')
  const texto = `Entrá a Compras: ${window.location.origin}\nEmail: ${datos.email}\nContraseña: ${datos.clave}`

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado('si')
    } catch {
      setCopiado('no')
    }
  }

  return (
    <DialogoModal abierto onCerrar={onCerrar} titulo={datos.titulo}
      bajada="El sistema no manda mails con la contraseña: pasásela vos por un canal seguro."
      pie={<>
        <button type="button" className="btn btn--secundario" onClick={copiar}>{copiado === 'si' ? '✓ Copiado' : 'Copiar los datos'}</button>
        <button type="button" className="btn btn--primario" onClick={onCerrar}>Listo</button>
      </>}>
      <div className="credenciales__caja">
        <span>Entrá a Compras:</span> {window.location.origin}{'\n'}
        <span>Email:</span> {datos.email}{'\n'}
        <span>Contraseña:</span> {datos.clave}
      </div>
      {copiado === 'no' && <p className="campo__error" role="alert">No se pudo copiar automáticamente: copiala a mano.</p>}
      <p className="nota">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
        <span>Después de cerrar esta ventana no se puede volver a ver: si se pierde, restablecela.</span>
      </p>
    </DialogoModal>
  )
}
