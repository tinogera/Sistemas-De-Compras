import { useCallback, useEffect, useRef, useState } from 'react'

// Paso activo del hero = el último cuyo borde superior ya pasó el 60 % de la altura de la ventana
// (mismo criterio que js/hero.js del HomeMock). Devuelve el índice, los refs de los pasos y irAlPaso.
const LINEA = 0.6

export function usePasoActivo(cantidad) {
  const pasos = useRef([])
  const [activo, setActivo] = useState(0)

  useEffect(() => {
    let raf = 0
    const calcular = () => {
      raf = 0
      const linea = window.innerHeight * LINEA
      let a = 0
      pasos.current.slice(0, cantidad).forEach((el, i) => {
        if (el && el.getBoundingClientRect().top < linea) a = i
      })
      setActivo(a)
    }
    const alScrollear = () => { if (!raf) raf = requestAnimationFrame(calcular) }
    window.addEventListener('scroll', alScrollear, { passive: true })
    window.addEventListener('resize', alScrollear)
    calcular()
    return () => {
      window.removeEventListener('scroll', alScrollear)
      window.removeEventListener('resize', alScrollear)
      cancelAnimationFrame(raf)
    }
  }, [cantidad])

  const irAlPaso = useCallback((i) => {
    const el = pasos.current[i]
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY - window.innerHeight * LINEA + 40
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: Math.max(0, y), behavior: suave ? 'smooth' : 'auto' })
  }, [])

  return { activo, pasos, irAlPaso }
}
