import { useEffect, useRef } from 'react'
import LoginForm from '../../features/auth/LoginForm.jsx'
import './LoginPage.css'

export default function LoginPage({ avisoInicial, alIngresar }) {
  const fotoRef = useRef(null)

  useEffect(() => {
    const movimiento = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    let cuadro
    function mover(evento) {
      if (!movimiento.matches || evento.pointerType === 'touch') return
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        fotoRef.current?.style.setProperty('--mx', (evento.clientX / window.innerWidth) * 2 - 1)
        fotoRef.current?.style.setProperty('--my', (evento.clientY / window.innerHeight) * 2 - 1)
      })
    }
    window.addEventListener('pointermove', mover, { passive: true })
    return () => {
      window.removeEventListener('pointermove', mover)
      cancelAnimationFrame(cuadro)
    }
  }, [])

  return (
    <div className="dividida">
      <aside className="foto" ref={fotoRef} aria-hidden="true">
        <div className="foto-imagen" />
        <div className="foto-tinte" />
        <p>Pedís, se aprueba y <span>llega</span>.</p>
      </aside>
      <main className="escena">
        <div className="contenido">
          <div className="cabecera">
            <h1>Ingresá a <span>Compras</span></h1>
            <p>Usá el email y la contraseña de tu cuenta de la empresa.</p>
          </div>
          <div className="tarjeta login-tarjeta">
            <LoginForm avisoInicial={avisoInicial} alIngresar={alIngresar} />
            <p className="ayuda">¿No tenés cuenta? Pedísela a un administrador de tu área.</p>
          </div>
        </div>
      </main>
    </div>
  )
}
