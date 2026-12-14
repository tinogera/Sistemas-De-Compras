const Linea = ({ w, h = 14 }) => <div className="esq" style={{ width: w, height: h }} />;

/** Mientras carga el ítem: mismas proporciones que la pantalla. */
export default function GestionEsqueleto() {
  return (
    <div aria-busy="true" aria-label="Cargando el ítem">
      <div style={{ display: 'grid', gap: 14, margin: '10px 0 24px' }}>
        <Linea w="120px" h={12} /><Linea w="360px" h={34} /><Linea w="240px" h={20} />
      </div>
      <div className="esq" style={{ height: 52, marginBottom: 24, borderRadius: 8 }} />
      <div className="grilla">
        <div className="columna">
          {[1, 2].map((n) => (
            <div key={n} className="card">
              <div className="card__cuerpo" style={{ display: 'grid', gap: 14 }}>
                <Linea w="40%" h={18} /><Linea w="100%" h={44} /><Linea w="100%" h={44} /><Linea w="100%" h={44} />
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card__cuerpo" style={{ display: 'grid', gap: 14 }}>
            <Linea w="50%" /><Linea w="100%" h={64} /><Linea w="100%" h={120} /><Linea w="100%" h={52} />
          </div>
        </div>
      </div>
    </div>
  );
}
