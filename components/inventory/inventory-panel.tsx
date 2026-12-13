'use client'

import { useMemo, useState, useTransition } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { SectionBanner } from '@/components/section-banner'
import { HerbFormDialog } from '@/components/inventory/herb-form-dialog'
import { StockDialog } from '@/components/inventory/stock-dialog'
import { deleteHerb } from '@/app/actions'
import { formatDateTime, formatKg, formatVND, normalizeText } from '@/lib/format'
import type { Herb, StockMovement } from '@/lib/types'

const LOW_STOCK_KG = 1

const movementLabel: Record<string, { label: string; className: string }> = {
  in: { label: 'Nhập kho', className: 'bg-accent text-accent-foreground' },
  out: { label: 'Xuất kho', className: 'bg-secondary text-secondary-foreground' },
  sale: { label: 'Bán hàng', className: 'bg-primary/10 text-primary' },
  return: { label: 'Hoàn kho', className: 'bg-accent text-accent-foreground' },
}

export function InventoryPanel({ herbs, movements }: { herbs: Herb[]; movements: StockMovement[] }) {
  const [query, setQuery] = useState('')
  const [herbDialog, setHerbDialog] = useState<{ open: boolean; herb: Herb | null }>({
    open: false,
    herb: null,
  })
  const [stockDialog, setStockDialog] = useState<{
    open: boolean
    type: 'in' | 'out'
    herbId: number | null
  }>({ open: false, type: 'in', herbId: null })
  const [isPending, startTransition] = useTransition()

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    return herbs.filter((h) => !q || normalizeText(h.name).includes(q))
  }, [herbs, query])

  function handleDelete(herb: Herb) {
    if (!confirm(`Xóa dược liệu "${herb.name}" khỏi kho? Dược liệu cũng sẽ bị gỡ khỏi các bài thuốc.`)) return
    startTransition(async () => {
      const res = await deleteHerb(herb.id)
      if (res.ok) toast.success('Đã xóa dược liệu')
      else toast.error(res.error)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionBanner
        image="/images/kho-duoc-lieu.png"
        title="Kho dược liệu"
        description="Theo dõi số kg tồn, giá nhập, giá bán và lịch sử nhập xuất của từng vị thuốc."
      >
        <Button onClick={() => setHerbDialog({ open: true, herb: null })}>
          <Plus aria-hidden="true" />
          Thêm dược liệu mới
        </Button>
        <Button
          variant="outline"
          onClick={() => setStockDialog({ open: true, type: 'in', herbId: null })}
          disabled={herbs.length === 0}
        >
          <ArrowDownToLine aria-hidden="true" />
          Nhập kho
        </Button>
        <Button
          variant="outline"
          onClick={() => setStockDialog({ open: true, type: 'out', herbId: null })}
          disabled={herbs.length === 0}
        >
          <ArrowUpFromLine aria-hidden="true" />
          Xuất kho
        </Button>
      </SectionBanner>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="font-serif text-lg">Danh sách dược liệu</CardTitle>
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên dược liệu..."
              className="pl-8"
              aria-label="Tìm dược liệu"
            />
          </div>
        </CardHeader>
        <CardContent>
          {herbs.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">
              Kho đang trống. Bấm &quot;Thêm dược liệu mới&quot; để bắt đầu.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên dược liệu</TableHead>
                  <TableHead className="text-right">Tồn kho</TableHead>
                  <TableHead className="text-right">Giá nhập / kg</TableHead>
                  <TableHead className="text-right">Giá bán / kg</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-medium">{h.name}</TableCell>
                    <TableCell className="text-right">
                      <span className="inline-flex items-center gap-2">
                        {h.stockKg <= LOW_STOCK_KG ? (
                          <Badge variant="destructive">Sắp hết</Badge>
                        ) : null}
                        {formatKg(h.stockKg)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">{formatVND(h.costPrice)}</TableCell>
                    <TableCell className="text-right font-medium text-primary">
                      {formatVND(h.salePrice)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setStockDialog({ open: true, type: 'in', herbId: h.id })}
                        >
                          Nhập
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setStockDialog({ open: true, type: 'out', herbId: h.id })}
                        >
                          Xuất
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setHerbDialog({ open: true, herb: h })}
                          aria-label={`Sửa ${h.name}`}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => handleDelete(h)}
                          disabled={isPending}
                          aria-label={`Xóa ${h.name}`}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-lg">Lịch sử nhập xuất kho</CardTitle>
        </CardHeader>
        <CardContent>
          {movements.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">Chưa có phiếu nhập xuất nào.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Dược liệu</TableHead>
                    <TableHead className="text-right">Số lượng</TableHead>
                    <TableHead className="text-right">Đơn giá</TableHead>
                    <TableHead>Ghi chú</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => {
                    const meta = movementLabel[m.type] ?? movementLabel.out
                    const sign = m.type === 'in' || m.type === 'return' ? '+' : '-'
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="text-muted-foreground">{formatDateTime(m.createdAt)}</TableCell>
                        <TableCell>
                          <Badge className={meta.className}>{meta.label}</Badge>
                        </TableCell>
                        <TableCell className="font-medium">{m.herbName}</TableCell>
                        <TableCell className="text-right">
                          {sign}
                          {formatKg(m.qtyKg)}
                        </TableCell>
                        <TableCell className="text-right">
                          {m.unitPrice > 0 ? formatVND(m.unitPrice) : '—'}
                        </TableCell>
                        <TableCell className="max-w-56 truncate text-muted-foreground">{m.note ?? ''}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <HerbFormDialog
        key={herbDialog.herb?.id ?? 'new'}
        open={herbDialog.open}
        herb={herbDialog.herb}
        onOpenChange={(open) => setHerbDialog((s) => ({ ...s, open }))}
      />
      <StockDialog
        key={`${stockDialog.type}-${stockDialog.herbId}-${stockDialog.open}`}
        open={stockDialog.open}
        type={stockDialog.type}
        herbs={herbs}
        initialHerbId={stockDialog.herbId}
        onOpenChange={(open) => setStockDialog((s) => ({ ...s, open }))}
      />
    </div>
  )
}
