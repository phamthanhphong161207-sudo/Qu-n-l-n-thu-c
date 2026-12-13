'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { Banknote, Landmark, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '@/components/field'
import { OrderEditor, dosesOf, type OrderDraft } from '@/components/sales/order-editor'
import { createInvoice, updateInvoice } from '@/app/actions'
import { formatVND, normalizeText, parseNumber } from '@/lib/format'
import { groupInvoiceOrders } from '@/lib/orders'
import type { Customer, Herb, InvoiceWithItems, RecipeWithItems, ShopSettings } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  herbs: Herb[]
  recipes: RecipeWithItems[]
  customers: Customer[]
  settings: ShopSettings
  /** Có giá trị: đang sửa hóa đơn này thay vì lập hóa đơn mới */
  invoice?: InvoiceWithItems | null
  onSaved?: () => void
}

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted',
      )}
    >
      {children}
    </button>
  )
}

function roundKg3(value: number) {
  return Math.round(value * 1000) / 1000
}

export function InvoiceBuilder({ herbs, recipes, customers, settings, invoice = null, onSaved }: Props) {
  const isEdit = invoice !== null
  const herbById = useMemo(() => new Map(herbs.map((h) => [h.id, h])), [herbs])
  const keyRef = useRef(1)
  const uid = invoice ? `edit-${invoice.id}` : 'new'

  function blankOrder(): OrderDraft {
    return {
      key: keyRef.current++,
      source: 'preset',
      recipeQuery: '',
      selectedRecipeId: null,
      name: '',
      doses: '1',
      lines: [],
    }
  }

  const [customerName, setCustomerName] = useState(invoice?.customerName ?? '')
  const [customerPhone, setCustomerPhone] = useState(invoice?.customerPhone ?? '')
  const [orders, setOrders] = useState<OrderDraft[]>(() =>
    invoice
      ? groupInvoiceOrders(invoice).map((g) => ({
          key: keyRef.current++,
          source: 'new' as const,
          recipeQuery: '',
          selectedRecipeId: null,
          name: g.name,
          doses: String(g.doses),
          lines: g.items.map((it) => ({
            herbId: it.herbId,
            qtyKg: String(roundKg3(it.qtyKg / g.doses)),
            price: String(it.unitPrice),
          })),
        }))
      : [blankOrder()],
  )
  const [discountMode, setDiscountMode] = useState<'vnd' | 'percent'>('vnd')
  const [discountInput, setDiscountInput] = useState(invoice && invoice.discount > 0 ? String(invoice.discount) : '')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer'>(
    invoice?.paymentMethod === 'transfer' ? 'transfer' : 'cash',
  )
  const [paidInput, setPaidInput] = useState(invoice ? String(invoice.paid) : '')
  const [note, setNote] = useState(invoice?.note ?? '')
  const [isPending, startTransition] = useTransition()

  // Khi sửa hóa đơn, phần dược liệu hóa đơn này đã trừ kho được tính là còn dùng được
  const restoreByHerb = useMemo(() => {
    const map = new Map<number, number>()
    for (const it of invoice?.items ?? []) map.set(it.herbId, (map.get(it.herbId) ?? 0) + it.qtyKg)
    return map
  }, [invoice])
  const availableOf = (herbId: number) => (herbById.get(herbId)?.stockKg ?? 0) + (restoreByHerb.get(herbId) ?? 0)

  const customerSuggestions = useMemo(() => {
    const q = normalizeText(customerPhone || customerName)
    if (!q) return []
    return customers
      .filter((c) => c.phone.includes(q) || normalizeText(c.name).includes(q))
      .filter((c) => !(c.phone === customerPhone && c.name === customerName))
      .slice(0, 5)
  }, [customers, customerName, customerPhone])

  const needByHerb = new Map<number, number>()
  for (const o of orders) {
    const d = dosesOf(o)
    for (const l of o.lines) {
      needByHerb.set(l.herbId, (needByHerb.get(l.herbId) ?? 0) + parseNumber(l.qtyKg) * d)
    }
  }
  const hasShortage = [...needByHerb.entries()].some(
    ([herbId, need]) => !herbById.has(herbId) || need > availableOf(herbId) + 1e-9,
  )

  const orderSummaries = orders.map((o, i) => {
    const d = dosesOf(o)
    const subtotal = o.lines.reduce(
      (s, l) => s + Math.round(parseNumber(l.qtyKg) * d * parseNumber(l.price)),
      0,
    )
    return { key: o.key, label: o.name.trim() || `Đơn thuốc ${i + 1}`, doses: d, subtotal }
  })
  const subtotal = orderSummaries.reduce((s, o) => s + o.subtotal, 0)
  const totalDoses = orderSummaries.reduce((s, o) => s + o.doses, 0)
  const lineCount = orders.reduce((s, o) => s + o.lines.length, 0)

  const discountRaw = parseNumber(discountInput)
  const discount = Math.min(
    subtotal,
    Math.max(0, Math.round(discountMode === 'percent' ? (subtotal * Math.min(discountRaw, 100)) / 100 : discountRaw)),
  )
  const total = subtotal - discount
  const paid = Math.min(total, Math.max(0, Math.round(parseNumber(paidInput))))
  const debt = total - paid

  function updateOrder(key: number, update: (order: OrderDraft) => OrderDraft) {
    setOrders((prev) => prev.map((o) => (o.key === key ? update(o) : o)))
  }

  function resetForm() {
    setCustomerName('')
    setCustomerPhone('')
    setOrders([blankOrder()])
    setDiscountInput('')
    setPaidInput('')
    setNote('')
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const emptyIdx = orders.findIndex((o) => o.lines.length === 0)
    if (emptyIdx !== -1) {
      toast.error(
        orders.length > 1
          ? `Đơn thuốc ${emptyIdx + 1} chưa có dược liệu. Hãy thêm dược liệu hoặc bỏ đơn này`
          : 'Hãy chọn đơn thuốc hoặc thêm dược liệu',
      )
      return
    }
    if (hasShortage) {
      toast.error('Có dược liệu không đủ tồn kho')
      return
    }
    startTransition(async () => {
      const payload = {
        customerName,
        customerPhone,
        orders: orders.map((o) => ({
          recipeName: o.name,
          doses: dosesOf(o),
          items: o.lines.map((l) => ({
            herbId: l.herbId,
            qtyKg: parseNumber(l.qtyKg),
            unitPrice: Math.round(parseNumber(l.price)),
          })),
        })),
        discount,
        paid,
        paymentMethod,
        note,
      }
      const res = invoice ? await updateInvoice({ id: invoice.id, ...payload }) : await createInvoice(payload)
      if (res.ok) {
        if (invoice) {
          toast.success(`Đã cập nhật hóa đơn #${invoice.id} và điều chỉnh kho`)
        } else {
          toast.success(`Đã lưu hóa đơn #${'invoiceId' in res ? res.invoiceId : ''} và trừ kho`)
          resetForm()
        }
        onSaved?.()
      } else {
        toast.error(res.error)
      }
    })
  }

  const hasBankInfo = settings.qrImage || settings.accountNumber

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-lg">Thông tin khách hàng</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tên khách hàng" htmlFor={`${uid}-cus-name`}>
                <Input
                  id={`${uid}-cus-name`}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  autoComplete="off"
                  required
                />
              </Field>
              <Field label="Số điện thoại" htmlFor={`${uid}-cus-phone`}>
                <Input
                  id={`${uid}-cus-phone`}
                  type="tel"
                  inputMode="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0901 234 567"
                  autoComplete="off"
                  required
                />
              </Field>
            </div>
            {customerSuggestions.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Khách cũ:</span>
                {customerSuggestions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(c.name)
                      setCustomerPhone(c.phone)
                    }}
                    className="rounded-full border bg-secondary px-3 py-1 text-xs text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    {c.name} · {c.phone}
                  </button>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {orders.map((order, idx) => (
          <OrderEditor
            key={order.key}
            idScope={uid}
            index={idx}
            order={order}
            orderCount={orders.length}
            herbs={herbs}
            herbById={herbById}
            recipes={recipes}
            needByHerb={needByHerb}
            availableOf={availableOf}
            onChange={(update) => updateOrder(order.key, update)}
            onRemove={() => setOrders((prev) => prev.filter((o) => o.key !== order.key))}
          />
        ))}

        <Button
          type="button"
          variant="outline"
          onClick={() => setOrders((prev) => [...prev, blankOrder()])}
          disabled={orders.length >= 10}
          className="h-10 border-dashed"
        >
          <Plus aria-hidden="true" />
          Thêm đơn thuốc khác cho khách này
        </Button>
      </div>

      <Card className="h-fit lg:sticky lg:top-4">
        <CardHeader>
          <CardTitle className="font-serif text-lg">Thanh toán</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="flex flex-col gap-2 text-sm">
            {orderSummaries.length > 1
              ? orderSummaries.map((o) => (
                  <div key={o.key} className="flex justify-between gap-3">
                    <dt className="truncate text-muted-foreground">
                      {o.label} ({o.doses} thang)
                    </dt>
                    <dd className="shrink-0">{formatVND(o.subtotal)}</dd>
                  </div>
                ))
              : null}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Tạm tính ({totalDoses} thang)</dt>
              <dd className="font-medium">{formatVND(subtotal)}</dd>
            </div>
          </dl>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-inv-discount`} className="text-sm font-medium">
              Giảm giá
            </label>
            <div className="flex gap-2">
              <Input
                id={`${uid}-inv-discount`}
                type="number"
                inputMode="numeric"
                min="0"
                max={discountMode === 'percent' ? 100 : undefined}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0"
              />
              <div className="flex shrink-0 rounded-lg border p-0.5" role="group" aria-label="Kiểu giảm giá">
                {(['vnd', 'percent'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setDiscountMode(mode)}
                    aria-pressed={discountMode === mode}
                    className={cn(
                      'rounded-md px-2.5 text-sm',
                      discountMode === mode ? 'bg-secondary font-medium' : 'text-muted-foreground',
                    )}
                  >
                    {mode === 'vnd' ? 'đ' : '%'}
                  </button>
                ))}
              </div>
            </div>
            {discount > 0 ? <p className="text-xs text-success">Giảm {formatVND(discount)}</p> : null}
          </div>

          <Separator />

          <div className="flex items-baseline justify-between">
            <span className="font-medium">Tổng cộng</span>
            <span className="font-serif text-2xl font-bold text-primary">{formatVND(total)}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Hình thức thanh toán</span>
            <div className="flex gap-1 rounded-lg border bg-muted/40 p-1" role="group" aria-label="Hình thức thanh toán">
              <SegmentButton active={paymentMethod === 'cash'} onClick={() => setPaymentMethod('cash')}>
                <Banknote className="size-4" aria-hidden="true" />
                Tiền mặt
              </SegmentButton>
              <SegmentButton active={paymentMethod === 'transfer'} onClick={() => setPaymentMethod('transfer')}>
                <Landmark className="size-4" aria-hidden="true" />
                Chuyển khoản
              </SegmentButton>
            </div>
          </div>

          {paymentMethod === 'transfer' ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border bg-muted/30 p-3 text-center">
              {hasBankInfo ? (
                <>
                  {settings.qrImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={settings.qrImage}
                      alt="Mã QR chuyển khoản"
                      className="size-44 rounded-md bg-card object-contain p-1"
                    />
                  ) : null}
                  <div className="text-sm">
                    {settings.bankName ? <div className="font-medium">{settings.bankName}</div> : null}
                    {settings.accountNumber ? (
                      <div className="font-mono text-base tracking-wide">{settings.accountNumber}</div>
                    ) : null}
                    {settings.accountHolder ? (
                      <div className="text-muted-foreground uppercase">{settings.accountHolder}</div>
                    ) : null}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Chưa có thông tin chuyển khoản. Bấm &quot;Cài đặt chuyển khoản&quot; để tải mã QR và số tài khoản.
                </p>
              )}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-inv-paid`} className="text-sm font-medium">
              Khách đã thanh toán
            </label>
            <div className="flex gap-2">
              <Input
                id={`${uid}-inv-paid`}
                type="number"
                inputMode="numeric"
                min="0"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                placeholder="0"
              />
              <Button type="button" variant="outline" onClick={() => setPaidInput(String(total))}>
                Trả đủ
              </Button>
            </div>
          </div>

          <dl className="flex flex-col gap-1.5 rounded-lg bg-muted/40 p-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Đã thanh toán</dt>
              <dd className="font-medium text-success">{formatVND(paid)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Còn nợ</dt>
              <dd className={cn('font-semibold', debt > 0 ? 'text-destructive' : 'text-foreground')}>
                {formatVND(debt)}
              </dd>
            </div>
          </dl>

          <Field label="Ghi chú" htmlFor={`${uid}-inv-note`}>
            <Textarea
              id={`${uid}-inv-note`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Cách sắc, hẹn tái khám..."
              rows={2}
            />
          </Field>

          <Button type="submit" size="lg" disabled={isPending || lineCount === 0}>
            {isPending ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Lưu hóa đơn & trừ kho'}
          </Button>
          {isEdit ? (
            <p className="text-center text-xs text-muted-foreground">
              Kho sẽ tự cộng hoặc trừ phần chênh lệch so với hóa đơn cũ.
            </p>
          ) : null}
          {hasShortage && lineCount > 0 ? (
            <p className="text-center text-xs text-destructive">Có dược liệu không đủ tồn kho</p>
          ) : null}
        </CardContent>
      </Card>
    </form>
  )
}
