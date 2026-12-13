'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm'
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
import { isAuthenticated } from '@/lib/auth'
import { addDays, diffDays, isDateString, vnDayKey, vnDayStart } from '@/lib/dates'
import { formatKg } from '@/lib/format'
import type { DraftOrder, ReportData, ReportHerb, ReportRow } from '@/lib/types'

type ActionResult = { ok: true } | { ok: false; error: string }

const MAX_KG = 100000
const MAX_PRICE = 1_000_000_000

function fail(error: string): ActionResult {
  return { ok: false, error }
}

/** Mọi action đều phải đăng nhập, tránh bị gọi trực tiếp từ bên ngoài. */
async function guard(): Promise<ActionResult | null> {
  if (await isAuthenticated()) return null
  return fail('Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang và đăng nhập lại.')
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

function roundKg(value: number) {
  return Math.round(value * 1000) / 1000
}

function isValidKg(value: number) {
  return Number.isFinite(value) && value > 0 && value <= MAX_KG
}

function isValidPrice(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= MAX_PRICE
}

function cleanText(value: string, max = 200) {
  return String(value ?? '').trim().slice(0, max)
}

/* ---------------- Kho dược liệu ---------------- */

export async function createHerb(input: {
  name: string
  stockKg: number
  costPrice: number
  salePrice: number
}): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  const name = cleanText(input.name, 120)
  const stockKg = roundKg(Number(input.stockKg) || 0)
  const costPrice = Math.round(Number(input.costPrice) || 0)
  const salePrice = Math.round(Number(input.salePrice) || 0)

  if (!name) return fail('Vui lòng nhập tên dược liệu')
  if (stockKg < 0 || stockKg > MAX_KG) return fail('Số kg không hợp lệ')
  if (!isValidPrice(costPrice) || !isValidPrice(salePrice)) return fail('Giá không hợp lệ')

  const existing = await db.select({ id: herbs.id }).from(herbs).where(eq(herbs.name, name))
  if (existing.length > 0) return fail('Dược liệu này đã có trong kho')

  await db.transaction(async (tx) => {
    const [herb] = await tx
      .insert(herbs)
      .values({ name, stockKg, costPrice, salePrice })
      .returning({ id: herbs.id })
    if (stockKg > 0) {
      await tx.insert(stockMovements).values({
        herbId: herb.id,
        type: 'in',
        qtyKg: stockKg,
        unitPrice: costPrice,
        note: 'Tồn đầu khi thêm mới',
      })
    }
  })

  revalidatePath('/')
  return { ok: true }
}

export async function updateHerb(input: {
  id: number
  name: string
  costPrice: number
  salePrice: number
}): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  const name = cleanText(input.name, 120)
  const costPrice = Math.round(Number(input.costPrice) || 0)
  const salePrice = Math.round(Number(input.salePrice) || 0)
  if (!name) return fail('Vui lòng nhập tên dược liệu')
  if (!isValidPrice(costPrice) || !isValidPrice(salePrice)) return fail('Giá không hợp lệ')

  const duplicate = await db
    .select({ id: herbs.id })
    .from(herbs)
    .where(and(eq(herbs.name, name), sql`${herbs.id} <> ${input.id}`))
  if (duplicate.length > 0) return fail('Tên dược liệu đã tồn tại')

  await db.update(herbs).set({ name, costPrice, salePrice }).where(eq(herbs.id, input.id))
  revalidatePath('/')
  return { ok: true }
}

export async function deleteHerb(id: number): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  await db.transaction(async (tx) => {
    await tx.delete(recipeItems).where(eq(recipeItems.herbId, id))
    await tx.delete(stockMovements).where(eq(stockMovements.herbId, id))
    await tx.delete(herbs).where(eq(herbs.id, id))
  })
  revalidatePath('/')
  return { ok: true }
}

export async function adjustStock(input: {
  herbId: number
  type: 'in' | 'out'
  qtyKg: number
  unitPrice: number
  note: string
}): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  const qtyKg = roundKg(Number(input.qtyKg))
  const unitPrice = Math.round(Number(input.unitPrice) || 0)
  const note = cleanText(input.note, 300) || null
  if (!isValidKg(qtyKg)) return fail('Số kg phải lớn hơn 0')
  if (!isValidPrice(unitPrice)) return fail('Giá không hợp lệ')
  if (input.type !== 'in' && input.type !== 'out') return fail('Loại phiếu không hợp lệ')

  try {
    await db.transaction(async (tx) => {
      if (input.type === 'in') {
        const updates: Record<string, unknown> = {
          stockKg: sql`${herbs.stockKg} + ${qtyKg}`,
        }
        if (unitPrice > 0) updates.costPrice = unitPrice
        await tx.update(herbs).set(updates).where(eq(herbs.id, input.herbId))
      } else {
        const updated = await tx
          .update(herbs)
          .set({ stockKg: sql`${herbs.stockKg} - ${qtyKg}` })
          .where(and(eq(herbs.id, input.herbId), gte(herbs.stockKg, qtyKg)))
          .returning({ id: herbs.id })
        if (updated.length === 0) throw new Error('Số lượng xuất vượt quá tồn kho')
      }
      await tx.insert(stockMovements).values({
        herbId: input.herbId,
        type: input.type,
        qtyKg,
        unitPrice,
        note,
      })
    })
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Không thể cập nhật kho')
  }

  revalidatePath('/')
  return { ok: true }
}

/* ---------------- Bài thuốc ---------------- */

function sanitizeRecipeItems(items: { herbId: number; qtyKg: number }[]) {
  const map = new Map<number, number>()
  for (const item of items ?? []) {
    const herbId = Number(item.herbId)
    const qty = roundKg(Number(item.qtyKg))
    if (!Number.isInteger(herbId) || !isValidKg(qty)) continue
    map.set(herbId, roundKg((map.get(herbId) ?? 0) + qty))
  }
  return [...map.entries()].map(([herbId, qtyKg]) => ({ herbId, qtyKg }))
}

export async function saveRecipe(input: {
  id?: number
  name: string
  note: string
  items: { herbId: number; qtyKg: number }[]
}): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  const name = cleanText(input.name, 150)
  const note = cleanText(input.note, 1000) || null
  const items = sanitizeRecipeItems(input.items)
  if (!name) return fail('Vui lòng đặt tên đơn thuốc')
  if (items.length === 0) return fail('Đơn thuốc cần ít nhất 1 dược liệu')

  await db.transaction(async (tx) => {
    let recipeId = input.id
    if (recipeId) {
      await tx.update(recipes).set({ name, note }).where(eq(recipes.id, recipeId))
      await tx.delete(recipeItems).where(eq(recipeItems.recipeId, recipeId))
    } else {
      const [created] = await tx
        .insert(recipes)
        .values({ name, note })
        .returning({ id: recipes.id })
      recipeId = created.id
    }
    await tx
      .insert(recipeItems)
      .values(items.map((i) => ({ recipeId: recipeId!, herbId: i.herbId, qtyKg: i.qtyKg })))
  })

  revalidatePath('/')
  return { ok: true }
}

export async function deleteRecipe(id: number): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  await db.transaction(async (tx) => {
    await tx.delete(recipeItems).where(eq(recipeItems.recipeId, id))
    await tx.delete(recipes).where(eq(recipes.id, id))
  })
  revalidatePath('/')
  return { ok: true }
}

/* ---------------- Bán hàng ---------------- */

const MAX_ORDERS = 10

type PreparedLine = {
  herbId: number
  herbName: string
  qtyKg: number
  unitPrice: number
  unitCost: number
  lineTotal: number
  orderNo: number
  orderName: string
  orderDoses: number
}

type InvoiceInput = {
  customerName: string
  customerPhone: string
  orders: DraftOrder[]
  discount: number
  paid: number
  paymentMethod: 'cash' | 'transfer'
  note: string
}

function validateCustomer(input: { customerName: string; customerPhone: string }) {
  const customerName = cleanText(input.customerName, 120)
  const customerPhone = cleanText(input.customerPhone, 20).replace(/[^\d+]/g, '')
  if (!customerName) return { error: 'Vui lòng nhập tên khách hàng' }
  if (customerPhone.length < 8) return { error: 'Số điện thoại không hợp lệ' }
  return { customerName, customerPhone }
}

/** Kiểm tra và chuẩn hóa các đơn thuốc của hóa đơn; gộp dược liệu trùng trong cùng 1 đơn. */
async function prepareOrders(
  rawOrders: DraftOrder[],
  costOverride?: Map<number, number>,
): Promise<{ error: string } | { lines: PreparedLine[]; recipeName: string; totalDoses: number }> {
  const orders = Array.isArray(rawOrders) ? rawOrders : []
  if (orders.length === 0) return { error: 'Hóa đơn cần ít nhất 1 đơn thuốc' }
  if (orders.length > MAX_ORDERS) return { error: `Tối đa ${MAX_ORDERS} đơn thuốc trong một hóa đơn` }

  const parsed: {
    orderNo: number
    name: string
    doses: number
    itemMap: Map<number, { qtyKg: number; unitPrice: number }>
  }[] = []

  for (let idx = 0; idx < orders.length; idx++) {
    const order = orders[idx]
    const label = orders.length > 1 ? `Đơn thuốc ${idx + 1}: ` : ''
    const doses = Number(order.doses)
    if (!Number.isInteger(doses) || doses < 1 || doses > 200) return { error: `${label}Số thang phải từ 1 đến 200` }

    const itemMap = new Map<number, { qtyKg: number; unitPrice: number }>()
    for (const raw of order.items ?? []) {
      const herbId = Number(raw.herbId)
      const qtyKg = roundKg(Number(raw.qtyKg))
      const unitPrice = Math.round(Number(raw.unitPrice))
      if (!Number.isInteger(herbId)) return { error: `${label}Dược liệu không hợp lệ` }
      if (!isValidKg(qtyKg)) return { error: `${label}Định lượng phải lớn hơn 0` }
      if (!isValidPrice(unitPrice)) return { error: `${label}Giá bán không hợp lệ` }
      const prev = itemMap.get(herbId)
      itemMap.set(herbId, { qtyKg: roundKg((prev?.qtyKg ?? 0) + qtyKg), unitPrice })
    }
    if (itemMap.size === 0) return { error: `${label}Cần ít nhất 1 dược liệu` }

    parsed.push({ orderNo: idx + 1, name: cleanText(order.recipeName, 150) || 'Đơn thuốc lẻ', doses, itemMap })
  }

  const herbIds = [...new Set(parsed.flatMap((p) => [...p.itemMap.keys()]))]
  const herbRows = await db
    .select({ id: herbs.id, name: herbs.name, costPrice: herbs.costPrice })
    .from(herbs)
    .where(inArray(herbs.id, herbIds))
  if (herbRows.length !== herbIds.length) return { error: 'Có dược liệu không còn tồn tại trong kho' }
  const herbById = new Map(herbRows.map((h) => [h.id, h]))

  const lines: PreparedLine[] = []
  for (const p of parsed) {
    for (const [herbId, { qtyKg, unitPrice }] of p.itemMap) {
      const herb = herbById.get(herbId)!
      const totalKg = roundKg(qtyKg * p.doses)
      lines.push({
        herbId,
        herbName: herb.name,
        qtyKg: totalKg,
        unitPrice,
        unitCost: costOverride?.get(herbId) ?? herb.costPrice,
        lineTotal: Math.round(totalKg * unitPrice),
        orderNo: p.orderNo,
        orderName: p.name,
        orderDoses: p.doses,
      })
    }
  }

  return {
    lines,
    recipeName: parsed.map((p) => p.name).join(' + ').slice(0, 300),
    totalDoses: parsed.reduce((s, p) => s + p.doses, 0),
  }
}

function computeTotals(lines: { lineTotal: number }[], discountInput: number, paidInput: number) {
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
  const discount = Math.min(Math.max(Math.round(Number(discountInput) || 0), 0), subtotal)
  const total = subtotal - discount
  const paid = Math.min(Math.max(Math.round(Number(paidInput) || 0), 0), total)
  return { subtotal, discount, total, paid }
}

function sumByHerb(rows: { herbId: number; qtyKg: number }[]) {
  const map = new Map<number, number>()
  for (const r of rows) map.set(r.herbId, roundKg((map.get(r.herbId) ?? 0) + r.qtyKg))
  return map
}

async function deductStock(tx: Tx, herbId: number, qtyKg: number, herbName: string) {
  const updated = await tx
    .update(herbs)
    .set({ stockKg: sql`${herbs.stockKg} - ${qtyKg}` })
    .where(and(eq(herbs.id, herbId), gte(herbs.stockKg, qtyKg - 0.0000001)))
    .returning({ id: herbs.id })
  if (updated.length === 0) {
    throw new Error(`Không đủ "${herbName}" trong kho (cần thêm ${formatKg(qtyKg)})`)
  }
}

/** Trả về false nếu dược liệu đã bị xóa khỏi kho (khi đó không ghi phiếu kho). */
async function restoreStock(tx: Tx, herbId: number, qtyKg: number) {
  const updated = await tx
    .update(herbs)
    .set({ stockKg: sql`${herbs.stockKg} + ${qtyKg}` })
    .where(eq(herbs.id, herbId))
    .returning({ id: herbs.id })
  return updated.length > 0
}

async function upsertCustomer(tx: Tx, name: string, phone: string) {
  const [customer] = await tx
    .insert(customers)
    .values({ name, phone })
    .onConflictDoUpdate({ target: customers.phone, set: { name } })
    .returning({ id: customers.id })
  return customer.id
}

export async function createInvoice(input: InvoiceInput): Promise<ActionResult & { invoiceId?: number }> {
  const denied = await guard()
  if (denied) return denied

  const customer = validateCustomer(input)
  if ('error' in customer) return fail(customer.error)
  const note = cleanText(input.note, 1000) || null
  const paymentMethod = input.paymentMethod === 'transfer' ? 'transfer' : 'cash'

  const prepared = await prepareOrders(input.orders)
  if ('error' in prepared) return fail(prepared.error)
  const { lines, recipeName, totalDoses } = prepared
  const { subtotal, discount, total, paid } = computeTotals(lines, input.discount, input.paid)

  try {
    const invoiceId = await db.transaction(async (tx) => {
      const customerId = await upsertCustomer(tx, customer.customerName, customer.customerPhone)

      const nameById = new Map(lines.map((l) => [l.herbId, l.herbName]))
      for (const [herbId, qty] of sumByHerb(lines)) {
        await deductStock(tx, herbId, qty, nameById.get(herbId) ?? '')
      }

      const [invoice] = await tx
        .insert(invoices)
        .values({
          customerId,
          recipeName,
          doses: totalDoses,
          subtotal,
          discount,
          total,
          paid,
          paymentMethod,
          note,
        })
        .returning({ id: invoices.id })

      await tx.insert(invoiceItems).values(
        lines.map((l) => ({
          invoiceId: invoice.id,
          herbId: l.herbId,
          herbName: l.herbName,
          qtyKg: l.qtyKg,
          unitPrice: l.unitPrice,
          lineTotal: l.lineTotal,
          unitCost: l.unitCost,
          orderNo: l.orderNo,
          orderName: l.orderName,
          orderDoses: l.orderDoses,
        })),
      )
      await tx.insert(stockMovements).values(
        lines.map((l) => ({
          herbId: l.herbId,
          type: 'sale',
          qtyKg: l.qtyKg,
          unitPrice: l.unitPrice,
          note: `Hóa đơn #${invoice.id} - ${customer.customerName}`,
        })),
      )
      return invoice.id
    })

    revalidatePath('/')
    return { ok: true, invoiceId }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Không thể tạo hóa đơn')
  }
}

/** Sửa hóa đơn: kho chỉ cộng/trừ phần chênh lệch giữa bản cũ và bản mới. */
export async function updateInvoice(input: InvoiceInput & { id: number }): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied

  const invoiceId = Number(input.id)
  if (!Number.isInteger(invoiceId)) return fail('Hóa đơn không hợp lệ')

  const customer = validateCustomer(input)
  if ('error' in customer) return fail(customer.error)
  const note = cleanText(input.note, 1000) || null
  const paymentMethod = input.paymentMethod === 'transfer' ? 'transfer' : 'cash'

  // Giữ nguyên giá vốn đã ghi lúc bán cho các dược liệu đã có trong hóa đơn cũ
  const oldCosts = await db
    .select({ herbId: invoiceItems.herbId, unitCost: invoiceItems.unitCost })
    .from(invoiceItems)
    .where(eq(invoiceItems.invoiceId, invoiceId))
  const costOverride = new Map<number, number>()
  for (const r of oldCosts) if (r.unitCost !== null) costOverride.set(r.herbId, r.unitCost)

  const prepared = await prepareOrders(input.orders, costOverride)
  if ('error' in prepared) return fail(prepared.error)
  const { lines, recipeName, totalDoses } = prepared
  const { subtotal, discount, total, paid } = computeTotals(lines, input.discount, input.paid)

  try {
    await db.transaction(async (tx) => {
      const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).for('update')
      if (!invoice) throw new Error('Không tìm thấy hóa đơn')
      if (invoice.status === 'cancelled') throw new Error('Hóa đơn đã hủy, không thể sửa')

      const oldItems = await tx.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId))
      const oldByHerb = sumByHerb(oldItems)
      const newByHerb = sumByHerb(lines)
      const nameById = new Map<number, string>([
        ...oldItems.map((i) => [i.herbId, i.herbName] as [number, string]),
        ...lines.map((l) => [l.herbId, l.herbName] as [number, string]),
      ])
      const priceByHerb = new Map<number, number>([
        ...oldItems.map((i) => [i.herbId, i.unitPrice] as [number, number]),
        ...lines.map((l) => [l.herbId, l.unitPrice] as [number, number]),
      ])

      const herbIds = new Set<number>([...oldByHerb.keys(), ...newByHerb.keys()])
      for (const herbId of herbIds) {
        const delta = roundKg((newByHerb.get(herbId) ?? 0) - (oldByHerb.get(herbId) ?? 0))
        if (delta > 0) {
          await deductStock(tx, herbId, delta, nameById.get(herbId) ?? '')
          await tx.insert(stockMovements).values({
            herbId,
            type: 'sale',
            qtyKg: delta,
            unitPrice: priceByHerb.get(herbId) ?? 0,
            note: `Sửa hóa đơn #${invoiceId} (lấy thêm) - ${customer.customerName}`,
          })
        } else if (delta < 0) {
          const restored = await restoreStock(tx, herbId, -delta)
          if (restored) {
            await tx.insert(stockMovements).values({
              herbId,
              type: 'return',
              qtyKg: -delta,
              unitPrice: priceByHerb.get(herbId) ?? 0,
              note: `Sửa hóa đơn #${invoiceId} (hoàn kho) - ${customer.customerName}`,
            })
          }
        }
      }

      const customerId = await upsertCustomer(tx, customer.customerName, customer.customerPhone)

      await tx
        .update(invoices)
        .set({
          customerId,
          recipeName,
          doses: totalDoses,
          subtotal,
          discount,
          total,
          paid,
          paymentMethod,
          note,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoiceId))

      await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId))
      await tx.insert(invoiceItems).values(
        lines.map((l) => ({
          invoiceId,
          herbId: l.herbId,
          herbName: l.herbName,
          qtyKg: l.qtyKg,
          unitPrice: l.unitPrice,
          lineTotal: l.lineTotal,
          unitCost: l.unitCost,
          orderNo: l.orderNo,
          orderName: l.orderName,
          orderDoses: l.orderDoses,
        })),
      )
    })

    revalidatePath('/')
    return { ok: true }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Không thể sửa hóa đơn')
  }
}

/** Hủy hóa đơn: hoàn dược liệu về kho, hóa đơn giữ lại để đối chiếu nhưng không tính doanh thu, công nợ. */
export async function cancelInvoice(input: { id: number }): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied

  const invoiceId = Number(input.id)
  if (!Number.isInteger(invoiceId)) return fail('Hóa đơn không hợp lệ')

  try {
    await db.transaction(async (tx) => {
      const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, invoiceId)).for('update')
      if (!invoice) throw new Error('Không tìm thấy hóa đơn')
      if (invoice.status === 'cancelled') throw new Error('Hóa đơn này đã được hủy trước đó')

      const items = await tx.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId))
      const priceByHerb = new Map(items.map((i) => [i.herbId, i.unitPrice]))
      for (const [herbId, qty] of sumByHerb(items)) {
        const restored = await restoreStock(tx, herbId, qty)
        if (restored) {
          await tx.insert(stockMovements).values({
            herbId,
            type: 'return',
            qtyKg: qty,
            unitPrice: priceByHerb.get(herbId) ?? 0,
            note: `Hủy hóa đơn #${invoiceId}`,
          })
        }
      }

      await tx
        .update(invoices)
        .set({ status: 'cancelled', cancelledAt: new Date() })
        .where(eq(invoices.id, invoiceId))
    })

    revalidatePath('/')
    return { ok: true }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Không thể hủy hóa đơn')
  }
}

export async function payDebt(input: { invoiceId: number; amount: number }): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied

  const amount = Math.round(Number(input.amount))
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_PRICE) {
    return fail('Số tiền không hợp lệ')
  }
  const updated = await db
    .update(invoices)
    .set({ paid: sql`LEAST(${invoices.total}, ${invoices.paid} + ${amount})` })
    .where(and(eq(invoices.id, input.invoiceId), eq(invoices.status, 'active')))
    .returning({ id: invoices.id })
  if (updated.length === 0) return fail('Không thể thu nợ: hóa đơn không tồn tại hoặc đã hủy')
  revalidatePath('/')
  return { ok: true }
}

/* ---------------- Báo cáo doanh thu, lợi nhuận ---------------- */

export async function getReport(input: {
  from: string
  to: string
}): Promise<{ ok: true; report: ReportData } | { ok: false; error: string }> {
  if (!(await isAuthenticated())) {
    return { ok: false, error: 'Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang và đăng nhập lại.' }
  }
  if (!isDateString(input.from) || !isDateString(input.to)) return { ok: false, error: 'Ngày không hợp lệ' }
  const { from, to } = input
  const spanDays = diffDays(from, to) + 1
  if (spanDays < 1) return { ok: false, error: 'Ngày bắt đầu phải trước ngày kết thúc' }
  if (spanDays > 3660) return { ok: false, error: 'Khoảng thời gian tối đa 10 năm' }

  const start = vnDayStart(from)
  const end = vnDayStart(addDays(to, 1))

  const invoiceRows = await db
    .select({
      id: invoices.id,
      total: invoices.total,
      paid: invoices.paid,
      discount: invoices.discount,
      status: invoices.status,
      createdAt: invoices.createdAt,
    })
    .from(invoices)
    .where(and(gte(invoices.createdAt, start), lt(invoices.createdAt, end)))

  const itemRows = await db
    .select({
      invoiceId: invoiceItems.invoiceId,
      herbName: invoiceItems.herbName,
      qtyKg: invoiceItems.qtyKg,
      lineTotal: invoiceItems.lineTotal,
      unitCost: invoiceItems.unitCost,
      herbCost: herbs.costPrice,
    })
    .from(invoiceItems)
    .innerJoin(invoices, eq(invoices.id, invoiceItems.invoiceId))
    .leftJoin(herbs, eq(herbs.id, invoiceItems.herbId))
    .where(and(gte(invoices.createdAt, start), lt(invoices.createdAt, end), eq(invoices.status, 'active')))

  const costByInvoice = new Map<number, number>()
  const herbAgg = new Map<string, ReportHerb>()
  for (const it of itemRows) {
    const cost = Math.round(it.qtyKg * (it.unitCost ?? it.herbCost ?? 0))
    costByInvoice.set(it.invoiceId, (costByInvoice.get(it.invoiceId) ?? 0) + cost)
    const agg = herbAgg.get(it.herbName) ?? { name: it.herbName, qtyKg: 0, revenue: 0, profit: 0 }
    agg.qtyKg += it.qtyKg
    agg.revenue += it.lineTotal
    agg.profit += it.lineTotal - cost
    herbAgg.set(it.herbName, agg)
  }

  const groupBy: 'day' | 'month' = spanDays > 62 ? 'month' : 'day'
  const rowMap = new Map<string, ReportRow>()
  const makeRow = (key: string): ReportRow => ({
    key,
    label: groupBy === 'day' ? `${key.slice(8, 10)}/${key.slice(5, 7)}` : `${key.slice(5, 7)}/${key.slice(0, 4)}`,
    invoices: 0,
    revenue: 0,
    cost: 0,
    profit: 0,
  })
  if (groupBy === 'day') {
    for (let i = 0; i < spanDays; i++) {
      const day = addDays(from, i)
      rowMap.set(day, makeRow(day))
    }
  }

  let invoiceCount = 0
  let cancelledCount = 0
  let revenue = 0
  let discount = 0
  let cost = 0
  let paid = 0
  for (const inv of invoiceRows) {
    if (inv.status === 'cancelled') {
      cancelledCount++
      continue
    }
    const invCost = costByInvoice.get(inv.id) ?? 0
    const day = vnDayKey(inv.createdAt)
    const key = groupBy === 'day' ? day : day.slice(0, 7)
    const row = rowMap.get(key) ?? makeRow(key)
    row.invoices += 1
    row.revenue += inv.total
    row.cost += invCost
    row.profit += inv.total - invCost
    rowMap.set(key, row)

    invoiceCount++
    revenue += inv.total
    discount += inv.discount
    cost += invCost
    paid += inv.paid
  }

  const topHerbs = [...herbAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10)

  return {
    ok: true,
    report: {
      from,
      to,
      groupBy,
      invoiceCount,
      cancelledCount,
      revenue,
      discount,
      cost,
      profit: revenue - cost,
      paid,
      debt: revenue - paid,
      rows: [...rowMap.values()].sort((a, b) => a.key.localeCompare(b.key)),
      topHerbs,
    },
  }
}

/* ---------------- Cài đặt thanh toán ---------------- */

export async function saveShopSettings(input: {
  bankName: string
  accountNumber: string
  accountHolder: string
  qrImage: string | null
}): Promise<ActionResult> {
  const denied = await guard()
  if (denied) return denied
  const qrImage = input.qrImage ?? null
  if (qrImage && (!qrImage.startsWith('data:image/') || qrImage.length > 1_500_000)) {
    return fail('Ảnh QR không hợp lệ hoặc quá lớn')
  }
  const values = {
    bankName: cleanText(input.bankName, 120) || null,
    accountNumber: cleanText(input.accountNumber, 40) || null,
    accountHolder: cleanText(input.accountHolder, 120) || null,
    qrImage,
  }
  await db
    .insert(shopSettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: shopSettings.id, set: values })
  revalidatePath('/')
  return { ok: true }
}
