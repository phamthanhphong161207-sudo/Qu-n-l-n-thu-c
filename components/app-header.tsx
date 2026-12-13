import Image from 'next/image'
import { Leaf, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { logoutAction } from '@/app/login/actions'
import { formatVND } from '@/lib/format'

type Props = {
  herbCount: number
  recipeCount: number
  stockValue: number
  totalDebt: number
}

export function AppHeader({ herbCount, recipeCount, stockValue, totalDebt }: Props) {
  const stats = [
    { label: 'Dược liệu trong kho', value: herbCount.toString() },
    { label: 'Bài thuốc đã lưu', value: recipeCount.toString() },
    { label: 'Giá trị tồn kho', value: formatVND(stockValue) },
    { label: 'Tổng công nợ', value: formatVND(totalDebt) },
  ]

  return (
    <header className="relative mb-8 overflow-hidden">
      <div className="absolute inset-0">
        <Image
          src="/images/hero-dong-y.png"
          alt=""
          fill
          priority
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.2_0.04_40/0.92)] via-[oklch(0.22_0.04_40/0.75)] to-[oklch(0.22_0.04_40/0.35)]" />
      </div>

      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10 md:px-6 md:py-14">
        <form action={logoutAction} className="absolute top-4 right-4 md:top-6 md:right-6">
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="border-[oklch(1_0_0/0.3)] bg-[oklch(1_0_0/0.1)] text-[oklch(0.97_0.015_85)] hover:bg-[oklch(1_0_0/0.2)] hover:text-[oklch(0.97_0.015_85)]"
          >
            <LogOut aria-hidden="true" />
            Đăng xuất
          </Button>
        </form>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-gold">
            <Leaf className="size-5" aria-hidden="true" />
            <span className="text-sm font-medium uppercase tracking-[0.2em]">
              Y học cổ truyền
            </span>
          </div>
          <h1 className="text-balance font-serif text-3xl font-bold text-[oklch(0.97_0.015_85)] md:text-5xl">
            Quản Lý Đơn Thuốc Gia Truyền
          </h1>
          <p className="max-w-xl text-pretty leading-relaxed text-[oklch(0.9_0.02_80)]">
            Quản lý kho dược liệu, lưu giữ bài thuốc gia truyền, bốc thuốc bán hàng và theo dõi
            công nợ khách hàng ở cùng một nơi.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-lg border border-[oklch(1_0_0/0.15)] bg-[oklch(1_0_0/0.08)] px-4 py-3 backdrop-blur-sm"
            >
              <dt className="text-xs text-[oklch(0.88_0.02_80)]">{s.label}</dt>
              <dd className="mt-1 font-serif text-lg font-semibold text-[oklch(0.97_0.015_85)] md:text-xl">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  )
}
