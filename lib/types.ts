export type Herb = {
  id: number
  name: string
  stockKg: number
  costPrice: number
  salePrice: number
}

export type StockMovement = {
  id: number
  herbId: number
  herbName: string
  type: string
  qtyKg: number
  unitPrice: number
  note: string | null
  createdAt: Date
}

export type RecipeWithItems = {
  id: number
  name: string
  note: string | null
  items: { herbId: number; qtyKg: number }[]
}

export type Customer = {
  id: number
  name: string
  phone: string
}

export type InvoiceItemView = {
  herbId: number
  herbName: string
  qtyKg: number
  unitPrice: number
  lineTotal: number
  orderNo: number
  orderName: string | null
  orderDoses: number | null
}

export type InvoiceStatus = 'active' | 'cancelled'

export type InvoiceWithItems = {
  id: number
  customerId: number
  customerName: string
  customerPhone: string
  recipeName: string
  doses: number
  subtotal: number
  discount: number
  total: number
  paid: number
  paymentMethod: string
  note: string | null
  status: InvoiceStatus
  updatedAt: Date | null
  createdAt: Date
  items: InvoiceItemView[]
}

export type CustomerSummary = {
  id: number
  name: string
  phone: string
  invoiceCount: number
  total: number
  paid: number
  debt: number
  lastPurchaseAt: number | null
}

export type ShopSettings = {
  bankName: string | null
  accountNumber: string | null
  accountHolder: string | null
  qrImage: string | null
}

export type DraftItem = { herbId: number; qtyKg: number; unitPrice: number }

export type DraftOrder = { recipeName: string; doses: number; items: DraftItem[] }

export type ReportRow = {
  key: string
  label: string
  invoices: number
  revenue: number
  cost: number
  profit: number
}

export type ReportHerb = { name: string; qtyKg: number; revenue: number; profit: number }

export type ReportData = {
  from: string
  to: string
  groupBy: 'day' | 'month'
  invoiceCount: number
  cancelledCount: number
  revenue: number
  discount: number
  cost: number
  profit: number
  paid: number
  debt: number
  rows: ReportRow[]
  topHerbs: ReportHerb[]
}
