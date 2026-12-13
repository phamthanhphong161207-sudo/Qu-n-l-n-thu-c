'use client'

import { useActionState } from 'react'
import { Leaf } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/field'
import { loginAction } from '@/app/login/actions'

export function LoginForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(loginAction, undefined)

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Leaf className="size-5" aria-hidden="true" />
        </div>
        <CardTitle className="font-serif text-xl text-primary">Quản Lý Đơn Thuốc Gia Truyền</CardTitle>
        <CardDescription>Đăng nhập để tiếp tục</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="flex flex-col gap-4">
          <Field label="Tên đăng nhập" htmlFor="login-username">
            <Input id="login-username" name="username" autoComplete="username" required autoFocus />
          </Field>
          <Field label="Mật khẩu" htmlFor="login-password">
            <Input id="login-password" name="password" type="password" autoComplete="current-password" required />
          </Field>
          {state?.error ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : !configured ? (
            <p role="alert" className="text-sm text-destructive">
              Chưa cấu hình tài khoản đăng nhập (AUTH_USERNAME, AUTH_PASSWORD, AUTH_SECRET).
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
