// Ngày theo múi giờ Việt Nam (UTC+7), dạng chuỗi 'YYYY-MM-DD'.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export function isDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
}

export function vnDayKey(date: Date) {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10)
}

export function todayVN() {
  return vnDayKey(new Date())
}

export function addDays(day: string, n: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
}

export function diffDays(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

export function startOfMonth(day: string) {
  return `${day.slice(0, 7)}-01`
}

export function endOfMonth(day: string) {
  const [y, m] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
}

export function startOfYear(day: string) {
  return `${day.slice(0, 4)}-01-01`
}

/** Mốc thời gian bắt đầu ngày (giờ VN) */
export function vnDayStart(day: string) {
  return new Date(`${day}T00:00:00+07:00`)
}
