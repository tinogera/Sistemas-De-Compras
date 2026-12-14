import Icon from '../Icon';

const MONEDAS = [
  ['', 'Todas'],
  ['ARS', 'ARS'],
  ['USD', 'USD'],
];

export default function Filtros({ buscar, prov, mon, proveedores, onCambiar }) {
  return (
    <form className="filtros" onSubmit={(e) => e.preventDefault()}>
      <div className="campo">
        <label htmlFor="f-buscar">Buscar</label>
        <div className="buscar">
          <Icon name="lupa" />
          <input
            id="f-buscar"
            className="input"
            type="search"
            placeholder="N° de orden, ítem o solicitud"
            value={buscar}
            onChange={(e) => onCambiar({ buscar: e.target.value })}
          />
        </div>
      </div>

      <div className="campo f-prov">
        <label htmlFor="f-prov">Proveedor</label>
        <select
          id="f-prov"
          className="select"
          value={prov}
          onChange={(e) => onCambiar({ prov: e.target.value })}
        >
          <option value="">Todos</option>
          {proveedores.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      <div className="campo">
        <span className="campo__titulo" id="t-mon">Moneda</span>
        <div className="segmentos" role="group" aria-labelledby="t-mon">
          {MONEDAS.map(([valor, etiqueta]) => (
            <button
              key={valor || 'todas'}
              type="button"
              aria-pressed={mon === valor}
              onClick={() => onCambiar({ mon: valor })}
            >
              {etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div className="filtros__fin">
        <span className="orden-fijo">
          <Icon name="orden" />
          Más nuevas primero
        </span>
      </div>
    </form>
  );
}
