'use client'

import { useMemo } from 'react'
import { Check, Search, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/field'
import { HerbPicker } from '@/components/herb-picker'
import { QtyInput } from '@/components/qty-input'
import { formatKg, formatVND, normalizeText, parseNumber } from '@/lib/format'
import type { Herb, RecipeWithItems } from '@/lib/types'
import { cn } from '@/lib/utils'

export type OrderLine = { herbId: number; qtyKg: string; price: string }
export type OrderDraft = {
  key: number
  source: 'preset' | 'new'
  recipeQuery: string
  selectedRecipeId: number | null
  name: string
  doses: string
  lines: OrderLine[]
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

export function dosesOf(order: OrderDraft) {
  return Math.max(1, Math.floor(parseNumber(order.doses)) || 1)
}

type Props = {
  idScope: string
  index: number
  order: OrderDraft
  orderCount: number
  herbs: Herb[]
  herbById: Map<number, Herb>
  recipes: RecipeWithItems[]
  /** Tổng lượng cần của từng dược liệu trên tất cả các đơn trong hóa đơn */
  needByHerb: Map<number, number>
  /** Lượng có thể dùng (tồn kho, cộng phần đã trừ của hóa đơn đang sửa) */
  availableOf: (herbId: number) => number
  onChange: (update: (order: OrderDraft) => OrderDraft) => void
  onRemove: () => void
}

export function OrderEditor({
  idScope,
  index,
  order,
  orderCount,
  herbs,
  herbById,
  recipes,
  needByHerb,
  availableOf,
  onChange,
  onRemove,
}: Props) {
  const idPrefix = `${idScope}-order-${order.key}`
  const doses = dosesOf(order)

  const filteredRecipes = useMemo(() => {
    const q = normalizeText(order.recipeQuery)
    return recipes.filter((r) => !q || normalizeText(r.name).includes(q))
  }, [recipes, order.recipeQuery])

  const computed = order.lines.map((l) => {
    const qty = parseNumber(l.qtyKg)
    const price = parseNumber(l.price)
    const herb = herbById.get(l.herbId)
    const totalKg = qty * doses
    const need = needByHerb.get(l.herbId) ?? totalKg
    return {
      ...l,
      herb,
      totalKg,
      need,
      available: availableOf(l.herbId),
      lineTotal: Math.round(totalKg * price),
      insufficient: herb ? need > availableOf(l.herbId) + 1e-9 : true,
    }
  })
  const orderSubtotal = computed.reduce((s, l) => s + l.lineTotal, 0)

  function selectRecipe(recipe: RecipeWithItems) {
    onChange((o) => ({
      ...o,
      selectedRecipeId: recipe.id,
      name: recipe.name,
      lines: recipe.items
        .filter((i) => herbById.has(i.herbId))
        .map((i) => ({
          herbId: i.herbId,
          qtyKg: String(i.qtyKg),
          price: String(herbById.get(i.herbId)!.salePrice),
        })),
    }))
  }

  function switchSource(next: 'preset' | 'new') {
    onChange((o) => ({
      ...o,
      source: next,
      selectedRecipeId: null,
      lines: [],
      name: next === 'new' ? 'Đơn thuốc mới' : '',
    }))
  }

  function updateLine(idx: number, patch: Partial<OrderLine>) {
    onChange((o) => ({ ...o, lines: o.lines.map((l, i) => (i === idx ? { ...l, ...patch } : l)) }))
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="font-serif text-lg">
            {orderCount > 1 ? `Đơn thuốc ${index + 1}` : 'Đơn thuốc'}
          </CardTitle>
          {orderCount > 1 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onRemove}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 aria-hidden="true" />
              Bỏ đơn này
            </Button>
          ) : null}
        </div>
        <div className="flex w-full gap-1 rounded-lg border bg-muted/40 p-1" role="group" aria-label="Nguồn đơn thuốc">
          <SegmentButton active={order.source === 'preset'} onClick={() => switchSource('preset')}>
            Chọn đơn có sẵn
          </SegmentButton>
          <SegmentButton active={order.source === 'new'} onClick={() => switchSource('new')}>
            Lên đơn mới
          </SegmentButton>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {order.source === 'preset' ? (
          <div className="flex flex-col gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={order.recipeQuery}
                onChange={(e) => onChange((o) => ({ ...o, recipeQuery: e.target.value }))}
                placeholder="Tìm bài thuốc đã lưu..."
                className="pl-8"
                aria-label="Tìm bài thuốc"
              />
            </div>
            {recipes.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Chưa có bài thuốc nào. Hãy tạo ở mục Đơn thuốc hoặc chọn &quot;Lên đơn mới&quot;.
              </p>
            ) : (
              <ul className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                {filteredRecipes.map((r) => {
                  const active = r.id === order.selectedRecipeId
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => selectRecipe(r)}
                        aria-pressed={active}
                        className={cn(
                          'flex w-full items-start justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                          active ? 'border-primary bg-primary/5' : 'bg-card hover:bg-muted',
                        )}
                      >
                        <span className="flex flex-col">
                          <span className="font-medium">{r.name}</span>
                          <span className="text-xs text-muted-foreground">{r.items.length} vị thuốc</span>
                        </span>
                        {active ? <Check className="size-4 text-primary" aria-hidden="true" /> : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : null}

        {(order.source === 'new' || order.selectedRecipeId !== null || order.lines.length > 0) && (
          <>
            <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
              <Field label="Tên đơn trên hóa đơn" htmlFor={`${idPrefix}-name`}>
                <Input
                  id={`${idPrefix}-name`}
                  value={order.name}
                  onChange={(e) => onChange((o) => ({ ...o, name: e.target.value }))}
                />
              </Field>
              <Field label="Số thang" htmlFor={`${idPrefix}-doses`}>
                <Input
                  id={`${idPrefix}-doses`}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="200"
                  value={order.doses}
                  onChange={(e) => onChange((o) => ({ ...o, doses: e.target.value }))}
                />
              </Field>
            </div>

            <HerbPicker
              herbs={herbs}
              excludeIds={order.lines.map((l) => l.herbId)}
              onPick={(h) =>
                onChange((o) => ({
                  ...o,
                  lines: [...o.lines, { herbId: h.id, qtyKg: '', price: String(h.salePrice) }],
                }))
              }
            />

            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Dược liệu</th>
                    <th className="px-3 py-2 font-medium">Định lượng / thang</th>
                    <th className="px-3 py-2 font-medium">Giá bán / kg</th>
                    <th className="px-3 py-2 text-right font-medium">Thành tiền</th>
                    <th className="px-1 py-2">
                      <span className="sr-only">Xóa</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {computed.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                        Chưa có dược liệu trong đơn này
                      </td>
                    </tr>
                  ) : (
                    computed.map((l, idx) => (
                      <tr key={l.herbId} className="border-t">
                        <td className="px-3 py-2">
                          <div className="font-medium">{l.herb?.name ?? 'Đã xóa'}</div>
                          <div
                            className={cn(
                              'text-xs',
                              l.insufficient ? 'font-medium text-destructive' : 'text-muted-foreground',
                            )}
                          >
                            Cần {formatKg(l.totalKg)}
                            {l.need > l.totalKg + 1e-9 ? ` (cả hóa đơn ${formatKg(l.need)})` : ''} · Tồn{' '}
                            {formatKg(l.available)}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <QtyInput
                            valueKg={l.qtyKg}
                            onChangeKg={(kg) => updateLine(idx, { qtyKg: kg })}
                            defaultUnit="g"
                            ariaLabel={`Định lượng mỗi thang ${l.herb?.name ?? ''}`}
                            className="w-36"
                            required
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            inputMode="numeric"
                            min="0"
                            value={l.price}
                            onChange={(e) => updateLine(idx, { price: e.target.value })}
                            className="w-28"
                            aria-label={`Giá bán ${l.herb?.name ?? ''}`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-medium">{formatVND(l.lineTotal)}</td>
                        <td className="px-1 py-2">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => onChange((o) => ({ ...o, lines: o.lines.filter((_, i) => i !== idx) }))}
                            aria-label={`Bỏ ${l.herb?.name ?? ''}`}
                          >
                            <X />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {computed.length > 0 ? (
              <p className="text-right text-sm text-muted-foreground">
                Tạm tính đơn này ({doses} thang):{' '}
                <span className="font-semibold text-foreground">{formatVND(orderSubtotal)}</span>
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
