import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { DashboardTabs } from '@/components/dashboard-tabs'
import { isAuthenticated } from '@/lib/auth'
import { loadAppData } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function Page() {
  if (!(await isAuthenticated())) redirect('/login')

  const data = await loadAppData()

  const totalStockValue = data.herbs.reduce((s, h) => s + h.stockKg * h.costPrice, 0)
  const totalDebt = data.invoices
    .filter((i) => i.status === 'active')
    .reduce((s, i) => s + (i.total - i.paid), 0)

  return (
    <div className="min-h-screen">
      <AppHeader
        herbCount={data.herbs.length}
        recipeCount={data.recipes.length}
        stockValue={totalStockValue}
        totalDebt={totalDebt}
      />
      <main className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6">
        <DashboardTabs data={data} />
      </main>
    </div>
  )
}
