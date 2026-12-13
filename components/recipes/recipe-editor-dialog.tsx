'use client'

import { useMemo, useState, useTransition } from 'react'
import { X } from 'lucide-react'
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
import { Field } from '@/components/field'
import { QtyInput } from '@/components/qty-input'
import { HerbPicker } from '@/components/herb-picker'
import { saveRecipe } from '@/app/actions'
import { formatKg, parseNumber } from '@/lib/format'
import type { Herb, RecipeWithItems } from '@/lib/types'

type Props = {
  open: boolean
  recipe: RecipeWithItems | null
  herbs: Herb[]
  onOpenChange: (open: boolean) => void
}

export function RecipeEditorDialog({ open, recipe, herbs, onOpenChange }: Props) {
  const [name, setName] = useState(recipe?.name ?? '')
  const [note, setNote] = useState(recipe?.note ?? '')
  const [items, setItems] = useState<{ herbId: number; qty: string }[]>(
    recipe?.items.map((i) => ({ herbId: i.herbId, qty: String(i.qtyKg) })) ?? [],
  )
  const [isPending, startTransition] = useTransition()
  const herbById = useMemo(() => new Map(herbs.map((h) => [h.id, h])), [herbs])
  const totalKg = items.reduce((s, i) => s + parseNumber(i.qty), 0)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = await saveRecipe({
        id: recipe?.id,
        name,
        note,
        items: items.map((i) => ({ herbId: i.herbId, qtyKg: parseNumber(i.qty) })),
      })
      if (res.ok) {
        toast.success(recipe ? 'Đã cập nhật đơn thuốc' : 'Đã lưu đơn thuốc mới')
        onOpenChange(false)
      } else {
        toast.error(res.error)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">
              {recipe ? 'Sửa đơn thuốc' : 'Thêm đơn thuốc mới'}
            </DialogTitle>
            <DialogDescription>Định lượng tính cho 1 thang thuốc. Chọn đơn vị g (VD 12 g) hoặc kg ở từng vị.</DialogDescription>
          </DialogHeader>

          <Field label="Tên đơn thuốc" htmlFor="recipe-name">
            <Input
              id="recipe-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Bài thuốc bổ khí huyết"
              required
            />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Chọn dược liệu từ kho</span>
              <HerbPicker
                herbs={herbs}
                excludeIds={items.map((i) => i.herbId)}
                onPick={(h) => setItems((prev) => [...prev, { herbId: h.id, qty: '' }])}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">
                Thành phần ({items.length} vị · {formatKg(totalKg)})
              </span>
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-lg border p-3">
                {items.length === 0 ? (
                  <li className="py-6 text-center text-sm text-muted-foreground">Chưa chọn dược liệu</li>
                ) : (
                  items.map((item, idx) => {
                    const herb = herbById.get(item.herbId)
                    return (
                      <li key={item.herbId} className="flex items-center gap-2">
                        <span className="flex-1 truncate text-sm font-medium">{herb?.name ?? 'Đã xóa'}</span>
                        <QtyInput
                          valueKg={item.qty}
                          onChangeKg={(kg) =>
                            setItems((prev) => prev.map((p, i) => (i === idx ? { ...p, qty: kg } : p)))
                          }
                          defaultUnit="g"
                          ariaLabel={`Định lượng ${herb?.name ?? ''}`}
                          className="w-32"
                          required
                        />
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Bỏ ${herb?.name ?? ''}`}
                        >
                          <X />
                        </Button>
                      </li>
                    )
                  })
                )}
              </ul>
            </div>
          </div>

          <Field label="Ghi chú / công dụng" htmlFor="recipe-note">
            <Textarea
              id="recipe-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Công dụng, cách sắc, kiêng kỵ..."
              rows={2}
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Đang lưu...' : 'Lưu đơn thuốc'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
