'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field, nativeSelectClass } from '@/components/field'
import { QtyInput } from '@/components/qty-input'
import { adjustStock } from '@/app/actions'
import { formatKg, parseNumber } from '@/lib/format'
import type { Herb } from '@/lib/types'

type Props = {
  open: boolean
  type: 'in' | 'out'
  herbs: Herb[]
  initialHerbId: number | null
  onOpenChange: (open: boolean) => void
}

export function StockDialog({ open, type, herbs, initialHerbId, onOpenChange }: Props) {
  const [herbId, setHerbId] = useState<number | null>(initialHerbId ?? herbs[0]?.id ?? null)
  const herb = herbs.find((h) => h.id === herbId)
  const [qty, setQty] = useState('')
  const [price, setPrice] = useState(type === 'in' && herb ? String(herb.costPrice) : '')
  const [note, setNote] = useState('')
  const [isPending, startTransition] = useTransition()
  const isIn = type === 'in'

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!herbId) return
    startTransition(async () => {
      const res = await adjustStock({
        herbId,
        type,
        qtyKg: parseNumber(qty),
        unitPrice: isIn ? parseNumber(price) : 0,
        note,
      })
      if (res.ok) {
        toast.success(isIn ? 'Đã nhập kho' : 'Đã xuất kho')
        onOpenChange(false)
      } else {
        toast.error(res.error)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">{isIn ? 'Phiếu nhập kho' : 'Phiếu xuất kho'}</DialogTitle>
            <DialogDescription>
              {isIn
                ? 'Cộng thêm số lượng (kg hoặc g) vào kho. Giá nhập mới sẽ cập nhật cho dược liệu.'
                : 'Trừ số lượng (kg hoặc g) khỏi kho (hư hỏng, dùng nội bộ, trả hàng...).'}
            </DialogDescription>
          </DialogHeader>

          <Field
            label="Dược liệu"
            htmlFor="stock-herb"
            hint={herb ? `Tồn hiện tại: ${formatKg(herb.stockKg)}` : undefined}
          >
            <select
              id="stock-herb"
              className={nativeSelectClass}
              value={herbId ?? ''}
              onChange={(e) => {
                const id = Number(e.target.value)
                setHerbId(id)
                const h = herbs.find((x) => x.id === id)
                if (isIn && h) setPrice(String(h.costPrice))
              }}
            >
              {herbs.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={isIn ? 'Số lượng nhập vào' : 'Số lượng xuất ra'} htmlFor="stock-qty">
              <QtyInput id="stock-qty" valueKg={qty} onChangeKg={setQty} required autoFocus />
            </Field>
            {isIn ? (
              <Field label="Giá nhập / kg (đ)" htmlFor="stock-price">
                <Input
                  id="stock-price"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                />
              </Field>
            ) : null}
          </div>

          <Field label="Ghi chú" htmlFor="stock-note">
            <Textarea
              id="stock-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isIn ? 'Nhà cung cấp, lô hàng...' : 'Lý do xuất kho...'}
              rows={2}
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending || !herbId}>
              {isPending ? 'Đang lưu...' : isIn ? 'Nhập kho' : 'Xuất kho'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
