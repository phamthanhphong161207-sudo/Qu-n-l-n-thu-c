'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { parseNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export type QtyUnit = 'kg' | 'g'

const FACTOR: Record<QtyUnit, number> = { kg: 1, g: 1000 }

function kgToText(kg: string, unit: QtyUnit) {
  if (kg.trim() === '') return ''
  const n = Number(kg)
  if (!Number.isFinite(n)) return ''
  return String(Math.round(n * FACTOR[unit] * 1e6) / 1e6)
}

function textToKg(text: string, unit: QtyUnit) {
  if (text.trim() === '') return ''
  return String(Math.round((parseNumber(text) / FACTOR[unit]) * 1e6) / 1e6)
}

function initialUnit(kg: string, fallback: QtyUnit): QtyUnit {
  const n = Number(kg)
  if (kg.trim() !== '' && Number.isFinite(n) && n > 0 && n < 1) return 'g'
  return kg.trim() !== '' ? 'kg' : fallback
}

type Props = {
  /** Giá trị chuẩn tính theo kg (chuỗi). Component tự quy đổi sang g khi người dùng chọn gam. */
  valueKg: string
  onChangeKg: (kg: string) => void
  defaultUnit?: QtyUnit
  id?: string
  ariaLabel?: string
  required?: boolean
  autoFocus?: boolean
  className?: string
}

export function QtyInput({
  valueKg,
  onChangeKg,
  defaultUnit = 'kg',
  id,
  ariaLabel,
  required,
  autoFocus,
  className,
}: Props) {
  const [unit, setUnit] = useState<QtyUnit>(() => initialUnit(valueKg, defaultUnit))
  const [text, setText] = useState(() => kgToText(valueKg, initialUnit(valueKg, defaultUnit)))
  const [lastKg, setLastKg] = useState(valueKg)

  // Giá trị bị đổi từ bên ngoài (chọn đơn khác, xóa form...) thì cập nhật lại ô nhập
  if (valueKg !== lastKg) {
    setLastKg(valueKg)
    if (textToKg(text, unit) !== valueKg) setText(kgToText(valueKg, unit))
  }

  function handleText(next: string) {
    const kg = textToKg(next, unit)
    setText(next)
    setLastKg(kg)
    onChangeKg(kg)
  }

  function handleUnit(next: QtyUnit) {
    const kg = textToKg(text, unit)
    setUnit(next)
    setText(kgToText(kg, next))
  }

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step={unit === 'g' ? 1 : 0.001}
        min={unit === 'g' ? 1 : 0.001}
        value={text}
        onChange={(e) => handleText(e.target.value)}
        placeholder="0"
        aria-label={ariaLabel}
        required={required}
        autoFocus={autoFocus}
        className="min-w-0 flex-1"
      />
      <select
        value={unit}
        onChange={(e) => handleUnit(e.target.value as QtyUnit)}
        aria-label="Đơn vị"
        className="h-8 shrink-0 rounded-lg border border-input bg-card px-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="kg">kg</option>
        <option value="g">g</option>
      </select>
    </div>
  )
}
