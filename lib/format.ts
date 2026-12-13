const vndFormatter = new Intl.NumberFormat('vi-VN')
const kgFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 })
const gramFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

export function formatVND(value: number) {
  return `${vndFormatter.format(Math.round(value))} đ`
}

/** Dưới 1 kg hiển thị bằng gam (g), từ 1 kg trở lên hiển thị bằng kg. Dữ liệu vẫn lưu theo kg. */
export function formatKg(value: number) {
  if (Math.abs(value) < 1) return `${gramFormatter.format(Math.round(value * 1000))} g`
  return `${kgFormatter.format(value)} kg`
}

export function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

export function parseNumber(value: string) {
  const n = Number(String(value).replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
