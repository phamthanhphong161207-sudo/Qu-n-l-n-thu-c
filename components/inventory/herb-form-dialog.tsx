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
import { Field } from '@/components/field'
import { QtyInput } from '@/components/qty-input'
import { createHerb, updateHerb } from '@/app/actions'
import { parseNumber } from '@/lib/format'
import type { Herb } from '@/lib/types'

type Props = {
  open: boolean
  herb: Herb | null
  onOpenChange: (open: boolean) => void
}

export function HerbFormDialog({ open, herb, onOpenChange }: Props) {
  const isEdit = herb !== null
  const [name, setName] = useState(herb?.name ?? '')
  const [stockKg, setStockKg] = useState('')
  const [costPrice, setCostPrice] = useState(herb ? String(herb.costPrice) : '')
  const [salePrice, setSalePrice] = useState(herb ? String(herb.salePrice) : '')
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = isEdit
        ? await updateHerb({
            id: herb.id,
            name,
            costPrice: parseNumber(costPrice),
            salePrice: parseNumber(salePrice),
          })
        : await createHerb({
            name,
            stockKg: parseNumber(stockKg),
            costPrice: parseNumber(costPrice),
            salePrice: parseNumber(salePrice),
          })
      if (res.ok) {
        toast.success(isEdit ? 'Đã cập nhật dược liệu' : 'Đã thêm dược liệu mới')
        if (!isEdit) {
          setName('')
          setStockKg('')
          setCostPrice('')
          setSalePrice('')
        }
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
            <DialogTitle className="font-serif text-lg">
              {isEdit ? 'Sửa dược liệu' : 'Thêm dược liệu mới'}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? 'Cập nhật tên và giá. Để thay đổi số lượng tồn, hãy dùng Nhập kho / Xuất kho.'
                : 'Nhập thông tin vị thuốc mới. Số lượng nhập theo kg hoặc g, giá tính theo 1 kg.'}
            </DialogDescription>
          </DialogHeader>

          <Field label="Tên dược liệu" htmlFor="herb-name">
            <Input
              id="herb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Đương quy, Hoàng kỳ..."
              required
              autoFocus
            />
          </Field>
          {!isEdit ? (
            <Field label="Số lượng tồn ban đầu" htmlFor="herb-stock" hint="Chọn kg hoặc g ở ô bên phải">
              <QtyInput id="herb-stock" valueKg={stockKg} onChangeKg={setStockKg} />
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Giá nhập / kg (đ)" htmlFor="herb-cost">
              <Input
                id="herb-cost"
                type="number"
                inputMode="numeric"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Giá bán / kg (đ)" htmlFor="herb-sale">
              <Input
                id="herb-sale"
                type="number"
                inputMode="numeric"
                min="0"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0"
              />
            </Field>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Đang lưu...' : 'Lưu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
