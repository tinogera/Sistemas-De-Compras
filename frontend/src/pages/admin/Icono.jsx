const trazos = {
  chevron: <path d="M9 6l6 6-6 6" />,
  error: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  aviso: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  lupa: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  usuarios: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0113 0" /><path d="M16 4.5a3.5 3.5 0 010 7M18 20a6.5 6.5 0 00-2.5-5.1" /></>,
  edificio: <path d="M4 21V5l8-3v19M12 21V9l8 3v9M2 21h20M7 8h2M7 12h2M7 16h2M15 14h2M15 17h2" />,
}

export default function Icono({ nombre, className }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">{trazos[nombre]}</svg>
}
