import { NF, fmtF } from '../../utils/formato';
import { totalConEnvio } from '../../utils/ordenes';

/** Vista previa de cómo sale la orden en el PDF */
export default function OrdenDocumento({ orden: o }) {
  return (
    <div className="doc">
      <div className="doc__cab">
        <span className="doc__marca"><i />Compras</span>
        <span className="doc__num">
          ORDEN DE PEDIDO<b>N° {o.numero}</b>{fmtF(o.emitidaEn)}
        </span>
      </div>

      <dl className="doc__para">
        <dt>Proveedor</dt><dd>{o.proveedorRazonSocial}</dd>
        <dt>Solicitud</dt><dd>#{o.solicitudId} · {o.solicitanteSector}</dd>
      </dl>

      <table>
        <thead>
          <tr>
            <th>Detalle</th>
            <th className="der">Cant.</th>
            <th className="der">Unitario</th>
            <th className="der">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              {o.detalle}
              <br />
              <span style={{ color: '#6f685d', fontSize: 11 }}>
                {o.tipo === 'PRODUCTO' ? 'Producto' : 'Servicio'}
              </span>
            </td>
            <td className="der">{NF.format(o.cantidad)}</td>
            <td className="der">{NF.format(o.precioUnitario)}</td>
            <td className="der">{NF.format(o.precioTotal)}</td>
          </tr>
        </tbody>
        <tfoot>
          {o.montoEnvio ? (
            <tr>
              <td colSpan={3}>Envío</td>
              <td className="der">{NF.format(o.montoEnvio)}</td>
            </tr>
          ) : null}
          <tr className="total">
            <td colSpan={3}>Total {o.moneda}</td>
            <td className="der">{NF.format(totalConEnvio(o))}</td>
          </tr>
        </tfoot>
      </table>

      <p className="doc__pie">Generada automáticamente al registrar la compra del ítem #{o.itemId}.</p>
    </div>
  );
}
