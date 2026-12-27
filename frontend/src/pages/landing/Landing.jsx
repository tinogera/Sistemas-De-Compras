import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { usePasoActivo } from './usePasoActivo.js'
import './Landing.css'

// Landing pública (HomeMock aprobado). Se ve en / sin sesión; con sesión / lleva a /inicio.
const pasos = [
  {
    titulo: 'Cargás tu pedido', leyenda: 'Cargás tu pedido', alt: 'cargar un pedido',
    texto: 'Qué necesitás, cuántos, para cuándo y con qué urgencia. Si tenés una especificación, la adjuntás.',
    icono: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1" /><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" /></>,
  },
  {
    titulo: 'Compras cotiza', leyenda: 'Compras cotiza', alt: 'Compras cotiza',
    texto: 'Compras busca precios y actualiza el total. Ves el estimado y el precio final lado a lado.',
    icono: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.5" /></>,
  },
  {
    titulo: 'Se aprueba', leyenda: 'Se aprueba', alt: 'se aprueba',
    texto: 'Cada paso aparece en orden: quién aprobó, cuándo y a quién le toca ahora.',
    icono: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8L16.5 9.5" /></>,
  },
  {
    titulo: 'Te avisamos cuando está listo', leyenda: 'Te avisamos', alt: 'te avisamos',
    texto: 'Cuando la compra se concreta te llega el aviso, y la solicitud queda como comprada.',
    icono: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  },
]

const dosCifras = (n) => String(n).padStart(2, '0')
const activa = (base, si) => base + (si ? ' is-activo' : '')

export default function Landing() {
  const { activo, pasos: refs, irAlPaso } = usePasoActivo(pasos.length)
  const [menuAbierto, setMenuAbierto] = useState(false)

  useEffect(() => { document.title = 'Compras · Pedir y comprar, sin vueltas' }, [])

  useEffect(() => {
    if (!menuAbierto) return
    const alTeclear = (e) => { if (e.key === 'Escape') setMenuAbierto(false) }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [menuAbierto])

  return (
    <div className="ld">
      <header className={'ld-nav' + (menuAbierto ? ' is-abierto' : '')}>
        <div className="ld-nav__inner">
          <Link className="ld-logo" to="/"><span className="ld-logo__marca" aria-hidden="true" /><span className="ld-logo__texto">Compras</span></Link>
          <nav className="ld-nav__links" id="ld-nav-links" aria-label="Principal">
            <a href="#como-funciona" onClick={() => setMenuAbierto(false)}>Cómo funciona</a>
          </nav>
          <div className="ld-nav__acciones">
            <Link className="ld-btn ld-btn--primario ld-btn--nav" to="/login">Ingresar <span className="ld-solo-escritorio" aria-hidden="true">→</span></Link>
            <button className="ld-btn-menu" type="button" aria-label="Menú" aria-expanded={menuAbierto} aria-controls="ld-nav-links"
              onClick={() => setMenuAbierto((abierto) => !abierto)}>≡</button>
          </div>
        </div>
      </header>

      <main className="ld-hero">
        <div className="ld-intro">
          <span className="ld-chip">SISTEMA INTERNO DE COMPRAS</span>
          <h1>Pedir y comprar,<br /><span>sin vueltas.</span></h1>
          <p className="ld-bajada">Cargás tu pedido, Compras cotiza, se aprueba y te avisamos cuando está listo.<span className="ld-solo-escritorio"> Todo en un solo lugar.</span></p>
          <div className="ld-acciones">
            <Link className="ld-btn ld-btn--primario" to="/login">Ingresar <span aria-hidden="true">→</span></Link>
            <a className="ld-btn ld-btn--secundario" href="#como-funciona">Ver cómo funciona</a>
          </div>
        </div>

        <div className="ld-escena">
          <div className="ld-halo ld-halo--1" aria-hidden="true" />
          <div className="ld-halo ld-halo--2" aria-hidden="true" />
          <div className="ld-marco-wrap">
            <div className="ld-resplandor" aria-hidden="true" />
            <div className="ld-marco">
              <span className="ld-etiqueta">IMAGEN GENÉRICA</span>
              {pasos.map(({ alt, icono }, i) => (
                <div key={alt} className={activa('ld-panel ld-panel--' + (i + 1), i === activo)} role="img" aria-label={'Imagen genérica: ' + alt}>
                  <div className="ld-deco ld-blob" aria-hidden="true" /><div className="ld-deco ld-tarjeta" aria-hidden="true" /><div className="ld-deco ld-aro" aria-hidden="true" />
                  <div className="ld-icono"><svg aria-hidden="true" viewBox="0 0 24 24">{icono}</svg></div>
                </div>
              ))}
            </div>
          </div>

          <div className="ld-pie">
            <div className="ld-leyendas" aria-live="polite">
              {pasos.map(({ titulo, texto }, i) => (
                <div key={titulo} className={activa('ld-leyenda', i === activo)}>
                  <div className="ld-leyenda__titulo">{dosCifras(i + 1)} · {titulo}</div>
                  <div className="ld-leyenda__texto">{texto}</div>
                </div>
              ))}
            </div>
            <div className="ld-progreso">
              {pasos.map(({ leyenda }, i) => (
                <button key={leyenda} type="button" className={activa('ld-progreso__btn', i === activo)}
                  aria-label={'Ir al paso ' + (i + 1) + ': ' + leyenda} aria-current={i === activo ? 'step' : undefined}
                  onClick={() => irAlPaso(i)}><span /></button>
              ))}
              <span className="ld-contador">{dosCifras(activo + 1)} / {dosCifras(pasos.length)}</span>
            </div>
          </div>
        </div>

        {/* En celular se ven como secciones; en escritorio son solo espacio de scroll
            y el texto del paso activo aparece en el pie de la escena. */}
        <div className="ld-pasos" id="como-funciona">
          {pasos.map(({ titulo, texto }, i) => (
            <section key={titulo} className="ld-paso" ref={(el) => { refs.current[i] = el }}>
              <span className="ld-paso__num">{dosCifras(i + 1)}</span>
              <h2>{titulo}</h2>
              <p>{texto}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
