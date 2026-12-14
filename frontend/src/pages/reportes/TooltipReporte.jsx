import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// dato: { titulo, filas: [[color, nombre, valor]], total: [etiqueta, valor], pie? } | null
// x, y: coordenadas de pantalla (clientX / clientY) del puntero o del foco.
export default function TooltipReporte({ dato, x, y, onOcultar }) {
    const ref = useRef(null)
    const [pos, setPos] = useState({ left: 0, top: 0 })

    // Mide el tooltip ya renderizado (visible) y lo acomoda sin salirse de la ventana. Igual que mostrarTip del mock.
    useLayoutEffect(() => {
        if (!dato || !ref.current) return
        const { width, height } = ref.current.getBoundingClientRect()
        setPos({
            left: Math.min(x + 14, window.innerWidth - width - 8),
            top: Math.max(8, y - height - 12),
        })
    }, [dato, x, y])

    // Escape y scroll lo ocultan.
    useEffect(() => {
        if (!dato) return undefined
        const alTeclear = (e) => { if (e.key === 'Escape') onOcultar() }
        const alScrollear = () => onOcultar()
        document.addEventListener('keydown', alTeclear)
        window.addEventListener('scroll', alScrollear, { passive: true })
        return () => {
            document.removeEventListener('keydown', alTeclear)
            window.removeEventListener('scroll', alScrollear)
        }
    }, [dato, onOcultar])

    return (
        <div className="tip" role="tooltip" ref={ref} hidden={!dato} style={{ left: pos.left, top: pos.top }}>
            {dato && (
                <>
                    <b>{dato.titulo}</b>
                    {dato.filas.map(([color, nombre, valor]) => (
                        <div className="tip__fila" key={nombre}>
                            <span><i style={{ background: color }} />{nombre}</span>
                            <span>{valor}</span>
                        </div>
                    ))}
                    <div className="tip__fila tip__total">
                        <span>{dato.total[0]}</span>
                        <span>{dato.total[1]}</span>
                    </div>
                    {dato.pie && <div style={{ marginTop: 4 }}>{dato.pie}</div>}
                </>
            )}
        </div>
    )
}
