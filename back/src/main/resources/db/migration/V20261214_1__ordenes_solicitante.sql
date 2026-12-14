-- Quién pidió cada compra, para mostrarlo en Órdenes. Viaja con los eventos (SolicitudCreada → CompraRegistrada),
-- sin leer tablas de otro módulo. Las filas viejas quedan en null y la pantalla muestra "—".
ALTER TABLE compras.gestion_item ADD COLUMN solicitante_id BIGINT;
ALTER TABLE ordenes.orden_pedido ADD COLUMN solicitante_id BIGINT;
ALTER TABLE ordenes.orden_pedido ADD COLUMN sector_id BIGINT;
