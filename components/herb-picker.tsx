'use client'

import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { formatKg, formatVND, normalizeText } from '@/lib/format'
import type { Herb } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  herbs: Herb[]
  excludeIds: number[]
  onPick: (herb: Herb) => void
  className?: string
}

export function HerbPicker({ herbs, excludeIds, onPick, className }: Props) {
  const [query, setQuery] = useState('')

  const results = useMemo(() => {
    const q = normalizeText(query)
    return herbs
      .filter((h) => !excludeIds.includes(h.id))
      .filter((h) => !q || normalizeText(h.name).includes(q))
  }, [herbs, excludeIds, query])

  return (
    <div className={cn('flex flex-col gap-2 rounded-lg border bg-muted/40 p-3', className)}>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm dược liệu trong kho..."
          className="bg-card pl-8"
          aria-label="Tìm dược liệu"
        />
      </div>
      <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto" aria-label="Kết quả dược liệu">
        {herbs.length === 0 ? (
          <li className="px-2 py-3 text-center text-sm text-muted-foreground">
            Kho chưa có dược liệu. Hãy thêm ở mục Kho.
          </li>
        ) : results.length === 0 ? (
          <li className="px-2 py-3 text-center text-sm text-muted-foreground">
            Không tìm thấy dược liệu phù hợp
          </li>
        ) : (
          results.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => onPick(h)}
                className="flex w-full items-center justify-between gap-3 rounded-md bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex flex-col">
                  <span className="font-medium">{h.name}</span>
                  <span className="text-xs text-muted-foreground">
                    Tồn: {formatKg(h.stockKg)} · Bán: {formatVND(h.salePrice)}/kg
                  </span>
                </span>
                <Plus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="sr-only">Thêm {h.name}</span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
