const PATHS = {
  reloj: (<><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  pdf: (<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /><path d="M10 14h4M10 17h4" /></>),
  descarga: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  aviso: (<><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>),
  error: (<><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>),
  info: (<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>),
  caja: (<><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>),
  lupa: (<><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>),
  orden: <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  vacio: <circle cx="12" cy="12" r="8" strokeDasharray="3 3" />,
  mas: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  candado: (<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>),
  clip: <path d="M21 12.5l-8.5 8.5a5 5 0 01-7-7L14 5.5a3.3 3.3 0 014.7 4.7L10.2 18.7a1.7 1.7 0 01-2.4-2.4L15.5 8.6" />,
  doc: (<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></>),
  sinResultados: (<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5M8.5 11h5" /></>),
};

export default function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
