'use client'

import { Fragment, useMemo, useState, useTransition } from 'react'
import { Ban, ChevronDown, Pencil, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/field'
import { InvoiceBuilder } from '@/components/sales/invoice-builder'
import { cancelInvoice, payDebt } from '@/app/actions'
import { formatDateTime, formatKg, formatVND, normalizeText, parseNumber } from '@/lib/format'
import { groupInvoiceOrders } from '@/lib/orders'
import type { Customer, Herb, InvoiceWithItems, RecipeWithItems, ShopSettings } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  invoices: InvoiceWithItems[]
  herbs: Herb[]
  recipes: RecipeWithItems[]
  customers: Customer[]
  settings: ShopSettings
}

export function InvoiceHistory({ invoices, herbs, recipes, customers, settings }: Props) {
  const [query, setQuery] = useState('')
  const [debtOnly, setDebtOnly] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [debtTarget, setDebtTarget] = useState<InvoiceWithItems | null>(null)
  const [editTarget, setEditTarget] = useState<InvoiceWithItems | null>(null)
  const [isCancelling, startCancel] = useTransition()

  function handleCancel(inv: InvoiceWithItems) {
    if (
      !confirm(
        `Hủy hóa đơn #${inv.id} của ${inv.customerName}?\nDược liệu sẽ được hoàn lại kho và hóa đơn không còn tính vào doanh thu, công nợ.`,
      )
    ) {
      return
    }
    startCancel(async () => {
      const res = await cancelInvoice({ id: inv.id })
      if (res.ok) toast.success(`Đã hủy hóa đơn #${inv.id} và hoàn kho`)
      else toast.error(res.error)
    })
  }

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    return invoices.filter((inv) => {
      if (debtOnly && (inv.status === 'cancelled' || inv.total - inv.paid <= 0)) return false
      if (!q) return true
      return (
        normalizeText(inv.customerName).includes(q) ||
        inv.customerPhone.includes(q) ||
        normalizeText(inv.recipeName).includes(q)
      )
    })
  }, [invoices, query, debtOnly])

  const summary = useMemo(() => {
    const active = filtered.filter((i) => i.status === 'active')
    const total = active.reduce((s, i) => s + i.total, 0)
    const paid = active.reduce((s, i) => s + i.paid, 0)
    return { count: active.length, total, paid, debt: total - paid }
  }, [filtered])

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <CardTitle className="font-serif text-lg">Lịch sử mua hàng & công nợ</CardTitle>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên khách, SĐT, tên đơn..."
              className="pl-8"
              aria-label="Tìm hóa đơn"
            />
          </div>
          <Button
            type="button"
            variant={debtOnly ? 'default' : 'outline'}
            onClick={() => setDebtOnly((v) => !v)}
            aria-pressed={debtOnly}
          >
            Chỉ hiện còn nợ
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Số hóa đơn', value: summary.count.toString(), className: '' },
            { label: 'Doanh thu', value: formatVND(summary.total), className: 'text-primary' },
            { label: 'Đã thu', value: formatVND(summary.paid), className: 'text-success' },
            { label: 'Còn nợ', value: formatVND(summary.debt), className: 'text-destructive' },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border bg-muted/30 px-3 py-2">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className={cn('font-serif text-lg font-semibold', s.className)}>{s.value}</dd>
            </div>
          ))}
        </dl>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">Chưa có hóa đơn phù hợp.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Hóa đơn</th>
                  <th className="px-3 py-2 font-medium">Khách hàng</th>
                  <th className="px-3 py-2 font-medium">Đơn thuốc</th>
                  <th className="px-3 py-2 text-right font-medium">Tổng tiền</th>
                  <th className="px-3 py-2 text-right font-medium">Đã trả</th>
                  <th className="px-3 py-2 text-right font-medium">Còn nợ</th>
                  <th className="px-3 py-2 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const cancelled = inv.status === 'cancelled'
                  const debt = cancelled ? 0 : inv.total - inv.paid
                  const isOpen = expanded === inv.id
                  return (
                    <Fragment key={inv.id}>
                      <tr className={cn('border-t align-top', cancelled && 'bg-muted/30 text-muted-foreground')}>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setExpanded(isOpen ? null : inv.id)}
                            aria-expanded={isOpen}
                            className="flex items-center gap-1 font-medium text-primary hover:underline"
                          >
                            <ChevronDown
                              className={cn('size-4 transition-transform', isOpen && 'rotate-180')}
                              aria-hidden="true"
                            />
                            #{inv.id}
                          </button>
                          <div className="text-xs text-muted-foreground">
                            {formatDateTime(inv.createdAt)}
                            {inv.updatedAt && !cancelled ? ' · đã sửa' : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-medium">{inv.customerName}</div>
                          <div className="text-xs text-muted-foreground">{inv.customerPhone}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className={cn(cancelled && 'line-through')}>{inv.recipeName}</div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {inv.doses} thang ·
                            <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                              {inv.paymentMethod === 'transfer' ? 'Chuyển khoản' : 'Tiền mặt'}
                            </Badge>
                          </div>
                        </td>
                        <td className={cn('px-3 py-2 text-right font-medium', cancelled && 'line-through')}>
                          {formatVND(inv.total)}
                        </td>
                        <td className={cn('px-3 py-2 text-right', cancelled ? 'line-through' : 'text-success')}>
                          {formatVND(inv.paid)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {cancelled ? (
                            <Badge variant="destructive">Đã hủy</Badge>
                          ) : debt > 0 ? (
                            <span className="font-semibold text-destructive">{formatVND(debt)}</span>
                          ) : (
                            <Badge className="bg-accent text-accent-foreground">Đã thanh toán</Badge>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {cancelled ? null : (
                            <div className="flex justify-end gap-1">
                              {debt > 0 ? (
                                <Button size="sm" variant="outline" onClick={() => setDebtTarget(inv)}>
                                  Thu nợ
                                </Button>
                              ) : null}
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => setEditTarget(inv)}
                                aria-label={`Sửa hóa đơn ${inv.id}`}
                              >
                                <Pencil />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => handleCancel(inv)}
                                disabled={isCancelling}
                                aria-label={`Hủy hóa đơn ${inv.id}`}
                                className="text-destructive hover:text-destructive"
                              >
                                <Ban />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                      {isOpen ? (
                        <tr className="bg-muted/20">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="flex flex-col gap-3">
                              {groupInvoiceOrders(inv).map((group) => (
                                <div key={group.orderNo}>
                                  <div className="mb-1 text-xs font-medium text-foreground">
                                    {group.name} · {group.doses} thang
                                  </div>
                                  <ul className="grid gap-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
                                    {group.items.map((it, i) => (
                                      <li key={i} className="flex justify-between gap-2 rounded bg-card px-2 py-1">
                                        <span>
                                          {it.herbName} · {formatKg(it.qtyKg)} × {formatVND(it.unitPrice)}
                                        </span>
                                        <span className="font-medium">{formatVND(it.lineTotal)}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                              <span>Tạm tính: {formatVND(inv.subtotal)}</span>
                              <span>Giảm giá: {formatVND(inv.discount)}</span>
                              {inv.note ? <span>Ghi chú: {inv.note}</span> : null}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <Dialog open={editTarget !== null} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">Sửa hóa đơn #{editTarget?.id}</DialogTitle>
            <DialogDescription>
              Chỉnh khách hàng, đơn thuốc, giá hoặc thanh toán. Kho tự điều chỉnh theo phần chênh lệch.
            </DialogDescription>
          </DialogHeader>
          {editTarget ? (
            <InvoiceBuilder
              key={editTarget.id}
              invoice={editTarget}
              herbs={herbs}
              recipes={recipes}
              customers={customers}
              settings={settings}
              onSaved={() => setEditTarget(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <PayDebtDialog
        key={debtTarget?.id ?? 'none'}
        invoice={debtTarget}
        onClose={() => setDebtTarget(null)}
      />
    </Card>
  )
}

function PayDebtDialog({ invoice, onClose }: { invoice: InvoiceWithItems | null; onClose: () => void }) {
  const debt = invoice ? invoice.total - invoice.paid : 0
  const [amount, setAmount] = useState(String(debt))
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!invoice) return
    startTransition(async () => {
      const res = await payDebt({ invoiceId: invoice.id, amount: Math.min(debt, Math.round(parseNumber(amount))) })
      if (res.ok) {
        toast.success('Đã ghi nhận thanh toán')
        onClose()
      } else {
        toast.error(res.error)
      }
    })
  }

  return (
    <Dialog open={invoice !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">Thu nợ hóa đơn #{invoice?.id}</DialogTitle>
            <DialogDescription>
              {invoice?.customerName} đang nợ {formatVND(debt)}
            </DialogDescription>
          </DialogHeader>
          <Field label="Số tiền thu (đ)" htmlFor="debt-amount">
            <Input
              id="debt-amount"
              type="number"
              inputMode="numeric"
              min="1"
              max={debt}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Đang lưu...' : 'Xác nhận'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
