import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/login-form'
import { authConfigured, isAuthenticated } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Đăng nhập' }

export default async function LoginPage() {
  if (await isAuthenticated()) redirect('/')

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <LoginForm configured={authConfigured()} />
    </main>
  )
}
