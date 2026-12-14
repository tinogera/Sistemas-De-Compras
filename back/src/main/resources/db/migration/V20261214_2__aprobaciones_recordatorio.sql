-- T23.8: último recordatorio mandado al aprobador de cada paso (null = nunca), para no repetirlo antes de tiempo.
ALTER TABLE aprobaciones.paso_item ADD COLUMN ultimo_recordatorio_en TIMESTAMPTZ;
