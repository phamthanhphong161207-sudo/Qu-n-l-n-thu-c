import {
  bigint,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

export const herbs = pgTable('herbs', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  unit: text('unit').notNull().default('kg'),
  stockKg: doublePrecision('stock_kg').notNull().default(0),
  costPrice: bigint('cost_price', { mode: 'number' }).notNull().default(0),
  salePrice: bigint('sale_price', { mode: 'number' }).notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  herbId: integer('herb_id').notNull(),
  type: text('type').notNull(),
  qtyKg: doublePrecision('qty_kg').notNull(),
  unitPrice: bigint('unit_price', { mode: 'number' }).notNull().default(0),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const recipes = pgTable('recipes', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const recipeItems = pgTable('recipe_items', {
  id: serial('id').primaryKey(),
  recipeId: integer('recipe_id').notNull(),
  herbId: integer('herb_id').notNull(),
  qtyKg: doublePrecision('qty_kg').notNull(),
})

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id').notNull(),
  recipeName: text('recipe_name').notNull(),
  doses: integer('doses').notNull().default(1),
  subtotal: bigint('subtotal', { mode: 'number' }).notNull(),
  discount: bigint('discount', { mode: 'number' }).notNull().default(0),
  total: bigint('total', { mode: 'number' }).notNull(),
  paid: bigint('paid', { mode: 'number' }).notNull().default(0),
  paymentMethod: text('payment_method').notNull().default('cash'),
  note: text('note'),
  status: text('status').notNull().default('active'),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const invoiceItems = pgTable('invoice_items', {
  id: serial('id').primaryKey(),
  invoiceId: integer('invoice_id').notNull(),
  herbId: integer('herb_id').notNull(),
  herbName: text('herb_name').notNull(),
  qtyKg: doublePrecision('qty_kg').notNull(),
  unitPrice: bigint('unit_price', { mode: 'number' }).notNull(),
  lineTotal: bigint('line_total', { mode: 'number' }).notNull(),
  unitCost: bigint('unit_cost', { mode: 'number' }),
  orderNo: integer('order_no').notNull().default(1),
  orderName: text('order_name'),
  orderDoses: integer('order_doses'),
})

export const shopSettings = pgTable('shop_settings', {
  id: integer('id').primaryKey().default(1),
  bankName: text('bank_name'),
  accountNumber: text('account_number'),
  accountHolder: text('account_holder'),
  qrImage: text('qr_image'),
})
