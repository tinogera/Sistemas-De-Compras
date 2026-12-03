import { useEffect, useRef } from 'react'
import LoginForm from '../../features/auth/LoginForm.jsx'
import './LoginPage.css'

function FotoParallax() {
  const fotoRef = useRef(null)

  useEffect(() => {
    const movimiento = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    let cuadro

    function mover(evento) {
      if (!movimiento.matches || evento.pointerType === 'touch') return
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        const foto = fotoRef.current
        if (!foto) return
        foto.style.setProperty('--mx', (evento.clientX / window.innerWidth) * 2 - 1)
        foto.style.setProperty('--my', (evento.clientY / window.innerHeight) * 2 - 1)
      })
    }

    window.addEventListener('pointermove', mover, { passive: true })
    return () => {
      window.removeEventListener('pointermove', mover)
      cancelAnimationFrame(cuadro)
    }
  }, [])

  return (
    <aside className="foto" ref={fotoRef} aria-hidden="true">
      <div className="foto-imagen" />
      <div className="foto-tinte" />
      <div className="foto-brillo" />
      <div className="foto-tarjeta foto-tarjeta-aprobada">
        <span className="foto-tarjeta-icono">✓</span>
        <div><strong>Solicitud #1042 aprobada</strong><small>3 ítems · ARS 1.284.500</small></div>
      </div>
      <div className="foto-tarjeta foto-tarjeta-orden">
        <span className="foto-tarjeta-icono">↗</span>
        <div><strong>OC-2291 en camino</strong><small>Llega el jueves</small></div>
      </div>
      <p>Pedís, se aprueba y <span>llega</span>.</p>
    </aside>
  )
}

export default function LoginVista({ avisoInicial }) {
  return (
    <div className="dividida">
      <FotoParallax />
      <main className="escena">
        <div className="contenido">
          <div className="cabecera">
            <h1>Ingresá a <span>Compras</span></h1>
            <p>Usá el email y la contraseña de tu cuenta de la empresa.</p>
          </div>
          <div className="tarjeta login-tarjeta">
            <LoginForm avisoInicial={avisoInicial} />
            <p className="ayuda">¿No tenés cuenta? Pedísela a un administrador de tu área.</p>
          </div>
        </div>
      </main>
    </div>
  )
}
