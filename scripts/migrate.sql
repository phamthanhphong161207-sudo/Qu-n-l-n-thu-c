-- Chạy an toàn nhiều lần (idempotent): tạo bảng nếu chưa có, thêm cột mới nếu thiếu.

CREATE TABLE IF NOT EXISTS herbs (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  unit text NOT NULL DEFAULT 'kg',
  stock_kg double precision NOT NULL DEFAULT 0,
  cost_price bigint NOT NULL DEFAULT 0,
  sale_price bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id serial PRIMARY KEY,
  herb_id integer NOT NULL,
  type text NOT NULL,
  qty_kg double precision NOT NULL,
  unit_price bigint NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recipes (
  id serial PRIMARY KEY,
  name text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recipe_items (
  id serial PRIMARY KEY,
  recipe_id integer NOT NULL,
  herb_id integer NOT NULL,
  qty_kg double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id serial PRIMARY KEY,
  name text NOT NULL,
  phone text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoices (
  id serial PRIMARY KEY,
  customer_id integer NOT NULL,
  recipe_name text NOT NULL,
  doses integer NOT NULL DEFAULT 1,
  subtotal bigint NOT NULL,
  discount bigint NOT NULL DEFAULT 0,
  total bigint NOT NULL,
  paid bigint NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'cash',
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id serial PRIMARY KEY,
  invoice_id integer NOT NULL,
  herb_id integer NOT NULL,
  herb_name text NOT NULL,
  qty_kg double precision NOT NULL,
  unit_price bigint NOT NULL,
  line_total bigint NOT NULL
);

CREATE TABLE IF NOT EXISTS shop_settings (
  id integer PRIMARY KEY DEFAULT 1,
  bank_name text,
  account_number text,
  account_holder text,
  qr_image text
);

-- ===== Cột mới cho: hủy/sửa hóa đơn, nhiều đơn thuốc trong 1 hóa đơn, lợi nhuận =====
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS updated_at timestamptz;

ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS unit_cost bigint;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS order_no integer NOT NULL DEFAULT 1;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS order_name text;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS order_doses integer;

-- Điền dữ liệu cho hóa đơn cũ (chỉ cập nhật dòng còn trống)
UPDATE invoice_items it
   SET order_name = i.recipe_name, order_doses = i.doses
  FROM invoices i
 WHERE it.invoice_id = i.id AND it.order_name IS NULL;

UPDATE invoice_items it
   SET unit_cost = h.cost_price
  FROM herbs h
 WHERE it.herb_id = h.id AND it.unit_cost IS NULL;

CREATE INDEX IF NOT EXISTS invoices_created_at_idx ON invoices (created_at);
CREATE INDEX IF NOT EXISTS invoices_customer_id_idx ON invoices (customer_id);
CREATE INDEX IF NOT EXISTS invoice_items_invoice_id_idx ON invoice_items (invoice_id);
