'use server'

import { redirect } from 'next/navigation'
import { authConfigured, createSession, destroySession, safeEqual } from '@/lib/auth'

type LoginState = { error?: string } | undefined

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!authConfigured()) {
    return {
      error: 'Chưa cấu hình đăng nhập. Hãy đặt AUTH_USERNAME, AUTH_PASSWORD và AUTH_SECRET (từ 16 ký tự) trong biến môi trường.',
    }
  }

  const username = String(formData.get('username') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  const userOk = safeEqual(username, process.env.AUTH_USERNAME as string)
  const passOk = safeEqual(password, process.env.AUTH_PASSWORD as string)

  if (!(userOk && passOk)) {
    // Làm chậm để hạn chế dò mật khẩu hàng loạt
    await new Promise((resolve) => setTimeout(resolve, 800))
    return { error: 'Sai tên đăng nhập hoặc mật khẩu' }
  }

  await createSession()
  redirect('/')
}

export async function logoutAction() {
  await destroySession()
  redirect('/login')
}
