'use client'

import { useMemo, useState } from 'react'
import { Phone, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatKg, formatVND, normalizeText } from '@/lib/format'
import { groupInvoiceOrders } from '@/lib/orders'
import type { CustomerSummary, InvoiceWithItems } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  customers: CustomerSummary[]
  invoices: InvoiceWithItems[]
}

export function CustomersPanel({ customers, invoices }: Props) {
  const [query, setQuery] = useState('')
  const [debtOnly, setDebtOnly] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    const digits = query.replace(/\D/g, '')
    return customers.filter((c) => {
      if (debtOnly && c.debt <= 0) return false
      if (!q) return true
      return normalizeText(c.name).includes(q) || (digits.length > 0 && c.phone.replace(/\D/g, '').includes(digits))
    })
  }, [customers, query, debtOnly])

  const selected = customers.find((c) => c.id === selectedId) ?? null
  const selectedInvoices = useMemo(
    () => (selectedId === null ? [] : invoices.filter((i) => i.customerId === selectedId)),
    [invoices, selectedId],
  )

  const totalDebt = customers.reduce((s, c) => s + c.debt, 0)

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <CardTitle className="font-serif text-lg">Khách hàng ({customers.length})</CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên hoặc số điện thoại..."
                className="pl-8"
                aria-label="Tìm khách hàng"
              />
            </div>
            <Button
              type="button"
              variant={debtOnly ? 'default' : 'outline'}
              onClick={() => setDebtOnly((v) => !v)}
              aria-pressed={debtOnly}
            >
              Chỉ khách còn nợ
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Tổng công nợ của tất cả khách:{' '}
            <span className="font-semibold text-destructive">{formatVND(totalDebt)}</span>
          </p>

          {customers.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              Chưa có khách hàng nào. Khách sẽ tự được lưu khi bạn lập hóa đơn.
            </p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Không tìm thấy khách hàng phù hợp.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Số điện thoại</TableHead>
                  <TableHead className="text-right">Số hóa đơn</TableHead>
                  <TableHead className="text-right">Tổng mua</TableHead>
                  <TableHead className="text-right">Còn nợ</TableHead>
                  <TableHead>Mua gần nhất</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Xem</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.phone}</TableCell>
                    <TableCell className="text-right">{c.invoiceCount}</TableCell>
                    <TableCell className="text-right">{formatVND(c.total)}</TableCell>
                    <TableCell className="text-right">
                      {c.debt > 0 ? (
                        <span className="font-semibold text-destructive">{formatVND(c.debt)}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.lastPurchaseAt ? formatDateTime(new Date(c.lastPurchaseAt)) : 'Chưa mua'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelectedId(c.id)}>
                        Xem lịch sử
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">{selected?.name}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3.5" aria-hidden="true" />
                {selected?.phone}
              </span>
              <span>Tổng mua: {formatVND(selected?.total ?? 0)}</span>
              <span className={cn((selected?.debt ?? 0) > 0 && 'font-medium text-destructive')}>
                Còn nợ: {formatVND(selected?.debt ?? 0)}
              </span>
            </DialogDescription>
          </DialogHeader>

          {selectedInvoices.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">Khách này chưa có hóa đơn nào.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {selectedInvoices.map((inv) => {
                const cancelled = inv.status === 'cancelled'
                const debt = cancelled ? 0 : inv.total - inv.paid
                return (
                  <li
                    key={inv.id}
                    className={cn('rounded-lg border p-3 text-sm', cancelled && 'bg-muted/40 text-muted-foreground')}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium">
                        #{inv.id} · {formatDateTime(inv.createdAt)}
                      </div>
                      {cancelled ? (
                        <Badge variant="destructive">Đã hủy</Badge>
                      ) : debt > 0 ? (
                        <Badge variant="destructive">Nợ {formatVND(debt)}</Badge>
                      ) : (
                        <Badge className="bg-accent text-accent-foreground">Đã thanh toán</Badge>
                      )}
                    </div>
                    <div className="mt-2 flex flex-col gap-2">
                      {groupInvoiceOrders(inv).map((group) => (
                        <div key={group.orderNo}>
                          <div className="text-xs font-medium text-foreground">
                            {group.name} · {group.doses} thang
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {group.items.map((it) => `${it.herbName} ${formatKg(it.qtyKg / group.doses)}`).join(', ')}
                            {' (mỗi thang)'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 text-xs">
                      <span className={cn(cancelled && 'line-through')}>Tổng: {formatVND(inv.total)}</span>
                      <span className={cn(cancelled && 'line-through')}>Đã trả: {formatVND(inv.paid)}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
