import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

export const SESSION_COOKIE = 'dongy_session'
const SESSION_DAYS = 7

export function authConfigured() {
  return Boolean(
    process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD && (process.env.AUTH_SECRET?.length ?? 0) >= 16,
  )
}

// Khóa ký gắn với cả mật khẩu: đổi mật khẩu hoặc AUTH_SECRET sẽ đăng xuất mọi phiên cũ.
function sign(payload: string) {
  const key = `${process.env.AUTH_SECRET ?? ''}|${process.env.AUTH_PASSWORD ?? ''}`
  return createHmac('sha256', key).update(payload).digest('base64url')
}

function digest(value: string) {
  return createHash('sha256').update(value).digest()
}

/** So sánh chuỗi với thời gian không đổi (chống dò mật khẩu qua độ trễ). */
export function safeEqual(a: string, b: string) {
  return timingSafeEqual(digest(a), digest(b))
}

export async function createSession() {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
  const payload = String(expires)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    // Chạy qua HTTPS thì cookie được đánh dấu secure. Chạy nội bộ bằng http:// (không có HTTPS)
    // thì đặt AUTH_ALLOW_HTTP=true, nếu không trình duyệt sẽ không lưu phiên đăng nhập.
    secure: process.env.NODE_ENV === 'production' && process.env.AUTH_ALLOW_HTTP !== 'true',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  })
}

export async function destroySession() {
  const jar = await cookies()
  jar.delete(SESSION_COOKIE)
}

export async function isAuthenticated() {
  if (!authConfigured()) return false
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token) return false
  const dot = token.indexOf('.')
  if (dot < 1) return false
  const payload = token.slice(0, dot)
  const signature = token.slice(dot + 1)
  if (!safeEqual(signature, sign(payload))) return false
  const expires = Number(payload)
  return Number.isFinite(expires) && expires > Date.now()
}
