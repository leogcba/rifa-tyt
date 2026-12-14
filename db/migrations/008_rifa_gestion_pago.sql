ALTER TABLE rifa
  ADD COLUMN IF NOT EXISTS mostrar_info_pago boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pago_alias varchar(120) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pago_whatsapp varchar(40) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pago_destinatario varchar(200) NOT NULL DEFAULT '';