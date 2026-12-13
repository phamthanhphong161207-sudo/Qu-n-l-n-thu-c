import type { InvoiceItemView, InvoiceWithItems } from '@/lib/types'

export type InvoiceOrderGroup = {
  orderNo: number
  name: string
  doses: number
  items: InvoiceItemView[]
}

/** Gom các dòng thuốc của hóa đơn theo từng đơn thuốc (hóa đơn cũ chỉ có 1 đơn). */
export function groupInvoiceOrders(inv: InvoiceWithItems): InvoiceOrderGroup[] {
  const map = new Map<number, InvoiceOrderGroup>()
  for (const it of inv.items) {
    const no = it.orderNo ?? 1
    let group = map.get(no)
    if (!group) {
      group = { orderNo: no, name: it.orderName ?? inv.recipeName, doses: it.orderDoses ?? inv.doses, items: [] }
      map.set(no, group)
    }
    group.items.push(it)
  }
  return [...map.values()].sort((a, b) => a.orderNo - b.orderNo)
}
