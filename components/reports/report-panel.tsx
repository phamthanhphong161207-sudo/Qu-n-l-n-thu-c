'use client'

import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getReport } from '@/app/actions'
import { addDays, endOfMonth, startOfMonth, startOfYear, todayVN } from '@/lib/dates'
import { formatKg, formatVND } from '@/lib/format'
import type { ReportData } from '@/lib/types'
import { cn } from '@/lib/utils'

type PresetId = 'today' | '7d' | 'month' | 'lastMonth' | 'year' | 'custom'

const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày qua' },
  { id: 'month', label: 'Tháng này' },
  { id: 'lastMonth', label: 'Tháng trước' },
  { id: 'year', label: 'Năm nay' },
  { id: 'custom', label: 'Tùy chọn' },
]

function rangeFor(id: PresetId): { from: string; to: string } {
  const today = todayVN()
  switch (id) {
    case 'today':
      return { from: today, to: today }
    case '7d':
      return { from: addDays(today, -6), to: today }
    case 'month':
      return { from: startOfMonth(today), to: today }
    case 'lastMonth': {
      const lastDayPrev = addDays(startOfMonth(today), -1)
      return { from: startOfMonth(lastDayPrev), to: endOfMonth(lastDayPrev) }
    }
    case 'year':
      return { from: startOfYear(today), to: today }
    default:
      return { from: startOfMonth(today), to: today }
  }
}

function formatDay(day: string) {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`
}

type Props = {
  /** Đổi giá trị này (khi hóa đơn thay đổi) để báo cáo tự tải lại */
  refreshKey: number
}

export function ReportPanel({ refreshKey }: Props) {
  const [preset, setPreset] = useState<PresetId>('month')
  const [range, setRange] = useState(() => rangeFor('month'))
  const [report, setReport] = useState<ReportData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getReport(range)
      .then((res) => {
        if (cancelled) return
        if (res.ok) {
          setReport(res.report)
          setError(null)
        } else {
          setError(res.error)
        }
      })
      .catch(() => {
        if (!cancelled) setError('Không tải được báo cáo. Vui lòng thử lại.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [range, refreshKey, reloadTick])

  function choosePreset(id: PresetId) {
    setPreset(id)
    if (id !== 'custom') setRange(rangeFor(id))
  }

  const maxRevenue = report ? Math.max(1, ...report.rows.map((r) => r.revenue)) : 1
  const margin = report && report.revenue > 0 ? Math.round((report.profit / report.revenue) * 1000) / 10 : 0

  const stats = report
    ? [
        { label: 'Doanh thu', value: formatVND(report.revenue), hint: `${report.invoiceCount} hóa đơn`, className: 'text-primary' },
        { label: 'Giá vốn', value: formatVND(report.cost), hint: 'Theo giá nhập lúc bán', className: '' },
        {
          label: 'Lợi nhuận',
          value: formatVND(report.profit),
          hint: `Biên lợi nhuận ${margin}%`,
          className: report.profit < 0 ? 'text-destructive' : 'text-success',
        },
        { label: 'Đã thu tiền', value: formatVND(report.paid), hint: 'Tính trên hóa đơn trong kỳ', className: 'text-success' },
        { label: 'Còn nợ', value: formatVND(report.debt), hint: 'Trong các hóa đơn của kỳ', className: report.debt > 0 ? 'text-destructive' : '' },
        { label: 'Giảm giá', value: formatVND(report.discount), hint: `${report.cancelledCount} hóa đơn đã hủy (không tính)`, className: '' },
      ]
    : []

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <CardTitle className="font-serif text-lg">Báo cáo doanh thu & lợi nhuận</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((t) => t + 1)} disabled={loading}>
            <RefreshCw className={cn(loading && 'animate-spin')} aria-hidden="true" />
            Làm mới
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Khoảng thời gian">
            {PRESETS.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={preset === p.id ? 'default' : 'outline'}
                onClick={() => choosePreset(p.id)}
                aria-pressed={preset === p.id}
              >
                {p.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="report-from" className="text-sm font-medium">
                Từ ngày
              </label>
              <Input
                id="report-from"
                type="date"
                value={range.from}
                max={range.to}
                onChange={(e) => {
                  if (!e.target.value) return
                  setPreset('custom')
                  setRange((r) => ({ ...r, from: e.target.value }))
                }}
                className="w-40"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="report-to" className="text-sm font-medium">
                Đến ngày
              </label>
              <Input
                id="report-to"
                type="date"
                value={range.to}
                min={range.from}
                onChange={(e) => {
                  if (!e.target.value) return
                  setPreset('custom')
                  setRange((r) => ({ ...r, to: e.target.value }))
                }}
                className="w-40"
              />
            </div>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {report ? (
        <div className={cn('flex flex-col gap-6 transition-opacity', loading && 'opacity-60')}>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg border bg-card px-4 py-3">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className={cn('mt-1 font-serif text-xl font-semibold', s.className)}>{s.value}</dd>
                <p className="mt-0.5 text-xs text-muted-foreground">{s.hint}</p>
              </div>
            ))}
          </dl>

          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-lg">
                Theo {report.groupBy === 'day' ? 'ngày' : 'tháng'} ({formatDay(report.from)} – {formatDay(report.to)})
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {report.invoiceCount === 0 ? (
                <p className="py-8 text-center text-muted-foreground">Không có hóa đơn nào trong khoảng thời gian này.</p>
              ) : (
                <>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-hidden="true">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-primary" /> Doanh thu
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-success" /> Lợi nhuận
                    </span>
                  </div>
                  <div className="overflow-x-auto" aria-hidden="true">
                    <div className="flex h-48 items-end gap-1 border-b pb-px" style={{ minWidth: report.rows.length * 28 }}>
                      {report.rows.map((r) => (
                        <div
                          key={r.key}
                          className="flex h-full min-w-6 flex-1 items-end justify-center gap-0.5"
                          title={`${r.label}: doanh thu ${formatVND(r.revenue)}, lợi nhuận ${formatVND(r.profit)}`}
                        >
                          <div
                            className="w-full max-w-4 rounded-t-sm bg-primary"
                            style={{ height: `${(r.revenue / maxRevenue) * 100}%` }}
                          />
                          <div
                            className="w-full max-w-4 rounded-t-sm bg-success"
                            style={{ height: `${(Math.max(0, r.profit) / maxRevenue) * 100}%` }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-1 pt-1 text-[10px] text-muted-foreground" style={{ minWidth: report.rows.length * 28 }}>
                      {report.rows.map((r) => (
                        <div key={r.key} className="min-w-6 flex-1 text-center">
                          {r.label}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{report.groupBy === 'day' ? 'Ngày' : 'Tháng'}</TableHead>
                          <TableHead className="text-right">Hóa đơn</TableHead>
                          <TableHead className="text-right">Doanh thu</TableHead>
                          <TableHead className="text-right">Giá vốn</TableHead>
                          <TableHead className="text-right">Lợi nhuận</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...report.rows]
                          .reverse()
                          .filter((r) => r.invoices > 0)
                          .map((r) => (
                            <TableRow key={r.key}>
                              <TableCell className="font-medium">{r.label}</TableCell>
                              <TableCell className="text-right">{r.invoices}</TableCell>
                              <TableCell className="text-right">{formatVND(r.revenue)}</TableCell>
                              <TableCell className="text-right text-muted-foreground">{formatVND(r.cost)}</TableCell>
                              <TableCell className={cn('text-right font-medium', r.profit < 0 ? 'text-destructive' : 'text-success')}>
                                {formatVND(r.profit)}
                              </TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {report.topHerbs.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-lg">Dược liệu bán chạy</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Dược liệu</TableHead>
                      <TableHead className="text-right">Đã bán</TableHead>
                      <TableHead className="text-right">Doanh thu</TableHead>
                      <TableHead className="text-right">Lãi gộp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.topHerbs.map((h) => (
                      <TableRow key={h.name}>
                        <TableCell className="font-medium">{h.name}</TableCell>
                        <TableCell className="text-right">{formatKg(h.qtyKg)}</TableCell>
                        <TableCell className="text-right">{formatVND(h.revenue)}</TableCell>
                        <TableCell className={cn('text-right', h.profit < 0 ? 'text-destructive' : 'text-success')}>
                          {formatVND(h.profit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className="mt-3 text-xs text-muted-foreground">
                  Lãi gộp theo từng dược liệu chưa trừ giảm giá của hóa đơn.
                </p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : loading ? (
        <p className="py-10 text-center text-muted-foreground">Đang tải báo cáo...</p>
      ) : null}
    </div>
  )
}
