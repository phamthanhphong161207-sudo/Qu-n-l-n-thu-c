import { asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  customers,
  herbs,
  invoiceItems,
  invoices,
  recipeItems,
  recipes,
  shopSettings,
  stockMovements,
} from '@/lib/db/schema'
import type {
  Customer,
  CustomerSummary,
  Herb,
  InvoiceWithItems,
  RecipeWithItems,
  ShopSettings,
  StockMovement,
} from '@/lib/types'

export async function loadAppData() {
  const [
    herbRows,
    movementRows,
    recipeRows,
    recipeItemRows,
    customerRows,
    invoiceRows,
    itemRows,
    settingsRows,
    customerStatRows,
  ] =
    await Promise.all([
      db.select().from(herbs).orderBy(asc(herbs.name)),
      db
        .select({
          id: stockMovements.id,
          herbId: stockMovements.herbId,
          herbName: herbs.name,
          type: stockMovements.type,
          qtyKg: stockMovements.qtyKg,
          unitPrice: stockMovements.unitPrice,
          note: stockMovements.note,
          createdAt: stockMovements.createdAt,
        })
        .from(stockMovements)
        .innerJoin(herbs, eq(herbs.id, stockMovements.herbId))
        .orderBy(desc(stockMovements.createdAt))
        .limit(100),
      db.select().from(recipes).orderBy(desc(recipes.createdAt)),
      db.select().from(recipeItems),
      db.select().from(customers).orderBy(asc(customers.name)),
      db
        .select({
          id: invoices.id,
          customerId: invoices.customerId,
          customerName: customers.name,
          customerPhone: customers.phone,
          recipeName: invoices.recipeName,
          doses: invoices.doses,
          subtotal: invoices.subtotal,
          discount: invoices.discount,
          total: invoices.total,
          paid: invoices.paid,
          paymentMethod: invoices.paymentMethod,
          note: invoices.note,
          status: invoices.status,
          updatedAt: invoices.updatedAt,
          createdAt: invoices.createdAt,
        })
        .from(invoices)
        .innerJoin(customers, eq(customers.id, invoices.customerId))
        .orderBy(desc(invoices.createdAt))
        .limit(500),
      db.select().from(invoiceItems),
      db.select().from(shopSettings).where(eq(shopSettings.id, 1)),
      db
        .select({
          customerId: invoices.customerId,
          count: sql<number>`count(*)::int`,
          total: sql<number>`coalesce(sum(${invoices.total}), 0)::float8`,
          paid: sql<number>`coalesce(sum(${invoices.paid}), 0)::float8`,
          lastAt: sql<number | null>`(extract(epoch from max(${invoices.createdAt})) * 1000)::float8`,
        })
        .from(invoices)
        .where(eq(invoices.status, 'active'))
        .groupBy(invoices.customerId),
    ])

  const herbList: Herb[] = herbRows.map((h) => ({
    id: h.id,
    name: h.name,
    stockKg: h.stockKg,
    costPrice: h.costPrice,
    salePrice: h.salePrice,
  }))

  const recipeList: RecipeWithItems[] = recipeRows.map((r) => ({
    id: r.id,
    name: r.name,
    note: r.note,
    items: recipeItemRows
      .filter((i) => i.recipeId === r.id)
      .map((i) => ({ herbId: i.herbId, qtyKg: i.qtyKg })),
  }))

  const itemsByInvoice = new Map<number, InvoiceWithItems['items']>()
  for (const item of itemRows) {
    const list = itemsByInvoice.get(item.invoiceId) ?? []
    list.push({
      herbId: item.herbId,
      herbName: item.herbName,
      qtyKg: item.qtyKg,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      orderNo: item.orderNo,
      orderName: item.orderName,
      orderDoses: item.orderDoses,
    })
    itemsByInvoice.set(item.invoiceId, list)
  }

  const invoiceList: InvoiceWithItems[] = invoiceRows.map((inv) => ({
    ...inv,
    status: inv.status === 'cancelled' ? 'cancelled' : 'active',
    items: itemsByInvoice.get(inv.id) ?? [],
  }))

  const customerList: Customer[] = customerRows.map((c) => ({ id: c.id, name: c.name, phone: c.phone }))
  const movements: StockMovement[] = movementRows

  const statByCustomer = new Map(customerStatRows.map((r) => [r.customerId, r]))
  const customerSummaries: CustomerSummary[] = customerRows
    .map((c) => {
      const stat = statByCustomer.get(c.id)
      const total = stat?.total ?? 0
      const paid = stat?.paid ?? 0
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        invoiceCount: stat?.count ?? 0,
        total,
        paid,
        debt: Math.max(0, total - paid),
        lastPurchaseAt: stat?.lastAt ?? null,
      }
    })
    .sort((a, b) => (b.lastPurchaseAt ?? 0) - (a.lastPurchaseAt ?? 0) || a.name.localeCompare(b.name, 'vi'))

  const s = settingsRows[0]
  const settings: ShopSettings = {
    bankName: s?.bankName ?? null,
    accountNumber: s?.accountNumber ?? null,
    accountHolder: s?.accountHolder ?? null,
    qrImage: s?.qrImage ?? null,
  }

  return {
    herbs: herbList,
    movements,
    recipes: recipeList,
    customers: customerList,
    customerSummaries,
    invoices: invoiceList,
    settings,
  }
}

export type AppData = Awaited<ReturnType<typeof loadAppData>>
